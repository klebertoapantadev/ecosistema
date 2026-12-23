import { describe, expect, it } from "vitest";
import {
  detectarSolicitudHorarioEspecifico,
  INSTRUCCION_REINTENTO_SIN_FOTOS_REPETIDAS,
  construirBloqueProformasEventosParaAria,
  construirBloqueReglasTipoVentaParaAria,
  calcularFechaElaboracionPedido,
  construirBloquePedidosClienteParaAria,
  detectarIntencionNuevoPedidoCliente,
  esMensajeMultimediaSinTextoCliente,
  adaptarTextoWhatsappSegunTipoVenta,
  franjaHoraEnTextoNatural,
  pareceDireccionOUbicacionCliente,
  ariaConfirmaFechaSinGuardar,
  construirMensajeInmediataOtraFecha,
  construirReglasHorariosYBotonesParaAria,
  construirRespuestaMultiCotizacionEnvio,
  detectarPreguntaRepetidaCliente,
  esProductoDeEntregaInmediata,
  evaluarFeriadoEntregaTinkay,
  extraerFechaDeMensajesPreviosCliente,
  limpiarNombreProductoConversacional,
  MENSAJE_ESPERA_ESCALAMIENTO_HUMANO,
  normalizarFechaEntregaEspanol,
  resolverPuntuacionConCita,
  resolverSiguientePasoFlujoGuiadoChat,
  chatYaRecibioMensajeConfianza,
  construirAvisoClienteCambioDatos,
  construirResumenEstadoChatParaReanudacion,
  construirBloqueConsultaProductoFoto,
  esConsultaProductoEspecifico,
  esPedidoUrgenteSinHora,
  extraerProductoConfirmadoPorAria,
  construirRangoUnaHoraTexto,
  construirRespuestaHoraExactaCliente,
  extraerHoraSolicitadaCliente,
  anexarWrefEnlacesTinkay,
  construirLineasCambiosDatosVentaManual,
  construirBloquePreguntarFechaAntesDeOfrecer,
  resolverOfertaInicialArreglos,
  construirUrlCatalogoFiltradaPorConsulta,
  detectarIntencionExplicitaChat,
  construirMensajeConfianzaPagoTinkay,
  detectarConsultaPagoParcialCliente,
  detectarSolicitudEntregaMuyTemprana,
} from "./omnicanal";
import {
  consultarHorariosEntregaValidado,
  crearConfiguracionLogisticaPorDefecto,
} from "./logistica";

// Referencia fija: 2026-12-19 15:09 hora America/Guayaquil (UTC-5 -> 20:09 UTC)
const REF_2026_12_19_1509 = new Date("2026-12-19T20:09:00.000Z");
const AHORA_EC_1509 = { fecha: "2026-12-19", hora: "15:09" };

describe("Cambio 1 — Normalización de fechas en español (hora Ecuador)", () => {
  it("convierte expresiones comunes a YYYY-MM-DD con próxima ocurrencia", () => {
    const rNav = normalizarFechaEntregaEspanol("25 de diciembre", REF_2026_12_19_1509);
    expect(rNav.ok).toBe(true);
    if (rNav.ok) {
      expect(rNav.fechaIso).toBe("2026-12-25");
      expect(rNav.diaSemana).toBe("viernes");
    }

    const rEne = normalizarFechaEntregaEspanol("5 de enero", REF_2026_12_19_1509);
    expect(rEne.ok).toBe(true);
    if (rEne.ok) expect(rEne.fechaIso).toBe("2027-01-05");

    const rMan = normalizarFechaEntregaEspanol("mañana", REF_2026_12_19_1509);
    expect(rMan.ok).toBe(true);
    if (rMan.ok) expect(rMan.fechaIso).toBe("2026-12-20");

    const rVie = normalizarFechaEntregaEspanol("el viernes", REF_2026_12_19_1509);
    expect(rVie.ok).toBe(true);
    if (rVie.ok) expect(rVie.fechaIso).toBe("2026-12-25");

    const rNum = normalizarFechaEntregaEspanol("25/12", REF_2026_12_19_1509);
    expect(rNum.ok).toBe(true);
    if (rNum.ok) expect(rNum.fechaIso).toBe("2026-12-25");

    const rErr = normalizarFechaEntregaEspanol("cuando pueda", REF_2026_12_19_1509);
    expect(rErr.ok).toBe(false);
    if (!rErr.ok) {
      expect(rErr.campo).toBe("fecha_entrega");
      expect(rErr.motivo).toBe("fecha_no_reconocida");
    }
  });

  it("extrae fecha desde los últimos 6 mensajes del cliente", () => {
    const rec = extraerFechaDeMensajesPreviosCliente(
      ["Hola", "Quiero el XL", "25 de diciembre", "gracias"],
      REF_2026_12_19_1509,
      6
    );
    expect(rec?.fechaIso).toBe("2026-12-25");
  });
});

describe("Cambio 2 — Guarda de salida: solo confirmar fechas guardadas", () => {
  it("bloquea confirmación de fecha cuando no se guardó fecha_entrega", () => {
    expect(
      ariaConfirmaFechaSinGuardar(
        "He registrado su reserva para el 25 de diciembre.",
        null
      )
    ).toBe(true);

    expect(
      ariaConfirmaFechaSinGuardar(
        "He registrado su reserva para el 25 de diciembre.",
        "2026-12-25"
      )
    ).toBe(false);
  });
});

