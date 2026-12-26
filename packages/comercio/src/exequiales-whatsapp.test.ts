import { describe, expect, it } from "vitest";
import {
  ahoraEcuadorExequiales,
  componerObservacionesExequial,
  interpretarLoteExequialesWhatsapp,
  leerObservacionesExequial,
  ultimos9TelefonoExequiales,
  type OrdenExequialAbierta,
} from "./exequiales-whatsapp";

/** Hora de Ecuador → instante (UTC-5) */
function enEcuador(fecha: string, hora: string) {
  return ahoraEcuadorExequiales(new Date(`${fecha}T${hora}:00-05:00`));
}

function msgs(...textos: string[]) {
  return textos.map((texto, i) => ({ id: `m${i + 1}`, texto }));
}

function orden(p: Partial<OrdenExequialAbierta> & { codigo: string }): OrdenExequialAbierta {
  return {
    ordenId: `id-${p.codigo}`,
    fechaEntrega: "2026-12-23",
    horaEspecifica: null,
    salaServicio: null,
    fallecido: null,
    observaciones: null,
    productoResumen: "Set condolencias (3 arreglos)",
    creadoEn: "2026-12-23T13:00:00.000Z",
    ...p,
  };
}

describe("Exequiales por WhatsApp: pedidos nuevos", () => {
  it("un set con sala y hora en la misma ráfaga", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hola Nancy buenos días", "M ayudas con un set de condolencias", "Para la sala#3 a las 14:00"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-23", "08:18"),
      saludo: "Cris",
    });
    expect(r.crear).toHaveLength(1);
    expect(r.crear[0]!).toMatchObject({ sala: "Sala 3", hora: "14:00", fechaEntrega: "2026-12-23", nuevo: true });
    expect(r.crear[0]!.producto).toBe("Set condolencias (3 arreglos)");
    expect(r.respuesta).toBe(
      "Hola Cris, buenos días.\nCon gusto, ya lo preparamos: set de condolencias para la Sala 3, hoy a las 14:00."
    );
    expect(r.alertas).toHaveLength(0);
  });

  it("saluda según la hora; en una ráfaga seguida no repite el saludo", () => {
    const noche = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hola Nancy buenas noches m ayudas con un set de condolencias para la sala #2", "A las 9:00", "Es hombre"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-25", "20:47"),
      saludo: "Cris",
    });
    expect(noche.respuesta).toBe(
      "Hola Cris, buenas noches.\nCon gusto, ya lo preparamos: set de condolencias para la Sala 2, mañana a las 9:00, para hombre."
    );

    // 20 minutos después, «otro set» sin saludo: no se vuelve a saludar
    const seguido = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Nancy m ayudas con otro set de condolencias para la sala#4 a las 10:00"),
      ordenesAbiertas: [
        orden({ codigo: "OT-0296", fechaEntrega: "2026-12-26", horaEspecifica: "09:00", salaServicio: "Sala 2", creadoEn: "2026-12-26T01:48:16.000Z", deEsteChat: true }),
      ],
      ahora: enEcuador("2026-12-25", "21:08"),
      saludo: "Cris",
    });
    expect(seguido.respuesta?.startsWith("Con gusto Cris, ya lo preparamos")).toBe(true);

    // Primera solicitud del día sin saludo del coordinador: sí se saluda
    const primera = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Nancy m ayudas con un set para la sala#4 a las 13:00"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-26", "14:05"),
      saludo: "Cris",
    });
    expect(primera.respuesta?.startsWith("Hola Cris, buenas tardes.\nCon gusto, ya lo preparamos")).toBe(true);
  });

  it("los cambios a un pedido ya confirmado no llevan saludo", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hola, para las 13:00"),
      ordenesAbiertas: [orden({ codigo: "OT-0295", fechaEntrega: "2026-12-25", salaServicio: "Sala 4", creadoEn: "2026-12-25T14:10:05.000Z", deEsteChat: true })],
      ahora: enEcuador("2026-12-25", "09:17"),
      saludo: "Cris",
    });
    expect(r.respuesta?.startsWith("Anotado Cris:")).toBe(true);
  });

  it("de noche, una hora de la mañana es para mañana", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Holaaa Nancy X favor  un set de condolencias para la Sala#3 a las 8"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-21", "18:12"),
    });
    expect(r.crear[0]!).toMatchObject({ fechaEntrega: "2026-12-22", hora: "08:00", sala: "Sala 3" });
    expect(r.respuesta).toContain("mañana a las 8:00");
  });

  it("«para mañana» explícito, «sala# 1» y hora suelta «9:00»", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs(
        "Hola Nancy buenas tardes para mañana m ayudas con un set de condolencias para sala# 1 a las 8:30 gracias",
        "Nancy buenas noches m ayudas con  otro set  de condolencias para la sala#4 9:00"
      ),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-08", "17:22"),
    });
    expect(r.crear.map((c) => [c.sala, c.hora, c.fechaEntrega])).toEqual([
      ["Sala 1", "08:30", "2026-12-09"],
      ["Sala 4", "09:00", "2026-12-09"],
    ]);
  });

  it("dos sets: la hora y las salas que llegan después se reparten en orden", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Buenos días Nancy ayudas con dos sets de condolencias", "Antes de las 9", "Para la sala#2 y #3"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-07", "07:43"),
      saludo: "Cris",
    });
    expect(r.crear.map((c) => [c.sala, c.hora])).toEqual([
      ["Sala 2", "09:00"],
      ["Sala 3", "09:00"],
    ]);
    expect(r.respuesta).toContain("ya los preparamos: 2 sets de condolencias:");
    expect(r.respuesta).toContain("- Sala 2, hoy a las 9:00");
  });

  it("capilla con nombre en la misma línea o en la siguiente", () => {
    const r1 = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hola Nancy buenos días me ayudas con un set de condolencias para capilla la concordia a las 12:00"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-14", "08:45"),
    });
    expect(r1.crear[0]!).toMatchObject({ sala: "Capilla / Oficina", lugar: "Capilla La Concordia", hora: "12:00" });
    expect(r1.crear[0]!.observaciones).toBe("Lugar: Capilla La Concordia");

    const r2 = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Xfa otro set de condolencias", "Capilla", "Lucha de los pobres", "Para q bajen los dos sets a las 17:30"),
      ordenesAbiertas: [
        orden({ codigo: "OT-1", fechaEntrega: "2026-12-14", creadoEn: "2026-12-14T19:02:00.000Z" }),
      ],
      ahora: enEcuador("2026-12-14", "14:48"),
    });
    expect(r2.crear[0]!).toMatchObject({ lugar: "Capilla Lucha de los Pobres", hora: "17:30" });
    expect(r2.actualizar[0]!).toMatchObject({ codigo: "OT-1", hora: "17:30" });
  });

  it("sala externa y funeraria externa van a «Capilla / Oficina» con el lugar anotado", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hola buenas noches Nancy para mañana me ayudan con un set de condolencias sala externa a las 9:00"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-06", "21:35"),
    });
    expect(r.crear[0]!).toMatchObject({ sala: "Capilla / Oficina", lugar: "Sala externa", fechaEntrega: "2026-12-07" });
    expect(r.respuesta).toContain("para la sala externa, mañana a las 9:00");
  });

  it("sin sala ni hora: se crea igual (el taller empieza) y se pregunta", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Holaa Nancy Irán preparando dos set de condolencias", "Ya les aviso la hora"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-21", "08:30"),
      saludo: "Cris",
    });
    expect(r.crear).toHaveLength(2);
    expect(r.crear[0]!.observaciones).toBe("Sala por confirmar · Hora por confirmar");
    expect(r.respuesta).toContain("Quedamos atentos a la hora y a la sala.");
  });

  it("«otro ser» (error de tipeo) también es un pedido; «Ese set gracias» no", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Irán preparando otro ser ya t digo la hora", "Ese set gracias"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-14", "14:02"),
    });
    expect(r.crear).toHaveLength(1);
  });

  it("no duplica un pedido igual creado a mano hace minutos", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("M ayudas con un set de condolencias para la sala#3 a las 14:00"),
      ordenesAbiertas: [
        orden({ codigo: "OT-7", salaServicio: "Sala 3", horaEspecifica: "14:00", creadoEn: "2026-12-23T13:15:00.000Z" }),
      ],
      ahora: enEcuador("2026-12-23", "08:20"),
    });
    expect(r.crear).toHaveLength(0);
    expect(r.avisos[0]!).toContain("Ya existía OT-7");
  });
});

