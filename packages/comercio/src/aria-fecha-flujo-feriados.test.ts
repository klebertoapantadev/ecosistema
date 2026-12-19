import { describe, expect, it } from "vitest";
import {
  ariaConfirmaFechaSinGuardar,
  construirReglasHorariosYBotonesParaAria,
  detectarPreguntaRepetidaCliente,
  evaluarFeriadoEntregaTinkay,
  extraerFechaDeMensajesPreviosCliente,
  MENSAJE_ESPERA_ESCALAMIENTO_HUMANO,
  normalizarFechaEntregaEspanol,
  resolverSiguientePasoFlujoGuiadoChat,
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
    expect(pasoUb?.mensaje).toContain("¿A qué dirección lo enviamos?");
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
      "Gracias por su paciencia 🌸 Una de nuestras asesoras revisará su pedido y le escribirá en unos minutos."
    );
  });
});