describe("Cambio 3 — Horarios no asumen hoy sin fecha", () => {
  const cfg = crearConfiguracionLogisticaPorDefecto("tinkay");

  it("devuelve error si fecha es null, vacía o inválida", () => {
    expect(consultarHorariosEntregaValidado(cfg, null, AHORA_EC_1509)).toEqual({
      ok: false,
      motivo: "fecha_requerida",
    });
    expect(consultarHorariosEntregaValidado(cfg, "", AHORA_EC_1509)).toEqual({
      ok: false,
      motivo: "fecha_requerida",
    });
    expect(consultarHorariosEntregaValidado(cfg, "25 de diciembre", AHORA_EC_1509)).toEqual({
      ok: false,
      motivo: "fecha_requerida",
    });
  });

  it("devuelve A, B y C para 2026-12-25 aunque hoy sean las 15:09", () => {
    const res = consultarHorariosEntregaValidado(cfg, "2026-12-25", AHORA_EC_1509);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.franjas.map((f) => f.codigo)).toEqual(["A", "B", "C"]);
    }
  });

  it("aplica cortes solo para hoy (15:09 → solo B y C)", () => {
    const res = consultarHorariosEntregaValidado(cfg, "2026-12-19", AHORA_EC_1509);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.franjas.map((f) => f.codigo)).toEqual(["B", "C"]);
    }
  });
});

describe("Cambio 7 — Feriados 25/12 y 01/01 con anticipación mínima de 2 días", () => {
  it("acepta 2026-12-25 el 19-dic y lo rechaza el 24-dic sugiriendo el 26-dic", () => {
    const okRes = evaluarFeriadoEntregaTinkay("2026-12-25", "2026-12-19");
    expect(okRes.ok).toBe(true);
    if (okRes.ok && okRes.esFeriado) {
      expect(okRes.permiteEntregaHoy).toBe(false);
      expect(okRes.mensajeDentroPlazo).toContain("viernes 25 de diciembre");
      expect(okRes.mensajeDentroPlazo).toContain("🎄");
    }

    const okLimite = evaluarFeriadoEntregaTinkay("2026-12-25", "2026-12-23");
    expect(okLimite.ok).toBe(true);

    const rechRes = evaluarFeriadoEntregaTinkay("2026-12-25", "2026-12-24");
    expect(rechRes.ok).toBe(false);
    if (!rechRes.ok) {
      expect(rechRes.motivo).toBe("feriado_sin_anticipacion");
      expect(rechRes.fechaAlternativa).toBe("2026-12-26");
      expect(rechRes.mensajeCliente).toContain("sábado 26 de diciembre");
      expect(rechRes.mensajeCliente).toContain("[BOTONES: Sí, el 26 | Otra fecha]");
    }
  });
});

describe("Reproducción chat d9407982 y Cambio 4/5/6", () => {
  it("reproduce XL → Deseo Reservar → 25 de diciembre → 1:00pm a 5:00pm → pide Ubicación", () => {
    // 1. Cliente escribe "25 de diciembre"
    const fecha = normalizarFechaEntregaEspanol("25 de diciembre", REF_2026_12_19_1509);
    expect(fecha.ok).toBe(true);
    if (!fecha.ok) return;

    // 2. Paso siguiente tras guardar fecha → ofrece las 3 franjas horarias
    const pasoHor = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Bouquet Coreano — Muy Grande (XL)",
        precioProducto: 45,
        fechaEntrega: fecha.fechaIso,
      },
      ahora: REF_2026_12_19_1509,
    });
    expect(pasoHor?.paso).toBe("PEDIR_HORARIO");
    expect(pasoHor?.mensaje).toContain(
      "[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]"
    );

    // 3. Cliente elige "1:00pm a 5:00pm" → avanza directo a Ubicación (NO vuelve a pedir fecha)
    const pasoUb = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Bouquet Coreano — Muy Grande (XL)",
        precioProducto: 45,
        fechaEntrega: fecha.fechaIso,
        franjaHora: "B) 13:00 - 17:00",
      },
      ahora: REF_2026_12_19_1509,
    });
    expect(pasoUb?.paso).toBe("PEDIR_UBICACION");
    expect(pasoUb?.mensaje).toContain("Viernes 25 de diciembre, entre 1:00pm y 5:00pm");
    expect(pasoUb?.mensaje).toContain("Google Maps");
    expect(pasoUb?.mensaje.toLowerCase()).not.toContain("escribirla");
  });

  it("con reserva futura 25-dic en Rango B, las reglas para ARIA ofrecen Rango A sin cortes de hoy", () => {
    const reglas = construirReglasHorariosYBotonesParaAria(REF_2026_12_19_1509, "whatsapp", {
      fechaEntrega: "2026-12-25",
    });
    expect(reglas).toContain("2026-12-25");
    expect(reglas).toContain("viernes 25 de diciembre");
    expect(reglas).toContain("Rango A (9:00am a 1:00pm)");
    expect(reglas).toContain("PROHIBIDO mencionar cortes de hoy");
  });

  it("no marca PREGUNTA_REPETIDA cuando fue el bot quien repitió su propia pregunta", () => {
    const chequeo = detectarPreguntaRepetidaCliente(
      "25 de diciembre",
      ["Deseo Reservar", "25 de diciembre", "1:00pm a 5:00pm"],
      [
        "¿Para cuándo desea realizar su pedido? [BOTONES: Hoy | Deseo Reservar]",
        "*😊💐No manejamos horarios fijos, sino rangos de horarios:⏳*",
        "¿Para cuándo desea realizar su pedido? [BOTONES: Hoy | Deseo Reservar]",
      ]
    );
    expect(chequeo.repetida).toBe(false);
    expect(chequeo.causadaPorBot).toBe(true);
  });

  it("define el mensaje de espera estándar para escalamiento humano", () => {
    expect(MENSAJE_ESPERA_ESCALAMIENTO_HUMANO).toBe(
      "Gracias por su paciencia. Estoy revisando su pedido con mis compañeros del taller y le escribo en cuanto lo tenga confirmado 🌸"
    );
  });
});