describe("Exequiales por WhatsApp: datos que llegan después", () => {
  const abierta = orden({ codigo: "OT-30", creadoEn: "2026-12-23T13:17:00.000Z" });

  it("sala y hora para el pedido que esperaba la hora", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("A las 18:00 sala #4", "Xfa"),
      ordenesAbiertas: [abierta],
      ahora: enEcuador("2026-12-23", "08:40"),
      saludo: "Cris",
    });
    expect(r.crear).toHaveLength(0);
    expect(r.actualizar[0]!).toMatchObject({ codigo: "OT-30", sala: "Sala 4", hora: "18:00" });
    expect(r.actualizar[0]!.cambios.sort()).toEqual(["hora", "sala"]);
    expect(r.respuesta).toBe("Anotado Cris: Sala 4, hoy a las 18:00.");
  });

  it("fallecido y «Hombre» se anotan sin responder", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hombre", "(+) PEREZ LOPEZ JUAN CARLOS"),
      ordenesAbiertas: [{ ...abierta, salaServicio: "Sala 3", horaEspecifica: "14:00" }],
      ahora: enEcuador("2026-12-23", "08:21"),
    });
    expect(r.actualizar[0]!).toMatchObject({ fallecido: "PEREZ LOPEZ JUAN CARLOS", genero: "Hombre" });
    expect(r.actualizar[0]!.observaciones).toBe("Para hombre");
    expect(r.respuesta).toBeNull();
  });

  it("(+) con sala en la misma línea va a ese pedido", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("(+) RAMIREZ TORRES ANA MARIA SALA#3"),
      ordenesAbiertas: [
        orden({ codigo: "OT-40", salaServicio: "Sala 3", horaEspecifica: "10:00" }),
        orden({ codigo: "OT-41", salaServicio: "Capilla / Oficina", observaciones: "Lugar: Sala externa", horaEspecifica: "09:00" }),
      ],
      ahora: enEcuador("2026-12-23", "06:24"),
    });
    expect(r.actualizar).toHaveLength(1);
    expect(r.actualizar[0]!).toMatchObject({ codigo: "OT-40", fallecido: "RAMIREZ TORRES ANA MARIA" });
  });

  it("«L de la Sala #3 a las 8 y los demás a las 9:00»", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("L de la Sala #3 a las 8 y los demás a las 9:00"),
      ordenesAbiertas: [
        orden({ codigo: "A", fechaEntrega: "2026-12-22", salaServicio: "Sala 3", horaEspecifica: "08:00", creadoEn: "2026-12-21T23:12:00.000Z" }),
        orden({ codigo: "B", fechaEntrega: "2026-12-22", horaEspecifica: "08:00", creadoEn: "2026-12-22T00:25:00.000Z" }),
        orden({ codigo: "C", fechaEntrega: "2026-12-22", salaServicio: "Sala 4", horaEspecifica: "09:00", creadoEn: "2026-12-22T01:27:00.000Z" }),
      ],
      ahora: enEcuador("2026-12-21", "20:28"),
    });
    expect(r.actualizar.map((a) => [a.codigo, a.hora])).toEqual([["B", "09:00"]]);
  });

  it("FUN. EXTERNA con fallecido y «El otro capilla Esmeraldas»", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("FUN. EXTERNA (+) GARCIA MORA LUISA ELENA", "El otro capilla Esmeraldas"),
      ordenesAbiertas: [
        orden({ codigo: "X", fechaEntrega: "2026-12-21", horaEspecifica: "12:00", creadoEn: "2026-12-21T13:30:00.000Z" }),
        orden({ codigo: "Y", fechaEntrega: "2026-12-21", horaEspecifica: "12:00", creadoEn: "2026-12-21T13:30:01.000Z" }),
      ],
      ahora: enEcuador("2026-12-21", "09:35"),
    });
    expect(r.actualizar.map((a) => [a.codigo, a.lugar, a.fallecido])).toEqual([
      ["X", "Funeraria externa", "GARCIA MORA LUISA ELENA"],
      ["Y", "Capilla Esmeraldas", null],
    ]);
  });
});