describe("Reproducción chat 54ddf296 y Cambios 8–11", () => {
  it("Cambio 8: '.' con cita a '23 de diciembre' procesa la fecha; sin cita se ignora", () => {
    expect(resolverPuntuacionConCita(".", null)).toBeNull();
    expect(resolverPuntuacionConCita("...", "")).toBeNull();

    const citado = resolverPuntuacionConCita(".", "23 de diciembre");
    expect(citado).toBe("23 de diciembre");
    const fecha = normalizarFechaEntregaEspanol(citado, REF_2026_12_19_1509);
    expect(fecha.ok).toBe(true);
    if (fecha.ok) expect(fecha.fechaIso).toBe("2026-12-23");
  });

  it("Cambio 9: cotización de varias direcciones incluye ambas y botones (máx 20 chars) sin pregunta de fecha", () => {
    const res = construirRespuestaMultiCotizacionEnvio([
      { etiqueta: "Conocoto", costoUsd: 5 },
      { etiqueta: "Colón y 9 de Octubre", costoUsd: 3.75 },
    ]);
    expect(res.mensaje).toContain("Conocoto");
    expect(res.mensaje).toContain("$5");
    expect(res.mensaje).toContain("Colón y 9 de Octubre");
    expect(res.mensaje).toContain("$3.75");
    expect(res.mensaje).toContain("[BOTONES:");
    expect(res.botones.every((b) => b.length <= 20)).toBe(true);
    expect(res.mensaje).not.toContain("Hoy | Deseo Reservar");
  });

  it("Cambio 10: limpia nombre de Entrega Inmediata y avisa elaboración fresca en fecha futura", () => {
    const nombreInm = "Orquídeas (2) (Disponible Hoy (1–2h))";
    expect(esProductoDeEntregaInmediata(nombreInm)).toBe(true);
    expect(limpiarNombreProductoConversacional(nombreInm)).toBe("Orquídeas (2)");

    const msg = construirMensajeInmediataOtraFecha(nombreInm, "2026-12-23", 25);
    expect(msg).toBe(
      "Para el 23 de diciembre le preparamos un arreglo de Orquídeas (2) recién elaborado 🌸, $25."
    );
  });

  it("reproduce flujo 54ddf296: 23-dic → 3 franjas → Rango B → Ubicación sin repetir fecha", () => {
    const fecha = normalizarFechaEntregaEspanol("23 de diciembre", REF_2026_12_19_1509);
    expect(fecha.ok).toBe(true);
    if (!fecha.ok) return;
    expect(fecha.fechaIso).toBe("2026-12-23");

    const pasoHor = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: limpiarNombreProductoConversacional("Orquídeas (2) (Disponible Hoy (1–2h))"),
        precioProducto: 25,
        fechaEntrega: fecha.fechaIso,
      },
      ahora: REF_2026_12_19_1509,
    });
    expect(pasoHor?.paso).toBe("PEDIR_HORARIO");
    expect(pasoHor?.mensaje).toContain(
      "[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]"
    );

    const pasoUb = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Orquídeas (2)",
        precioProducto: 25,
        fechaEntrega: fecha.fechaIso,
        franjaHora: "B) 13:00 - 17:00",
      },
      ahora: REF_2026_12_19_1509,
    });
    expect(pasoUb?.paso).toBe("PEDIR_UBICACION");
    expect(pasoUb?.mensaje).not.toContain("Hoy | Deseo Reservar");
  });
});

describe("Cambio 13 — Contexto de horarios inyectado respeta la fecha de reserva", () => {
  it("con reserva futura, el ejemplo de botones lleva las 3 franjas y no dice 'Rangos HOY vigentes'", () => {
    const reglas = construirReglasHorariosYBotonesParaAria(REF_2026_12_19_1509, "whatsapp", {
      fechaEntrega: "2026-12-25",
    });
    expect(reglas).toContain(
      "(ej. [BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm])"
    );
    expect(reglas).not.toContain("Rangos HOY vigentes");
    expect(reglas).not.toContain("[BOTONES: 1:00pm a 5:00pm | 5:00pm a 8:00pm]");
  });

  it("sin fecha definida, avisa que los cortes aplican solo para HOY", () => {
    const reglas = construirReglasHorariosYBotonesParaAria(REF_2026_12_19_1509, "whatsapp", {
      fechaEntrega: null,
    });
    expect(reglas).toContain("FECHA DE ENTREGA AÚN NO DEFINIDA");
    expect(reglas).toContain("PROHIBIDO decirle que un rango 'ya no está disponible' para una fecha futura");
  });

  it("con entrega para HOY se mantienen los cortes del día", () => {
    const reglas = construirReglasHorariosYBotonesParaAria(REF_2026_12_19_1509, "whatsapp", {
      fechaEntrega: "2026-12-19",
    });
    expect(reglas).toContain("Rangos HOY vigentes");
    expect(reglas).toContain("(ej. [BOTONES: 1:00pm a 5:00pm | 5:00pm a 8:00pm])");
    expect(reglas).not.toContain("FECHA DE ENTREGA AÚN NO DEFINIDA");
  });
});