describe("Exequiales por WhatsApp: avisos al equipo", () => {
  it("cancelación: no se anula nada, se avisa con el pedido relacionado", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Solo un set", "L otro ya no", "L de sala externa", "X fa"),
      ordenesAbiertas: [
        orden({ codigo: "OT-50", salaServicio: "Sala 3", horaEspecifica: "10:00" }),
        orden({ codigo: "OT-51", salaServicio: "Capilla / Oficina", observaciones: "Lugar: Sala externa", horaEspecifica: "09:00" }),
      ],
      ahora: enEcuador("2026-12-23", "06:27"),
    });
    expect(r.crear).toHaveLength(0);
    expect(r.actualizar).toHaveLength(0);
    expect(r.alertas[0]!.tipo).toBe("CANCELACION");
    expect(r.alertas[0]!.codigos).toEqual(["OT-51"]);
    expect(r.respuesta).toBeNull();
  });

  it("consulta por las flores y temas administrativos", () => {
    const r1 = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Q paso con las flores"),
      ordenesAbiertas: [orden({ codigo: "OT-60", salaServicio: "Sala 2", horaEspecifica: "09:00" })],
      ahora: enEcuador("2026-12-23", "08:21"),
    });
    expect(r1.alertas.map((a) => a.tipo)).toEqual(["CONSULTA_ESTADO"]);
    expect(r1.alertas[0]!.codigos).toEqual(["OT-60"]);

    const r2 = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Y las facturas hasta l 24 de diciembre"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-23", "14:12"),
    });
    expect(r2.alertas.map((a) => a.tipo)).toEqual(["ADMINISTRATIVO"]);
    expect(r2.crear).toHaveLength(0);
  });

  it("una lista de fallecidos con fechas es para facturación, no un pedido", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("(+) UNO DOS TRES 1/12/2026\n(+) CUATRO CINCO SEIS 2/12/2026"),
      ordenesAbiertas: [orden({ codigo: "OT-70", salaServicio: "Sala 3", horaEspecifica: "14:30" })],
      ahora: enEcuador("2026-12-23", "08:57"),
    });
    expect(r.actualizar).toHaveLength(0);
    expect(r.avisos[0]!).toContain("facturación");
  });

  it("«Total N sets» que no cuadra avisa al equipo", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Total tres sets"),
      ordenesAbiertas: [orden({ codigo: "OT-80", salaServicio: "Sala 1", horaEspecifica: "16:00" })],
      ahora: enEcuador("2026-12-23", "10:00"),
    });
    expect(r.alertas[0]!.tipo).toBe("TOTAL_NO_CUADRA");
  });

  it("saludos, gracias y reacciones no generan nada", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hola Nancy buenos días", "Gracias", "Oki", "Mensaje (reaction)", "Ya t digo la hora", "Siii"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-23", "10:00"),
    });
    expect(r).toMatchObject({ crear: [], actualizar: [], alertas: [], avisos: [], respuesta: null });
  });

  it("pedidos que ya pasaron su hora no reciben datos nuevos", () => {
    const r = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("(+) NOMBRE DE PRUEBA UNO"),
      ordenesAbiertas: [orden({ codigo: "OT-90", salaServicio: "Sala 2", horaEspecifica: "09:00" })],
      ahora: enEcuador("2026-12-23", "15:00"),
    });
    expect(r.actualizar).toHaveLength(0);
    expect(r.alertas[0]!.tipo).toBe("SIN_PEDIDO");
  });
});