describe("Chat 7abaa7ce — respuestas más naturales", () => {
  it("no lee fechas dentro de direcciones de funerarias o calles", () => {
    expect(pareceDireccionOUbicacionCliente("Casa Girón 12 de octubre")).toBe(true);
    expect(pareceDireccionOUbicacionCliente("Av. 12 de Octubre y Colón")).toBe(true);
    expect(pareceDireccionOUbicacionCliente("https://maps.app.goo.gl/abc")).toBe(true);
    expect(pareceDireccionOUbicacionCliente("25 de diciembre")).toBe(false);
    expect(pareceDireccionOUbicacionCliente("mañana")).toBe(false);
    expect(
      extraerFechaDeMensajesPreviosCliente(["Casa Girón 12 de octubre"], REF_2026_12_19_1509)
    ).toBeNull();
  });

  it("adapta el texto para WhatsApp: negrita simple y condolencias sin emojis", () => {
    expect(
      adaptarTextoWhatsappSegunTipoVenta("Perfecto, entrega el **domingo 20 de diciembre** 🌸", "FLORISTERIA_OCASIONES")
    ).toBe("Perfecto, entrega el *domingo 20 de diciembre* 🌸");
    expect(
      adaptarTextoWhatsappSegunTipoVenta(
        "Perfecto, entrega el **domingo 20 de diciembre** 🤍\n\n*🤍 No manejamos horarios fijos, sino rangos de horarios: ⏳*",
        "CONDOLENCIAS"
      )
    ).toBe(
      "Perfecto, entrega el *domingo 20 de diciembre*\n\n*No manejamos horarios fijos, sino rangos de horarios:*"
    );
  });

  it("convierte la franja guardada en texto natural", () => {
    expect(franjaHoraEnTextoNatural("A) 09:00 - 13:00")).toBe("entre 9:00 am y 1:00 pm");
    expect(franjaHoraEnTextoNatural("C) 17:00 - 20:00")).toBe("entre 5:00 pm y 8:00 pm");
    expect(franjaHoraEnTextoNatural(null)).toBeNull();
  });

  it("confirma el pedido de condolencias con lugar, fecha y hora, sin emojis", () => {
    const paso = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Abanico/Canasta XL",
        precioProducto: 45,
        costoEnvio: 3,
        fechaEntrega: "2026-12-20",
        franjaHora: "A) 09:00 - 13:00",
        sector: "Mariscal Sucre / 12 de Octubre",
        direccionReferencia:
          "Casa Girón Funeraria (Av. 12 de Octubre), Av. 12 de Octubre, Parroquia Mariscal Sucre, Quito",
        clasificacionPedido: "CONDOLENCIAS",
      },
      ahora: REF_2026_12_19_1509,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(paso?.paso).toBe("CONFIRMAR_Y_PEDIR_PAGO");
    expect(paso?.mensaje).toContain(
      "Le confirmo su pedido: *Abanico/Canasta XL* para Casa Girón Funeraria (Av. 12 de Octubre), el *domingo 20 de diciembre entre 9:00 am y 1:00 pm*."
    );
    expect(paso?.mensaje).toContain("arreglo $45 + envío $3: *total $48*.");
    expect(paso?.mensaje).not.toMatch(/🙏|🤍/);
  });
});

describe("Alerta 'Repetida' no aplica a imágenes", () => {
  it("dos imágenes distintas del cliente no se marcan como pregunta repetida", () => {
    const img1 = "![Imagen adjunta](https://api.ycloud.com/v2/whatsapp/media/download/111?sig=a)";
    const img2 = "![Imagen adjunta](https://api.ycloud.com/v2/whatsapp/media/download/222?sig=b)";
    expect(esMensajeMultimediaSinTextoCliente(img2)).toBe(true);
    expect(esMensajeMultimediaSinTextoCliente("📍 Ubicación compartida: (https://maps.google.com)")).toBe(true);
    expect(esMensajeMultimediaSinTextoCliente("Quiero este arreglo")).toBe(false);
    const r = detectarPreguntaRepetidaCliente(img2, [img1], ["Gracias, recibimos su comprobante."]);
    expect(r.repetida).toBe(false);
  });
});

describe("Pedidos del cliente en el chat", () => {
  it("detecta cuando el cliente quiere otro pedido", () => {
    expect(detectarIntencionNuevoPedidoCliente("Quiero hacer otro pedido")).toBe(true);
    expect(detectarIntencionNuevoPedidoCliente("quisiera otro arreglo para mañana")).toBe(true);
    expect(detectarIntencionNuevoPedidoCliente("También quiero una corona")).toBe(true);
    expect(detectarIntencionNuevoPedidoCliente("¿Cómo va mi pedido?")).toBe(false);
    expect(detectarIntencionNuevoPedidoCliente("Gracias")).toBe(false);
  });

  it("elabora el mismo día, o el día anterior si la entrega es en Rango A", () => {
    expect(calcularFechaElaboracionPedido("2026-12-20", "A) 09:00 - 13:00")).toBe("2026-12-19");
    expect(calcularFechaElaboracionPedido("2026-12-20", "B) 13:00 - 17:00")).toBe("2026-12-20");
    expect(calcularFechaElaboracionPedido(null, "A")).toBeNull();
  });

  it("construye el bloque de pedidos para Carolina con seguimiento", () => {
    const bloque = construirBloquePedidosClienteParaAria(
      [
        {
          codigo: "OT-0276",
          producto: "Abanico/Canasta XL",
          fechaEntrega: "2026-12-20",
          franjaHora: "A) 09:00 - 13:00",
          ubicacion: "Casa Girón Funeraria",
          estadoCliente: "Agendado",
          tokenSeguimiento: "0123456789abcdef0123456789abcdef",
          pendiente: true,
        },
      ],
      { dominioWeb: "https://www.tinkay.net", codigoPedidoActual: "OT-0276" }
    );
    expect(bloque).toContain("OT-0276 · Abanico/Canasta XL · domingo 20 de diciembre, entre 9:00 am y 1:00 pm");
    expect(bloque).toContain("Se elabora el sábado 19 de diciembre");
    expect(bloque).toContain("https://www.tinkay.net/seguimiento/0123456789abcdef0123456789abcdef");
    expect(bloque).toContain("(pedido en curso en este chat)");
    expect(construirBloquePedidosClienteParaAria([], { dominioWeb: "x" })).toBe("");
  });
});

describe("Eventos: chat informativo que lleva a armar la proforma en la web", () => {
  it("las reglas de eventos invitan a la web con wref y prohíben cobrar en el chat", () => {
    const reglas = construirBloqueReglasTipoVentaParaAria({
      tipoVenta: "EVENTOS",
      estadoCobro: "COTIZANDO",
      dominioWeb: "https://www.tinkay.net",
      wref: "WA-ABC123",
    });
    expect(reglas).toContain("https://www.tinkay.net/categoria/eventos?wref=WA-ABC123");
    expect(reglas).toContain("Agregar a Proforma");
    expect(reglas).toContain("PROHIBIDO cotizar precios cerrados de eventos, pedir pago");
  });

  it("el flujo guiado no pide fecha, horario, ubicación ni pago en eventos antes del pago", () => {
    const paso = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: { producto: "Arco floral", clasificacionPedido: "EVENTOS", fechaEntrega: "2027-02-14" },
      ahora: REF_2026_12_19_1509,
      tipoVenta: "EVENTOS",
    });
    expect(paso).toBeNull();
  });

  it("resume las proformas que el cliente armó en la web", () => {
    const bloque = construirBloqueProformasEventosParaAria(
      [{ codigo: "PRF-0042", estado: "ENVIADA", totalUsd: 380, tokenAprobacion: "abc-123" }],
      "https://www.tinkay.net"
    );
    expect(bloque).toContain("PRF-0042 · Enviada, pendiente de confirmar · $380.00 · Ver: https://www.tinkay.net/proforma/abc-123");
    expect(construirBloqueProformasEventosParaAria([], "x")).toBe("");
  });
});

describe("Pago completo, confianza, envío gratuito y entrega temprana (chat 628754cc)", () => {
  it("detecta pedidos de pago parcial, abono o contra entrega", () => {
    expect(
      detectarConsultaPagoParcialCliente(
        "Se puede pagar una parte este momento y otra cuando realicen la entrega?"
      )
    ).toBe(true);
    expect(detectarConsultaPagoParcialCliente("puedo pagar la mitad ahora?")).toBe(true);
    expect(detectarConsultaPagoParcialCliente("hacen pago contra entrega?")).toBe(true);
    expect(detectarConsultaPagoParcialCliente("50% y 50%?")).toBe(true);
    expect(detectarConsultaPagoParcialCliente("puedo dejar un abono")).toBe(true);
    expect(detectarConsultaPagoParcialCliente("pago al recibir?")).toBe(true);
    expect(detectarConsultaPagoParcialCliente("Cómo pago?")).toBe(false);
    expect(detectarConsultaPagoParcialCliente("ya pagué, le envío el comprobante")).toBe(false);
    expect(detectarConsultaPagoParcialCliente("quiero entregar a las 10am")).toBe(false);
  });

  it("mensaje de confianza con política y botón de testimonios", () => {
    const m = construirMensajeConfianzaPagoTinkay({ incluirPoliticaPagoCompleto: true });
    expect(m).toContain("pago completo");
    expect(m).toContain("Para su tranquilidad, somos una tienda física");
    expect(m).toContain("[BOTON_URL: Nuestros Clientes | https://www.tinkay.net/nuestros-clientes]");
    expect(construirMensajeConfianzaPagoTinkay()).not.toContain("pago completo");
    expect(chatYaRecibioMensajeConfianza([m])).toBe(true);
    expect(chatYaRecibioMensajeConfianza(["Hola"])).toBe(false);
  });

  it("confirmación natural también con envío gratuito", () => {
    const paso = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Arreglo Fúnebre Blanco",
        precioProducto: 50,
        costoEnvio: 0,
        fechaEntrega: "2026-12-20",
        franjaHora: "A) 09:00 - 13:00",
        sector: "La Carolina",
        direccionReferencia: "Funeraria Memorial, La Carolina, Quito",
        clasificacionPedido: "CONDOLENCIAS",
      },
      ahora: REF_2026_12_19_1509,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(paso?.paso).toBe("CONFIRMAR_Y_PEDIR_PAGO");
    expect(paso?.mensaje).toContain("Le confirmo su pedido: *Arreglo Fúnebre Blanco* para Funeraria Memorial");
    expect(paso?.mensaje).toContain("arreglo $50 + envío gratuito: *total $50*.");
    expect(paso?.mensaje).not.toContain("Para agendar su pedido");
  });

  it("detecta entregas muy temprano", () => {
    expect(detectarSolicitudEntregaMuyTemprana("pueden entregar antes de las 8am?")).toBe(true);
    expect(detectarSolicitudEntregaMuyTemprana("a las 7 de la mañana")).toBe(true);
    expect(detectarSolicitudEntregaMuyTemprana("a primera hora por favor")).toBe(true);
    expect(detectarSolicitudEntregaMuyTemprana("a las 7 de la noche")).toBe(false);
    expect(detectarSolicitudEntregaMuyTemprana("a las 10am")).toBe(false);
  });
});

describe("Aniversario de matrimonio no es Eventos (chat 56bda580)", () => {
  it("clasifica como arreglo floral, no como evento", () => {
    expect(
      detectarIntencionExplicitaChat("Hola.. busco unas flores para mi aniversario de matrimonio")
    ).toBe("FLORISTERIA_OCASIONES");
    expect(
      detectarIntencionExplicitaChat(
        "No...no un evento. Más bien un arreglo para mi esposa en nuestro aniversario"
      )
    ).toBe("FLORISTERIA_OCASIONES");
    expect(detectarIntencionExplicitaChat("Flores por nuestras bodas de oro")).toBe(
      "FLORISTERIA_OCASIONES"
    );
    // Siguen siendo Eventos
    expect(detectarIntencionExplicitaChat("Necesito decoración para mi matrimonio")).toBe("EVENTOS");
    expect(detectarIntencionExplicitaChat("quiero decorar el aniversario de la empresa")).toBe("EVENTOS");
    expect(detectarIntencionExplicitaChat("¿ustedes hacen eventos?")).toBe("EVENTOS");
  });

  it("enlace del catálogo con un solo filtro y el código para volver a WhatsApp", () => {
    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "un arreglo de rosas para mi esposa en nuestro aniversario de matrimonio",
        tipoVenta: "FLORISTERIA_OCASIONES",
        wref: "WA-W8ZUL3",
      })
    ).toBe("https://www.tinkay.net/?buscar=aniversario&wref=WA-W8ZUL3");
  });
});