describe("Exequiales por WhatsApp: utilidades", () => {
  it("observaciones: se leen y se recomponen sin perder notas del equipo", () => {
    const leidas = leerObservacionesExequial("Lugar: Capilla Uyumbicho · Para mujer · Hora por confirmar · Llevar base alta");
    expect(leidas).toEqual({ lugar: "Capilla Uyumbicho", genero: "Mujer", otras: ["Llevar base alta"] });
    expect(
      componerObservacionesExequial({ lugar: leidas.lugar, genero: leidas.genero, hora: "08:00", sala: "Capilla / Oficina", otras: leidas.otras })
    ).toBe("Lugar: Capilla Uyumbicho · Para mujer · Llevar base alta");
  });

  it("teléfonos: compara por los últimos 9 dígitos", () => {
    expect(ultimos9TelefonoExequiales("+593 96 952 4175")).toBe("969524175");
    expect(ultimos9TelefonoExequiales("0969524175")).toBe("969524175");
  });
});

describe("Exequiales por WhatsApp: set y cubre cofre en la misma mañana (chat del 26/12)", () => {
  type Estado = OrdenExequialAbierta[];
  let siguiente = 296;
  /** Aplica el resultado como lo hace el webhook (crear y actualizar) */
  function aplicar(estado: Estado, r: ReturnType<typeof interpretarLoteExequialesWhatsapp>, creadoEn: string): Estado {
    const nuevo = estado.map((o) => ({ ...o }));
    for (const c of r.crear) {
      const codigo = `OT-0${siguiente++}`;
      nuevo.push(
        orden({
          codigo,
          fechaEntrega: c.fechaEntrega,
          horaEspecifica: c.hora,
          salaServicio: c.sala,
          fallecido: c.fallecido,
          observaciones: c.observaciones,
          productoResumen: c.producto,
          creadoEn,
          deEsteChat: true,
        })
      );
    }
    for (const a of r.actualizar) {
      const o = nuevo.find((x) => x.ordenId === a.ordenId)!;
      o.fechaEntrega = a.fechaEntrega;
      o.horaEspecifica = a.hora;
      o.salaServicio = a.sala;
      o.fallecido = a.fallecido;
      o.observaciones = a.observaciones;
    }
    return nuevo;
  }
  const lote = (estado: Estado, hora: string, ...textos: string[]) =>
    interpretarLoteExequialesWhatsapp({
      mensajes: msgs(...textos),
      ordenesAbiertas: estado,
      ahora: enEcuador("2026-12-26", hora),
      saludo: "Cris",
    });

  it("un set para la Sala 2 a las 9:00 y un cubre cofre para la Sala 1 a las 10:00", () => {
    siguiente = 296;
    let estado: Estado = [];
    const noche = interpretarLoteExequialesWhatsapp({
      mensajes: msgs("Hola Nancy buenas noches m ayudas con un set de condolencias para la sala #2", "A las 9:00", "Es hombre"),
      ordenesAbiertas: [],
      ahora: enEcuador("2026-12-25", "20:47"),
      saludo: "Cris",
    });
    estado = aplicar(estado, noche, "2026-12-26T01:48:16.000Z");
    expect(estado[0]).toMatchObject({ codigo: "OT-0296", fechaEntrega: "2026-12-26", horaEspecifica: "09:00", salaServicio: "Sala 2" });

    // 06:27 «M ayudas con un cubre para la sala#1» / «A las 10:00»
    const r1 = lote(estado, "06:27", "Hola Nancy buenos días", "M ayudas con un cubre para la sala#1", "A las 10:00");
    expect(r1.crear).toHaveLength(1);
    expect(r1.crear[0]).toMatchObject({ sala: "Sala 1", hora: "10:00", fechaEntrega: "2026-12-26", producto: "Cubre cofre (1 arreglo)" });
    expect(r1.actualizar).toHaveLength(0); // el set de la Sala 2 no se toca
    expect(r1.alertas).toHaveLength(0);
    expect(r1.respuesta).toBe("Hola Cris, buenos días.\nCon gusto, ya lo preparamos: cubre cofre para la Sala 1, hoy a las 10:00.");
    estado = aplicar(estado, r1, "2026-12-26T11:27:56.000Z");

    // 06:29 aclara las dos cosas en una línea: no se crea nada nuevo ni se cambia nada
    const r2 = lote(
      estado,
      "06:29",
      "Para la sala#2 es un set completo a las 9:00 y para la sala#1 solo cubre cofre",
      "A las 10"
    );
    expect(r2.crear).toHaveLength(0);
    expect(r2.actualizar).toHaveLength(0);
    expect(r2.alertas).toHaveLength(0);
    estado = aplicar(estado, r2, "2026-12-26T11:29:34.000Z");

    // 06:30 «A las 9:00» suelto: ya es la hora del set → no mueve nada
    const r3 = lote(estado, "06:30", "A las 9:00");
    expect(r3.actualizar).toHaveLength(0);
    expect(r3.alertas).toHaveLength(0);

    // 06:31 «Y L cubre cofre a las 10» → es el cubre cofre (ya estaba a las 10)
    const r4 = lote(estado, "06:31", "Y L cubre cofre a las 10");
    expect(r4.crear).toHaveLength(0);
    expect(r4.actualizar).toHaveLength(0);
    expect(r4.alertas).toHaveLength(0);

    expect(estado.map((o) => [o.codigo, o.salaServicio, o.horaEspecifica, o.productoResumen])).toEqual([
      ["OT-0296", "Sala 2", "09:00", "Set condolencias (3 arreglos)"],
      ["OT-0297", "Sala 1", "10:00", "Cubre cofre (1 arreglo)"],
    ]);
  });

  it("si el set quedó mal a las 10:00, la aclaración lo devuelve a las 9:00 y crea el cubre cofre", () => {
    siguiente = 297;
    const estado: Estado = [
      orden({
        codigo: "OT-0296",
        fechaEntrega: "2026-12-26",
        horaEspecifica: "10:00",
        salaServicio: "Sala 2",
        observaciones: "Para hombre",
        creadoEn: "2026-12-26T01:48:16.000Z",
        deEsteChat: true,
      }),
    ];
    const r = lote(estado, "06:29", "Para la sala#2 es un set completo a las 9:00 y para la sala#1 solo cubre cofre", "A las 10");
    expect(r.actualizar).toHaveLength(1);
    expect(r.actualizar[0]).toMatchObject({ codigo: "OT-0296", hora: "09:00", cambios: ["hora"] });
    expect(r.crear).toHaveLength(1);
    expect(r.crear[0]).toMatchObject({ sala: "Sala 1", hora: "10:00", producto: "Cubre cofre (1 arreglo)" });
    expect(r.respuesta).toBe(
      "Hola Cris, buenos días.\nCon gusto, ya lo preparamos: cubre cofre para la Sala 1, hoy a las 10:00.\nTambién anotamos: Sala 2, hoy a las 9:00, para hombre."
    );
  });

  it("una hora suelta con varios pedidos abiertos no se adivina: se avisa al equipo", () => {
    const estado: Estado = [
      orden({ codigo: "OT-1", fechaEntrega: "2026-12-26", horaEspecifica: "09:00", salaServicio: "Sala 2", creadoEn: "2026-12-26T01:00:00.000Z", deEsteChat: true }),
      orden({ codigo: "OT-2", fechaEntrega: "2026-12-26", horaEspecifica: "10:00", salaServicio: "Sala 1", productoResumen: "Cubre cofre (1 arreglo)", creadoEn: "2026-12-26T11:00:00.000Z", deEsteChat: true }),
    ];
    const r = lote(estado, "06:40", "A las 11:00");
    expect(r.actualizar).toHaveLength(0);
    expect(r.alertas.map((a) => a.tipo)).toEqual(["SIN_PEDIDO"]);
  });

  it("un recordatorio con producto y sala no crea un pedido", () => {
    const r = lote([], "13:29", "Holaa Nancy no te olvides del set de condolencias N la sala#3");
    expect(r.crear).toHaveLength(0);
    expect(r.avisos.join(" ")).toContain("Recordatorio");
  });

  it("«otro set» para una sala con pedido sí crea otro", () => {
    const estado: Estado = [
      orden({ codigo: "OT-1", fechaEntrega: "2026-12-26", horaEspecifica: "09:00", salaServicio: "Sala 3", creadoEn: "2026-12-26T11:00:00.000Z", deEsteChat: true }),
    ];
    const r = lote(estado, "08:00", "Irán haciendo otro set para la sala#3 a las 14:00");
    expect(r.crear).toHaveLength(1);
    expect(r.crear[0]).toMatchObject({ sala: "Sala 3", hora: "14:00" });
  });
});