describe("Primera oferta: preguntar la fecha antes de mostrar lo disponible (chat 8345a88a)", () => {
  const hoy = "2026-12-20";
  it("ocasiones sin fecha: pregunta primero", () => {
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        hoyYmd: hoy,
        textosCliente: ["Hola.. necesito algo para mí aniversario de bodas .."],
      })
    ).toBe("PREGUNTAR_FECHA");
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        hoyYmd: hoy,
        textosCliente: ["Hola, buenos días, busco un ramo"],
      })
    ).toBe("PREGUNTAR_FECHA");
  });

  it("ocasiones para hoy: entrega inmediata; para otra fecha: catálogo bajo pedido", () => {
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        hoyYmd: hoy,
        textosCliente: ["necesito un ramo para hoy"],
      })
    ).toBe("ENTREGA_INMEDIATA");
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        hoyYmd: hoy,
        textosCliente: ["es para el 24 de diciembre"],
      })
    ).toBe("CATALOGO_BAJO_PEDIDO");
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        fechaEntrega: "2026-12-20",
        hoyYmd: hoy,
        textosCliente: ["hola"],
      })
    ).toBe("ENTREGA_INMEDIATA");
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        fechaEntrega: "2026-12-23",
        hoyYmd: hoy,
        textosCliente: ["hola"],
      })
    ).toBe("CATALOGO_BAJO_PEDIDO");
  });

  it("condolencias: siempre lo listo en el taller", () => {
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "CONDOLENCIAS",
        hoyYmd: hoy,
        textosCliente: ["necesito un arreglo para un velorio"],
      })
    ).toBe("ENTREGA_INMEDIATA");
  });

  it("no insiste si ya preguntó la fecha", () => {
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        hoyYmd: hoy,
        textosCliente: ["no sé todavía"],
        ultimoMensajeBot: "Con gusto 🌸 ¿Para qué fecha lo necesita? Así le muestro las opciones disponibles.",
      })
    ).toBe("ENTREGA_INMEDIATA");
    expect(construirBloquePreguntarFechaAntesDeOfrecer()).toContain("¿Para qué fecha lo necesita?");
  });
});

describe("Log de cambios manuales en los datos del pedido", () => {
  it("lista solo lo que cambió, con valor anterior y nuevo", () => {
    const lineas = construirLineasCambiosDatosVentaManual(
      { producto: "Box (XXL)", precioProducto: 80, costoEnvio: 5, estadoCobro: "COTIZANDO", alertaAtencionHumana: true },
      { producto: "Box (XXXL)", precioProducto: 100, costoEnvio: 7, estadoCobro: "COTIZANDO", alertaAtencionHumana: false }
    );
    expect(lineas).toEqual([
      "Producto: Box (XXL) → Box (XXXL)",
      "$ Producto: $80 → $100",
      "$ Envío: $5 → $7",
    ]);
  });

  it("no registra cambios de formato ni campos internos", () => {
    expect(
      construirLineasCambiosDatosVentaManual(
        { precioProducto: 100, producto: "Box  (XXXL)", distanciaVialKm: 3 },
        { precioProducto: 100.0, producto: "Box (XXXL)", distanciaVialKm: 9 }
      )
    ).toEqual([]);
    expect(
      construirLineasCambiosDatosVentaManual({}, { costoEnvio: 0, estadoCobro: "PAGADO" })
    ).toEqual(["$ Envío: (vacío) → $0", "Estado cobro: (vacío) → Pagado"]);
  });
});

describe("Enlaces de la web con retorno a WhatsApp (chat 5285b05f)", () => {
  it("agrega wref a tarjetas de ejemplo, nuestros clientes y catálogo", () => {
    expect(
      anexarWrefEnlacesTinkay(
        "Le comparto un ejemplo:\nhttps://www.tinkay.net/tarjeta-ejemplo/dedicatoria",
        "WA-1R32MX"
      )
    ).toBe("Le comparto un ejemplo:\nhttps://www.tinkay.net/tarjeta-ejemplo/dedicatoria?wref=WA-1R32MX");
    expect(
      anexarWrefEnlacesTinkay(
        "[BOTON_URL: Nuestros Clientes | https://www.tinkay.net/nuestros-clientes]",
        "WA-1R32MX"
      )
    ).toBe("[BOTON_URL: Nuestros Clientes | https://www.tinkay.net/nuestros-clientes?wref=WA-1R32MX]");
    expect(anexarWrefEnlacesTinkay("Vea https://www.tinkay.net/#testimonios.", "WA-1")).toBe(
      "Vea https://www.tinkay.net/?wref=WA-1#testimonios."
    );
    expect(anexarWrefEnlacesTinkay("https://www.tinkay.net/?buscar=aniversario", "WA-1")).toBe(
      "https://www.tinkay.net/?buscar=aniversario&wref=WA-1"
    );
  });

  it("no duplica wref ni toca pagos, seguimiento o edición de tarjeta", () => {
    const yaTiene = "https://www.tinkay.net/?buscar=amor&wref=WA-9";
    expect(anexarWrefEnlacesTinkay(yaTiene, "WA-1")).toBe(yaTiene);
    for (const u of [
      "https://www.tinkay.net/pagar/abc?metodo=tarjeta",
      "https://www.tinkay.net/seguimiento/xyz",
      "https://www.tinkay.net/tarjeta-editar/tok",
    ]) {
      expect(anexarWrefEnlacesTinkay(u, "WA-1")).toBe(u);
    }
    expect(construirMensajeConfianzaPagoTinkay()).toContain("https://www.tinkay.net/nuestros-clientes]");
  });
});

describe("Hora exacta: rango de 1 hora (chat 5285b05f)", () => {
  it("propone un rango de 1 hora alrededor de la hora pedida", () => {
    const r = construirRespuestaHoraExactaCliente({ texto: "Pueden entregar a las 10 am en punto" });
    expect(r).toBe(
      "No manejamos horas exactas; nuestras entregas son por rangos:\nA) 9:00am a 1:00pm\nB) 1:00pm a 5:00pm\nC) 5:00pm a 8:00pm\n\n" +
        "*Observación:* Para las 10:00 am podemos intentar coordinar la entrega entre las 9:30 y 10:30 am, con un costo adicional. Permítame confirmarlo con el taller y en unos minutos le aviso."
    );
    expect(r).not.toMatch(/asesora/i);
  });

  it("si el cliente insiste, no repite la explicación", () => {
    const primera = construirRespuestaHoraExactaCliente({ texto: "a las 10 am en punto" });
    const segunda = construirRespuestaHoraExactaCliente({
      texto: "Ya le dije que lo necesito a las 10 am en punto",
      ultimoMensajeBot: primera,
    });
    expect(segunda).toBe(
      "Entiendo. Ya lo estoy coordinando con el taller para entregarlo entre las 9:30 y 10:30 am; en unos minutos le confirmo."
    );
  });

  it("interpreta tarde, minutos y cruce del mediodía", () => {
    expect(construirRangoUnaHoraTexto(extraerHoraSolicitadaCliente("a las 3 de la tarde")!)).toBe(
      "entre las 2:30 y 3:30 pm"
    );
    expect(construirRangoUnaHoraTexto(extraerHoraSolicitadaCliente("tipo 12:00")!)).toBe(
      "entre las 11:30 am y 12:30 pm"
    );
    expect(extraerHoraSolicitadaCliente("a las 4")).toBe(16 * 60);
    expect(extraerHoraSolicitadaCliente("10:15 am")).toBe(10 * 60 + 15);
  });

  it("fuera de los rangos se coordina con anticipación; sin hora clara no responde", () => {
    expect(construirRespuestaHoraExactaCliente({ texto: "a las 7 am" })).toContain(
      "entre las 6:30 y 7:30 am, con un costo adicional y con anticipación, porque es fuera de nuestros rangos de entrega"
    );
    expect(construirRespuestaHoraExactaCliente({ texto: "a las 9 de la noche" })).toContain("con anticipación");
    expect(construirRespuestaHoraExactaCliente({ texto: "lo antes posible" })).toBeNull();
  });
});

describe("Chat 1a7d5a71 (condolencias): producto, cobro, hora límite y comprobante", () => {
  it("guarda el producto que ARIA confirmó tras la foto del cliente", () => {
    expect(
      extraerProductoConfirmadoPorAria(
        "Entendido, con gusto le ayudo con la Corona XL (Solo Rosas). Su valor es de $120.00. \n\n¿Para cuándo desea realizar su pedido?"
      )
    ).toEqual({ producto: "Corona XL (Solo Rosas)", precioProducto: 120 });
    expect(
      extraerProductoConfirmadoPorAria(
        "Para poder agendarlo, el total de la Corona XL (Solo Rosas) entregada hoy en la Funeraria Memorial Av. América es de $123.00 ($120.00 del arreglo y $3.00 de envío)."
      )
    ).toEqual({ producto: "Corona XL (Solo Rosas)", precioProducto: 120 });
  });

  it("no confunde listados de catálogo ni textos sin producto floral", () => {
    expect(
      extraerProductoConfirmadoPorAria(
        "Estos arreglos están listos:\n![A](https://x/a.jpg)\n*Abanico L* — $33.00\n![B](https://x/b.jpg)\n*Abanico XL* — $45.00"
      )
    ).toBeNull();
    expect(extraerProductoConfirmadoPorAria("El costo de envío es de $3.")).toBeNull();
  });

  it("hora límite: 'la misa es a las 12' propone llegar antes", () => {
    expect(
      construirRespuestaHoraExactaCliente({ texto: "La misa es a las 12  a qué hora se puede entregar" })
    ).toBe(
      "No manejamos horas exactas; nuestras entregas son por rangos:\nA) 9:00am a 1:00pm\nB) 1:00pm a 5:00pm\nC) 5:00pm a 8:00pm\n\n" +
        "*Observación:* Para que llegue antes de las 12:00 pm podemos intentar coordinar la entrega entre las 11:00 am y 12:00 pm, con un costo adicional. Permítame confirmarlo con el taller y en unos minutos le aviso."
    );
    expect(construirRespuestaHoraExactaCliente({ texto: "antes de las 3 de la tarde" })).toContain(
      "antes de las 3:00 pm"
    );
  });

  it("'lo antes posible' es urgencia sin hora, no hora exacta", () => {
    expect(esPedidoUrgenteSinHora("Lo antes posible")).toBe(true);
    expect(esPedidoUrgenteSinHora("lo necesito urgente a las 10")).toBe(false);
    expect(esPedidoUrgenteSinHora("A qué hora sería")).toBe(false);
  });

  it("con comprobante en validación el flujo no vuelve a pedir pago", () => {
    const paso = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Corona XL",
        precioProducto: 120,
        costoEnvio: 3,
        fechaEntrega: "2026-12-20",
        franjaHora: "A) 09:00 - 13:00",
        sector: "Av. América / Rumipamba",
        direccionReferencia: "Funeraria Memorial (Av. América), Quito",
        clasificacionPedido: "CONDOLENCIAS",
        comprobantePendienteValidacion: true,
      },
      ahora: REF_2026_12_19_1509,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(paso?.paso).toBe("COMPROBANTE_EN_VALIDACION");
    expect(paso?.mensaje).toContain("Su comprobante ya está en validación");
    expect(paso?.mensaje).not.toContain("¿Cómo prefiere pagar?");
  });
});

describe("Chat 4392c509: foto + 'algo así, cuánto cuesta'", () => {
  const hoy = "2026-12-20";
  it("con foto o 'algo así' primero identifica el arreglo (no pregunta la fecha)", () => {
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        hoyYmd: hoy,
        textosCliente: [
          "Buenos días algo así cuánto cuesta\n![Imagen adjunta](https://api.ycloud.com/v2/whatsapp/media/download/2102016363815264?sig=x)",
        ],
      })
    ).toBe("CONSULTA_PRODUCTO");
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "FLORISTERIA_OCASIONES",
        hoyYmd: hoy,
        textosCliente: ["cuánto cuesta"],
        clienteEnvioFoto: true,
      })
    ).toBe("CONSULTA_PRODUCTO");
    expect(
      resolverOfertaInicialArreglos({
        tipoVenta: "CONDOLENCIAS",
        hoyYmd: hoy,
        textosCliente: ["quiero uno como este"],
      })
    ).toBe("CONSULTA_PRODUCTO");
  });

  it("sin foto ni referencia a un arreglo sigue preguntando la fecha", () => {
    expect(esConsultaProductoEspecifico(["Busco algo para mi aniversario"])).toBe(false);
    expect(construirBloqueConsultaProductoFoto()).toContain("consultar_catalogo");
  });
});

describe("Chat ecc51345: cambios manuales y mensajes sin respuesta al reanudar", () => {
  it("propone avisar al cliente el costo de envío y el total", () => {
    expect(
      construirAvisoClienteCambioDatos(
        { producto: "Corona (L)", precioProducto: 70 },
        { producto: "Corona (L)", precioProducto: 70, costoEnvio: 3 }
      )
    ).toBe("El servicio de entrega a la ubicación indicada es de $3. El total de su pedido es de *$73*.");
    expect(
      construirAvisoClienteCambioDatos({ costoEnvio: 3, precioProducto: 70 }, { costoEnvio: 0, precioProducto: 70 })
    ).toBe("El servicio de entrega a la ubicación indicada es gratuito. El total de su pedido es de *$70*.");
  });

  it("no propone aviso si el cambio no afecta al cliente", () => {
    expect(
      construirAvisoClienteCambioDatos({ preferenciasDetalle: "" }, { preferenciasDetalle: "rosas blancas" })
    ).toBeNull();
  });

  it("el log de cambios no registra valores por defecto autocompletados", () => {
    expect(
      construirLineasCambiosDatosVentaManual(
        {},
        { estadoCobro: "COTIZANDO", nombreCliente: "Familia TG", costoEnvio: 3 }
      )
    ).toEqual(["$ Envío: (vacío) → $3"]);
  });

  it("detecta mensajes del cliente sin respuesta cuando después respondió la asesora", () => {
    const r = construirResumenEstadoChatParaReanudacion({
      mensajes: [
        { origen: "CLIENTE", contenido: "Pueden entregar antes de las 10 am que es la misa", autorNombre: null, creadoEn: "2026-12-20T13:34:05Z" },
        { origen: "BOT_ARIA", contenido: "Una asesora está validando...", autorNombre: null, creadoEn: "2026-12-20T13:34:14Z" },
        { origen: "CLIENTE", contenido: "Es en Monteolivo de la 6 de diciembre", autorNombre: null, creadoEn: "2026-12-20T13:34:50Z" },
        { origen: "ASESORA_HUMANA", contenido: "Si me confirma hasta las 9am...", autorNombre: "Kleber", creadoEn: "2026-12-20T13:36:02Z" },
      ],
      datosVenta: null,
    });
    expect(r.hayMensajePendienteCliente).toBe(false);
    expect(r.mensajesClienteSinRespuestaIa).toEqual(["Es en Monteolivo de la 6 de diciembre"]);
  });
});

describe("Chat e41a606f: 'hasta las 12' sin pasar a una asesora", () => {
  it("detecta la hora límite y responde con validación y costo adicional", () => {
    expect(extraerHoraSolicitadaCliente("pueden entregarlo hasta las 12 ??")).toBe(12 * 60);
    expect(detectarSolicitudHorarioEspecifico("pueden entregarlo hasta las 12 ??")).toBe(true);
    const r = construirRespuestaHoraExactaCliente({ texto: "pueden entregarlo hasta las 12 ??" });
    expect(r).toBe(
      "No manejamos horas exactas; nuestras entregas son por rangos:\nA) 9:00am a 1:00pm\nB) 1:00pm a 5:00pm\nC) 5:00pm a 8:00pm\n\n" +
        "*Observación:* Para que llegue antes de las 12:00 pm podemos intentar coordinar la entrega entre las 11:00 am y 12:00 pm, con un costo adicional. Permítame confirmarlo con el taller y en unos minutos le aviso."
    );
    expect(r).not.toMatch(/asesora/i);
    expect(construirRespuestaHoraExactaCliente({ texto: "a más tardar a las 4" })).toContain("antes de las 4:00 pm");
    expect(construirRespuestaHoraExactaCliente({ texto: "máximo a las 11 am" })).toContain("antes de las 11:00 am");
  });

  it("si insiste, confirma que se está revisando sin repetir", () => {
    const primera = construirRespuestaHoraExactaCliente({ texto: "hasta las 12" });
    expect(
      construirRespuestaHoraExactaCliente({ texto: "pero hasta las 12 por favor", ultimoMensajeBot: primera })
    ).toBe("Entiendo. Ya lo estoy coordinando con el taller para entregarlo entre las 11:00 am y 12:00 pm; en unos minutos le confirmo.");
  });

  it("el reintento por fotos repetidas pide solo texto y prohíbe derivar a una asesora", () => {
    expect(INSTRUCCION_REINTENTO_SIN_FOTOS_REPETIDAS).toContain("NO REPITAS FOTOS");
    expect(INSTRUCCION_REINTENTO_SIN_FOTOS_REPETIDAS).toContain("NUNCA digas que una asesora");
  });
});
