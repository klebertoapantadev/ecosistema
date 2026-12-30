import { describe, expect, it, vi } from "vitest";
import {
  extraerConsultaLugarDeUrlMapa,
  buscarUbicacionFrecuenteEnTexto,
  clasificarSectorReparto,
  construirDetalleDireccionDesdeNominatim,
  cotizarEnvioDomicilio,
  crearConfiguracionLogisticaPorDefecto,
  decodificarPlusCode,
  extraerCoordenadasDeTexto,
  extraerNombreLugarDeUrlMapa,
  normalizarSectoresReparto,
  normalizarUbicacionesFrecuentes,
  obtenerPrimeraFechaEntregaDisponible,
  resolverEnlaceMapaACoordenadas,
  resolverHorariosRepartoParaFecha,
  SECTORES_REPARTO_QUITO_POR_DEFECTO,
  UBICACIONES_FRECUENTES_FUNERARIAS_QUITO,
  validarFechaYHorarioEntrega,
  ZONA_ECONOMICA_SUR_VALLE_TINKAY,
  extraerCoordenadasDeTextoOUrl,
  puntoEnPoligono,
  redondearTarifaComercialEnvio,
} from "./logistica";

describe("Motor de logística y cobertura Tinkay", () => {
  const config = crearConfiguracionLogisticaPorDefecto("tinkay");

  it("extrae el pin exacto !3d!4d de Google Maps por encima del viewport @", () => {
    const url =
      "https://www.google.com/maps/place/Tinkay+G%26F/@-0.1648075,-78.4687499,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d-0.1648075!4d-78.466175";
    const coords = extraerCoordenadasDeTextoOUrl(url);
    expect(coords).toEqual({ lat: -0.1648075, lng: -78.466175 });
  });

  it("extrae coordenadas de enlaces de Apple Maps, Waze y texto plano", () => {
    expect(
      extraerCoordenadasDeTextoOUrl("https://maps.apple.com/?ll=-0.18412,-78.48471&q=Carolina")
    ).toEqual({ lat: -0.18412, lng: -78.48471 });

    expect(
      extraerCoordenadasDeTextoOUrl("https://waze.com/ul?ll=-0.20510%2C-78.43520&navigate=yes")
    ).toEqual({ lat: -0.2051, lng: -78.4352 });

    expect(extraerCoordenadasDeTextoOUrl("Mi ubicación es -0.19815, -78.48122 gracias")).toEqual({
      lat: -0.19815,
      lng: -78.48122,
    });
  });

  it("aplica $0.00 (Envío Gratis) dentro de Centro-Norte de Quito (isodistancia real <= 4 km en auto)", () => {
    const quicentro = { lat: -0.1763, lng: -78.4793 };
    expect(puntoEnPoligono(quicentro, config.zonas[0]!.poligono)).toBe(true);

    const res = cotizarEnvioDomicilio({
      config,
      destino: quicentro,
      distanciaVialKm: 2.34,
    });
    expect(res.dentroCobertura).toBe(true);
    expect(res.reglaAplicada).toBe("ZONA_GRATIS");
    expect(res.costoTotalEnvio).toBe(0);
    expect(res.zonaDetectada?.codigo).toBe("centro_norte_quito");

    // Verificar isodistancia real de 4 km en auto: incluye sectores alcanzables por calles (Quicentro, El Inca)
    // y excluye áreas sin calles vehiculares (bosque interior Parque Metropolitano) o >4 km en auto (Plaza Foch)
    expect(puntoEnPoligono({ lat: -0.1455, lng: -78.4712 }, config.zonas[0]!.poligono)).toBe(true);
    expect(puntoEnPoligono({ lat: -0.178, lng: -78.46 }, config.zonas[0]!.poligono)).toBe(false);
    expect(puntoEnPoligono({ lat: -0.2014, lng: -78.4912 }, config.zonas[0]!.poligono)).toBe(false);
  });

  it("aplica $0.75 extra por cada km adicional sobre la zona gratuita de 4 km (5 km -> $0.75 hasta 24 km -> $15.00)", () => {
    // Parque La Carolina Sur (~4-5 km en auto): cae en Entrega $0.75 (5 km) -> $0.75 exacto sin redondeo a $1.00
    const carolinaSur = { lat: -0.184, lng: -78.4846 };
    const res5 = cotizarEnvioDomicilio({
      config,
      destino: carolinaSur,
      distanciaVialKm: 4.5,
    });
    expect(res5.reglaAplicada).toBe("ZONA_TARIFA_FIJA");
    expect(res5.zonaDetectada?.nombre).toBe("Entrega 5km");
    expect(res5.costoTotalEnvio).toBe(0.75);

    // Plaza Foch / La Mariscal (~5.25 km en auto): cae en Entrega 6km ($1.50)
    const plazaFoch = { lat: -0.2014, lng: -78.4912 };
    const res6 = cotizarEnvioDomicilio({
      config,
      destino: plazaFoch,
      distanciaVialKm: 5.25,
    });
    expect(res6.reglaAplicada).toBe("ZONA_TARIFA_FIJA");
    expect(res6.zonaDetectada?.nombre).toBe("Entrega 6km");
    expect(res6.costoTotalEnvio).toBe(1.5);

    // Centro Histórico (~8.59 km en auto): cae en Entrega 9km ($3.75 exacto)
    const centroHistorico = { lat: -0.2201, lng: -78.5123 };
    const res9 = cotizarEnvioDomicilio({
      config,
      destino: centroHistorico,
      distanciaVialKm: 8.59,
    });
    expect(res9.reglaAplicada).toBe("ZONA_TARIFA_FIJA");
    expect(res9.zonaDetectada?.nombre).toBe("Entrega 9km");
    expect(res9.costoTotalEnvio).toBe(3.75);

    // Carcelén (~12.47 km en auto): fuera de 12 km ($6.00), dentro de 13 km ($6.75)
    const carcelen = { lat: -0.0885, lng: -78.474 };
    expect(puntoEnPoligono(carcelen, config.zonas.find((z) => z.codigo === "entrega_12km")!.poligono)).toBe(false);
    expect(puntoEnPoligono(carcelen, config.zonas.find((z) => z.codigo === "entrega_13km")!.poligono)).toBe(true);

    // Verificar anillos exteriores hasta 24 km ($15.00)
    expect(puntoEnPoligono({ lat: -0.095, lng: -78.423 }, config.zonas.find((z) => z.codigo === "entrega_14km")!.poligono)).toBe(true);
    expect(puntoEnPoligono({ lat: -0.252, lng: -78.522 }, config.zonas.find((z) => z.codigo === "entrega_17km")!.poligono)).toBe(true);
    expect(puntoEnPoligono({ lat: -0.264, lng: -78.538 }, config.zonas.find((z) => z.codigo === "entrega_19km")!.poligono)).toBe(true);
    expect(puntoEnPoligono({ lat: -0.056, lng: -78.458 }, config.zonas.find((z) => z.codigo === "entrega_20km")!.poligono)).toBe(true);
    expect(puntoEnPoligono({ lat: -0.298, lng: -78.552 }, config.zonas.find((z) => z.codigo === "entrega_23km")!.poligono)).toBe(true);
    expect(puntoEnPoligono({ lat: -0.008, lng: -78.453 }, config.zonas.find((z) => z.codigo === "entrega_24km")!.poligono)).toBe(true);
  });

  it("aplica tarifa fija de zona en Cumbayá ($3.50)", () => {
    const parqueCumbaya = { lat: -0.205, lng: -78.435 };
    const res = cotizarEnvicilioHelper(config, parqueCumbaya, 9.8);
    expect(res.reglaAplicada).toBe("ZONA_TARIFA_FIJA");
    expect(res.zonaDetectada?.codigo).toBe("cumbaya_nayon");
    expect(res.costoTotalEnvio).toBe(3.5);
  });

  it("aplica fórmula (km * $0.75 - $3.00) con mínimo $0.75 fuera de zona gratis cuando es POR_KM", () => {
    // Sur de Quito - Villaflora (4.5 km viales: 4.5*0.75 - 3 = 0.375 -> aplica mínimo $0.75 -> redondeo comercial $1.00)
    const villaflora = { lat: -0.245, lng: -78.518 };
    const resCerca = cotizarEnvioDomicilio({
      config,
      destino: villaflora,
      distanciaVialKm: 4.5,
    });
    expect(resCerca.reglaAplicada).toBe("CALCULO_POR_KM");
    expect(resCerca.costoTotalEnvio).toBe(1.0);

    // Quitumbe (16 km viales: 16*0.75 - 3 = $9.00)
    const quitumbe = { lat: -0.298, lng: -78.552 };
    const resLejos = cotizarEnvioDomicilio({
      config,
      destino: quitumbe,
      distanciaVialKm: 16.0,
    });
    expect(resLejos.reglaAplicada).toBe("CALCULO_POR_KM");
    expect(resLejos.costoTotalEnvio).toBe(9.0);
  });

  it("bloquea cobro automático fuera del radio máximo de Pichincha (ej. Guayaquil)", () => {
    const guayaquil = { lat: -2.1894, lng: -79.8891 };
    const res = cotizarEnvioDomicilio({
      config,
      destino: guayaquil,
    });
    expect(res.dentroCobertura).toBe(false);
    expect(res.reglaAplicada).toBe("FUERA_DE_COBERTURA");
  });

  it("respeta mostrarKilometrosCliente en etiquetaResumen sin exponer la fórmula en ella, conservando formulaDetalle para el pedido", () => {
    const fueraDePoligonos = { lat: -0.02, lng: -78.38 }; // Pichincha fuera de polígonos fijos
    const conKm = cotizarEnvioDomicilio({
      config: { ...config, mostrarKilometrosCliente: true },
      destino: fueraDePoligonos,
      distanciaVialKm: 17.84,
    });
    expect(conKm.etiquetaResumen).toBe("Envío a domicilio (17.8 km)");
    expect(conKm.etiquetaResumen).not.toContain("$0.75");
    expect(conKm.formulaDetalle).toContain("17.8 km × $0.75/km");

    const sinKm = cotizarEnvioDomicilio({
      config: { ...config, mostrarKilometrosCliente: false },
      destino: fueraDePoligonos,
      distanciaVialKm: 17.84,
    });
    expect(sinKm.etiquetaResumen).toBe("Envío a domicilio");
    expect(sinKm.etiquetaResumen).not.toContain("km");
    expect(sinKm.formulaDetalle).toContain("17.8 km × $0.75/km");
    expect(sinKm.costoTotalEnvio).toBe(10.5);
  });

  it("aplica redondeo comercial en tramos (<25 ctv baja a .00, 25-50 ctv a .50, >50 ctv sube al entero)", () => {
    expect(redondearTarifaComercialEnvio(0)).toBe(0);
    expect(redondearTarifaComercialEnvio(5.03)).toBe(5.0);
    expect(redondearTarifaComercialEnvio(5.24)).toBe(5.0);
    expect(redondearTarifaComercialEnvio(5.25)).toBe(5.5);
    expect(redondearTarifaComercialEnvio(5.38)).toBe(5.5);
    expect(redondearTarifaComercialEnvio(5.5)).toBe(5.5);
    expect(redondearTarifaComercialEnvio(5.51)).toBe(6.0);
    expect(redondearTarifaComercialEnvio(5.92)).toBe(6.0);

    const surQuito = { lat: -0.298, lng: -78.552 }; // Quitumbe (evaluación POR_KM)

    // 10.72 km * $0.75 - $3.00 = $5.04 -> menos de 25 ctv -> $5.00
    const casoMenos25 = cotizarEnvioDomicilio({
      config,
      destino: surQuito,
      distanciaVialKm: 10.72,
    });
    expect(casoMenos25.costoTotalEnvio).toBe(5.0);
    expect(casoMenos25.formulaDetalle).toContain("= $5.04 → aproximado $5.00");

    // 9.80 km * $0.75 - $3.00 = $4.35 -> entre 25 y 50 ctv -> $4.50
    const casoEntre25y50 = cotizarEnvioDomicilio({
      config,
      destino: surQuito,
      distanciaVialKm: 9.8,
    });
    expect(casoEntre25y50.costoTotalEnvio).toBe(4.5);
    expect(casoEntre25y50.formulaDetalle).toContain("= $4.35 → aproximado $4.50");

    // 11.89 km * $0.75 - $3.00 = $5.92 -> más de 50 ctv -> $6.00
    const casoMas50 = cotizarEnvioDomicilio({
      config,
      destino: surQuito,
      distanciaVialKm: 11.89,
    });
    expect(casoMas50.costoTotalEnvio).toBe(6.0);
    expect(casoMas50.formulaDetalle).toContain("= $5.92 → aproximado $6.00");
  });

  it("construye detalle de dirección inversa con calles, sector y parroquia sin duplicados ni ruido administrativo", () => {
    const detalleVillaflora = construirDetalleDireccionDesdeNominatim(
      {
        display_name:
          "Av. Rodrigo de Chávez, Villaflora, Chimbacalle, Administración Zonal Eloy Alfaro, Quito, Pichincha, 170111, Ecuador",
        address: {
          road: "Av. Rodrigo de Chávez",
          house_number: "OE2-44",
          neighbourhood: "Villaflora",
          suburb: "Chimbacalle",
          city_district: "Administración Zonal Eloy Alfaro",
          city: "Quito",
          state: "Pichincha",
          postcode: "170111",
        },
      },
      "Edificio Mirador Sur"
    );

    expect(detalleVillaflora).not.toBeNull();
    expect(detalleVillaflora?.callePrincipal).toBe("Edificio Mirador Sur (Av. Rodrigo de Chávez OE2-44)");
    expect(detalleVillaflora?.sectorBarrio).toBe("Villaflora");
    expect(detalleVillaflora?.parroquia).toBe("Chimbacalle");
    expect(detalleVillaflora?.ciudad).toBe("Quito");
    expect(detalleVillaflora?.resumenDireccion).toContain("Villaflora");
    expect(detalleVillaflora?.resumenDireccion).toContain("Parroquia Chimbacalle");
    expect(detalleVillaflora?.resumenDireccion).not.toContain("Administración Zonal");
  });

  it("permite áreas solapadas y aplica siempre la tarifa más baja sin importar el orden de prioridad", () => {
    const puntoPuembo = { lat: -0.2, lng: -78.36 }; // Cae en Tumbaco/Puembo ($6.00, prioridad 3)
    const configConSolapamiento = {
      ...config,
      zonas: [
        ...config.zonas,
        // Caso 1: área superpuesta más cara ($8.00) -> debe ganar la de $6.00
        {
          id: "zon-puembo-cara",
          codigo: "puembo_cara",
          nombre: "Puembo Extendido",
          provincia: "Pichincha",
          modoCobro: "TARIFA_FIJA" as const,
          tarifaFija: 8.0,
          prioridad: 1, // Incluso con prioridad 1, $6.00 es menor que $8.00
          activo: true,
          color: "#4F46E5",
          sectoresReferencia: ["Puembo"],
          poligono: [
            [-0.25, -78.4],
            [-0.25, -78.33],
            [-0.16, -78.33],
            [-0.16, -78.4],
          ] as [number, number][],
        },
      ],
    };

    const resEntre6y8 = cotizarEnvioDomicilio({
      config: configConSolapamiento,
      destino: puntoPuembo,
      distanciaVialKm: 24.5,
    });
    expect(resEntre6y8.costoTotalEnvio).toBe(6.0);
    expect(resEntre6y8.zonaDetectada?.codigo).toBe("tumbaco_puembo");
    expect(resEntre6y8.zonasCoincidentes?.length).toBe(2);
    expect(resEntre6y8.formulaDetalle).toContain("Áreas solapadas");

    // Caso 2: área promocional más económica ($4.00, prioridad 99) superpuesta sobre $6.00 y $8.00 -> gana $4.00
    const configConSubzonaBarata = {
      ...configConSolapamiento,
      zonas: [
        ...configConSolapamiento.zonas,
        {
          id: "zon-ruta-viva-promo",
          codigo: "ruta_viva_promo",
          nombre: "Ruta Viva Cercana",
          provincia: "Pichincha",
          modoCobro: "TARIFA_FIJA" as const,
          tarifaFija: 4.0,
          prioridad: 99,
          activo: true,
          color: "#10B981",
          sectoresReferencia: ["Ruta Viva"],
          poligono: [
            [-0.22, -78.38],
            [-0.22, -78.34],
            [-0.18, -78.34],
            [-0.18, -78.38],
          ] as [number, number][],
        },
      ],
    };

    const resConPromo4 = cotizarEnvioDomicilio({
      config: configConSubzonaBarata,
      destino: puntoPuembo,
      distanciaVialKm: 24.5,
    });
    expect(resConPromo4.costoTotalEnvio).toBe(4.0);
    expect(resConPromo4.zonaDetectada?.codigo).toBe("ruta_viva_promo");
    expect(resConPromo4.zonasCoincidentes?.length).toBe(3);
  });

  it("para clientes NO registrados no aplica zona gratuita y cobra tarifa mínima $1.00 + $0.50 por km (calculando ahorro por registrarse)", () => {
    const quicentro = { lat: -0.1763, lng: -78.4793 };

    // 1. Mismo punto en Centro-Norte (2.0 km): Registrado = $0.00 vs No Registrado = $1.00 + 2.0 * $0.50 = $2.00
    const cotRegistrado = cotizarEnvioDomicilio({
      config,
      destino: quicentro,
      distanciaVialKm: 2.0,
      clienteRegistrado: true,
    });
    expect(cotRegistrado.costoTotalEnvio).toBe(0);
    expect(cotRegistrado.reglaAplicada).toBe("ZONA_GRATIS");

    const cotNoRegistrado = cotizarEnvioDomicilio({
      config,
      destino: quicentro,
      distanciaVialKm: 2.0,
      clienteRegistrado: false,
    });
    expect(cotNoRegistrado.reglaAplicada).toBe("TARIFA_NO_REGISTRADO_KM");
    expect(cotNoRegistrado.clienteRegistrado).toBe(false);
    expect(cotNoRegistrado.costoTotalEnvio).toBe(2.0);
    expect(cotNoRegistrado.costoSiFueraRegistradoUsd).toBe(0);
    expect(cotNoRegistrado.ahorroPorRegistrarseUsd).toBe(2.0);
    expect(cotNoRegistrado.etiquetaResumen).not.toContain("Gratis");

    // 2. Distancia muy corta (0.2 km): $1.00 + $0.10 = $1.10 -> respeta tarifa mínima $1.00
    const cotMinima = cotizarEnvioDomicilio({
      config,
      destino: quicentro,
      distanciaVialKm: 0.2,
      clienteRegistrado: false,
    });
    expect(cotMinima.costoTotalEnvio).toBe(1.0);

    // 3. Retiro en tienda sigue siendo $0.00 incluso para visitantes no registrados
    const cotRetiroInvitado = cotizarEnvioDomicilio({
      config,
      destino: quicentro,
      retiroEnLocal: true,
      clienteRegistrado: false,
    });
    expect(cotRetiroInvitado.costoTotalEnvio).toBe(0);
    expect(cotRetiroInvitado.reglaAplicada).toBe("RETIRO_LOCAL");
  });
});

function cotizarEnvicilioHelper(
  config: ReturnType<typeof crearConfiguracionLogisticaPorDefecto>,
  destino: { lat: number; lng: number },
  distanciaVialKm: number
) {
  return cotizarEnvioDomicilio({ config, destino, distanciaVialKm });
}

describe("horarios de reparto por defecto y calendario de fechas especiales", () => {
  const config = crearConfiguracionLogisticaPorDefecto("tinkay");

  it("devuelve los 3 rangos por defecto en un día normal", () => {
    const r = resolverHorariosRepartoParaFecha(config, "2026-12-01", {
      fecha: "2026-11-30",
      hora: "10:00",
    });
    expect(r.esFechaEspecial).toBe(false);
    expect(r.cerradoTotal).toBe(false);
    expect(r.franjas.map((f) => f.etiqueta)).toEqual([
      "A) 09:00 - 13:00",
      "B) 13:00 - 17:00",
      "C) 17:00 - 20:00",
    ]);
    expect(r.permitirHoraExacta).toBe(true);
  });

  it("aplica calendario anual (02-14 San Valentín) con 2 bloques y sin hora exacta", () => {
    const r = resolverHorariosRepartoParaFecha(config, "2027-02-14", {
      fecha: "2027-02-10",
      hora: "10:00",
    });
    expect(r.esFechaEspecial).toBe(true);
    expect(r.nombreFechaEspecial).toContain("San Valentín");
    expect(r.permitirHoraExacta).toBe(false);
    expect(r.recargoHoraExactaUsd).toBe(0);
    expect(r.franjas).toHaveLength(2);
  });

  it("aplica fecha exacta (2027-05-09 Día de la Madre) con 2 bloques", () => {
    const r = resolverHorariosRepartoParaFecha(config, "2027-05-09", {
      fecha: "2027-05-01",
      hora: "10:00",
    });
    expect(r.esFechaEspecial).toBe(true);
    expect(r.nombreFechaEspecial).toContain("Día de la Madre");
    expect(r.franjas).toHaveLength(2);
    expect(r.permitirHoraExacta).toBe(false);
  });

  it("filtra franjas vencidas si la fecha consultada es HOY (Ecuador)", () => {
    const r = resolverHorariosRepartoParaFecha(config, "2026-12-01", {
      fecha: "2026-12-01",
      hora: "12:30",
    });
    // Con antelación de 60 min, A (fin 13:00) ya venció; quedan B y C
    expect(r.franjas.map((f) => f.codigo)).toEqual(["B", "C"]);
  });

  it("controla estrictamente fechas pasadas, hora de corte mismo día y días cerrados", () => {
    const ahora = { fecha: "2026-12-05", hora: "18:10" }; // Después del corte 17:00

    const pasada = validarFechaYHorarioEntrega(config, "2026-11-19", "A) 09:00 - 13:00", ahora);
    expect(pasada.valida).toBe(false);
    expect(pasada.fechaSugerida).toBe("2026-12-06");

    const hoyTarde = validarFechaYHorarioEntrega(config, "2026-12-05", "C) 17:00 - 20:00", ahora);
    expect(hoyTarde.valida).toBe(false);
    expect(hoyTarde.fechaSugerida).toBe("2026-12-06");

    const primera = obtenerPrimeraFechaEntregaDisponible(config, ahora);
    expect(primera.fecha).toBe("2026-12-06");
    expect(primera.franjaSugerida).toBe("A) 09:00 - 13:00");

    const futuraOk = validarFechaYHorarioEntrega(config, "2026-12-06", "B) 13:00 - 17:00", ahora);
    expect(futuraOk.valida).toBe(true);
    expect(futuraOk.franjaNormalizada).toBe("B) 13:00 - 17:00");

    const svExacta = validarFechaYHorarioEntrega(config, "2027-02-14", "hora_exacta", ahora);
    expect(svExacta.valida).toBe(false);
  });
});

describe("Zona Económica Sur / Valle (solo chat, $5 en Rango C, corte 11:59)", () => {
  const base = crearConfiguracionLogisticaPorDefecto("tinkay");
  const configConHub = {
    ...base,
    zonas: [...base.zonas, ZONA_ECONOMICA_SUR_VALLE_TINKAY],
  };
  const puntoCercaHub = { lat: -0.239, lng: -78.489 };

  it("no altera la tarifa estándar del e-commerce pero ofrece alternativa económica de $5 para HOY antes de las 11:59", () => {
    const res = cotizarEnvioDomicilio({
      config: configConHub,
      destino: puntoCercaHub,
      distanciaVialKm: 15.0,
      ahoraEcuador: { fecha: "2026-12-02", hora: "10:30" },
    });
    expect(res.costoTotalEnvio).toBeGreaterThan(5);
    expect(res.alternativaEconomicaChat?.zonaNombre).toBe("Zona Económica Sur / Valle");
    expect(res.alternativaEconomicaChat?.tarifaUsd).toBe(5);
    expect(res.alternativaEconomicaChat?.aplicaHoy).toBe(true);
    expect(res.alternativaEconomicaChat?.disponibilidadTexto).toContain("11:59");
    expect(res.alternativaEconomicaChat?.disponibilidadTexto).toContain("Rango C");
    expect(res.alternativaEconomicaChat?.disponibilidadTexto).toContain("lo antes posible");
  });

  it("pasado el mediodía (>= 12:00) ofrece la tarifa de $5 para el día siguiente en Rango C", () => {
    const res = cotizarEnvioDomicilio({
      config: configConHub,
      destino: puntoCercaHub,
      distanciaVialKm: 15.0,
      ahoraEcuador: { fecha: "2026-12-02", hora: "14:15" },
    });
    expect(res.costoTotalEnvio).toBeGreaterThan(5);
    expect(res.alternativaEconomicaChat?.tarifaUsd).toBe(5);
    expect(res.alternativaEconomicaChat?.aplicaHoy).toBe(false);
    expect(res.alternativaEconomicaChat?.disponibilidadTexto).toContain("mañana");
    expect(res.alternativaEconomicaChat?.disponibilidadTexto).toContain("Rango C");
  });
});

describe("Resolución de enlaces móviles Google Maps con Plus Code y protección contra IP de servidor (Vercel Virginia)", () => {
  const config = crearConfiguracionLogisticaPorDefecto("tinkay");

  it("decodifica Plus Code corto RGH5+5PW (Funeraria Memorial, Quito) con precisión sub-métrica offline", () => {
    const coord = decodificarPlusCode("RGH5+5PW", {
      lat: config.origenLat,
      lng: config.origenLng,
    });
    expect(coord).not.toBeNull();
    // Coordenadas reales de Google Maps para Funeraria Memorial: -0.1720129, -78.4906737
    expect(Math.abs(coord!.lat - -0.1720129)).toBeLessThan(0.0002);
    expect(Math.abs(coord!.lng - -78.4906737)).toBeLessThan(0.0002);

    // También soporta Plus Code completo global
    const coordFull = decodificarPlusCode("67F3RGH5+5PW");
    expect(coordFull).toEqual(coord);
  });

  it("extrae coordenadas exactas de Quito desde URL móvil /maps/place/RGH5%2B5PW+Funeraria+Memorial... sin @lat,lng ni !3d!4d", () => {
    const urlExpandida =
      "https://www.google.com/maps/place/RGH5%2B5PW+Funeraria+Memorial,+Avenida+America+y+Villalengua+Quito+Pichincha,+Av.+Am%C3%A9rica,+Quito/data=!4m2!3m1!1s0x91d59a919af420e3:0xdf53cf2c0fabecd6!18m1!1e1?utm_source=mstt_1&entry=gps";
    const coords = extraerCoordenadasDeTextoOUrl(urlExpandida);
    expect(coords).not.toBeNull();
    expect(Math.abs(coords!.lat - -0.1720129)).toBeLessThan(0.0002);
    expect(Math.abs(coords!.lng - -78.4906737)).toBeLessThan(0.0002);

    // El nombre del lugar debe quedar limpio sin el prefijo críptico RGH5+5PW
    expect(extraerNombreLugarDeUrlMapa(urlExpandida)).toBe(
      "Funeraria Memorial, Avenida America y Villalengua Quito Pichincha, Av. América, Quito"
    );

    // Y cotiza dentro de cobertura en Quito (nunca fuera de cobertura en Virginia, EE. UU.)
    const cot = cotizarEnvioDomicilio({
      config,
      destino: coords!,
      distanciaVialKm: 3.4,
    });
    expect(cot.dentroCobertura).toBe(true);
    expect(cot.distanciaLinealKm).toBeLessThan(4);
  });

  it("no fuerza un Plus Code corto de otra ciudad (ej. Guayaquil) hacia Quito", () => {
    const urlGuayaquil =
      "https://www.google.com/maps/place/R38H%2B2M+Malecon+2000,+Guayaquil/data=!4m2!3m1!1s0x0:0x0";
    expect(extraerCoordenadasDeTextoOUrl(urlGuayaquil)).toBeNull();
  });

  it("nunca toma las coordenadas IP del servidor Vercel (Virginia, EE. UU.) del shell genérico de Google Maps", async () => {
    const htmlShellVirginia = `<!doctype html><html><head>
      <meta content="Google Maps" property="og:title">
      <meta content="Find local businesses, view maps and get driving directions in Google Maps." property="og:description">
      <meta content="https://maps.google.com/maps/api/staticmap?center=39.0438%2C-77.4874&amp;zoom=15&amp;size=900x900" property="og:image">
    </head><body></body></html>`;

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const u = String(input);
      if (u.includes("aU1ihN8GrRSbDD9YA")) {
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          url: "https://www.google.com/maps/place/RGH5%2B5PW+Funeraria+Memorial,+Avenida+America+y+Villalengua+Quito+Pichincha,+Av.+Am%C3%A9rica,+Quito/data=!4m2!3m1!1s0x91d59a919af420e3:0xdf53cf2c0fabecd6!18m1!1e1",
          text: async () => htmlShellVirginia,
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers(),
        url: "https://www.google.com/maps/place/Funeraria+Memorial,+Av.+Am%C3%A9rica,+Quito/data=!4m2!3m1!1s0x91d59a919af420e3:0xdf53cf2c0fabecd6",
        text: async () => htmlShellVirginia,
      } as unknown as Response;
    });

    // Caso 1: link corto con Plus Code en Location -> resuelve Quito sin caer en Virginia
    const resConPlus = await resolverEnlaceMapaACoordenadas(
      "https://maps.app.goo.gl/aU1ihN8GrRSbDD9YA"
    );
    expect(resConPlus.coordenadas).not.toBeNull();
    expect(resConPlus.coordenadas!.lat).toBeCloseTo(-0.172, 3);
    expect(resConPlus.coordenadas!.lng).toBeCloseTo(-78.4907, 3);
    expect(resConPlus.nombreLugar).toContain("Funeraria Memorial");

    // Caso 2: link corto SIN Plus Code y SIN @lat,lng -> descarta el staticmap de Virginia y devuelve nombreLugar para geocodificación en Pichincha
    const resSinPlus = await resolverEnlaceMapaACoordenadas(
      "https://maps.app.goo.gl/sinPlusCodeTest"
    );
    expect(resSinPlus.coordenadas).toBeNull();
    expect(resSinPlus.nombreLugar).toBe("Funeraria Memorial, Av. América, Quito");

    fetchSpy.mockRestore();
  });

  it("extrae coordenadas en rutas /maps/search/lat,+-lng con '+' codificado tras la coma", async () => {
    const urlSearchConMas =
      "https://www.google.com/maps/search/-0.216873,+-78.504598/data=!18m1!1e1?entry=tts&g_ep=EgoyMDI2MTIxNi4wIPu8ASoASAFQAw%3D%3D&skid=7253bddf-e072-4145-96a5-84638bd8f48a";

    const directo = extraerCoordenadasDeTextoOUrl(urlSearchConMas);
    expect(directo).not.toBeNull();
    expect(directo!.lat).toBeCloseTo(-0.216873, 6);
    expect(directo!.lng).toBeCloseTo(-78.504598, 6);

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      url: urlSearchConMas,
      text: async () => "",
    } as unknown as Response);

    const resuelto = await resolverEnlaceMapaACoordenadas(
      "https://maps.app.goo.gl/EMugeVQHxeCsBL5H8"
    );
    expect(resuelto.coordenadas).not.toBeNull();
    expect(resuelto.coordenadas!.lat).toBeCloseTo(-0.216873, 6);
    expect(resuelto.coordenadas!.lng).toBeCloseTo(-78.504598, 6);

    fetchSpy.mockRestore();
  });
});

describe("Inventario de funerarias frecuentes en Quito y reconocimiento por nombre/alias", () => {
  it("incluye las 15 funerarias frecuentes de Quito con coordenadas válidas y enlaces Maps", () => {
    expect(UBICACIONES_FRECUENTES_FUNERARIAS_QUITO).toHaveLength(15);
    for (const u of UBICACIONES_FRECUENTES_FUNERARIAS_QUITO) {
      expect(u.activo).toBe(true);
      expect(u.latitud).toBeLessThan(0);
      expect(u.longitud).toBeLessThan(-78);
      expect(u.urlMaps).toMatch(/^https:\/\/maps\.app\.goo\.gl\//);
      expect(u.aliases.length).toBeGreaterThan(0);
    }
  });

  it("reconoce 'SFN 18 de septiembre' y variantes coloquiales con preposiciones", () => {
    const r1 = buscarUbicacionFrecuenteEnTexto("es en la SFN 18 de septiembre por favor");
    expect(r1.coincidencia?.id).toBe("fun-sfn-18-septiembre");
    expect(r1.coincidencia?.urlMaps).toBe("https://maps.app.goo.gl/d6bhZ4bcLHkNup8g7");

    const r2 = buscarUbicacionFrecuenteEnTexto("entregar en la SFN de la 18 de septiembre");
    expect(r2.coincidencia?.id).toBe("fun-sfn-18-septiembre");

    const r3 = buscarUbicacionFrecuenteEnTexto("SFN Eloy Alfaro");
    expect(r3.coincidencia?.id).toBe("fun-sfn-eloy-alfaro");

    const r4 = buscarUbicacionFrecuenteEnTexto("SFN salas de velación");
    expect(r4.coincidencia?.id).toBe("fun-sfn-salas-velacion");
  });

  it("distingue correctamente sedes Norte vs Sur (Monteolivo, Casa Girón, Memorial)", () => {
    expect(buscarUbicacionFrecuenteEnTexto("Pueden entregar en Monteolivo de la Simón Bolívar?").coincidencia?.id).toBe(
      "fun-monteolivo-norte"
    );
    expect(buscarUbicacionFrecuenteEnTexto("Es en Monteolivo Sur").coincidencia?.id).toBe(
      "fun-monteolivo-sur"
    );
    expect(buscarUbicacionFrecuenteEnTexto("Casa Girón del sur").coincidencia?.id).toBe(
      "fun-casa-giron-sur"
    );
    expect(buscarUbicacionFrecuenteEnTexto("Casa Girón 12 de Octubre").coincidencia?.id).toBe(
      "fun-casa-giron-12-octubre"
    );
    expect(buscarUbicacionFrecuenteEnTexto("Funeraria Casa Girón Monteolivo").coincidencia?.id).toBe(
      "fun-casa-giron-monteolivo"
    );
    expect(buscarUbicacionFrecuenteEnTexto("en la Memorial Río Coca").coincidencia?.id).toBe(
      "fun-memorial-rio-coca"
    );
    expect(buscarUbicacionFrecuenteEnTexto("Funeraria Memorial Av América").coincidencia?.id).toBe(
      "fun-memorial-america"
    );
    expect(buscarUbicacionFrecuenteEnTexto("en Vidanova").coincidencia?.id).toBe("fun-vidanova");
    expect(buscarUbicacionFrecuenteEnTexto("Exequiales IESS").coincidencia?.id).toBe(
      "fun-exequiales-iess"
    );
    expect(buscarUbicacionFrecuenteEnTexto("Funeraria Terán").coincidencia?.id).toBe("fun-teran");
    expect(buscarUbicacionFrecuenteEnTexto("Funeraria Los Lirios").coincidencia?.id).toBe(
      "fun-los-lirios"
    );
    expect(buscarUbicacionFrecuenteEnTexto("Funeraria de la Paz").coincidencia?.id).toBe(
      "fun-de-la-paz"
    );
  });

  it("pide desambiguación por sede cuando el cliente solo dice 'en la SFN' o 'Funeraria Memorial' sin calle", () => {
    const ambSfn = buscarUbicacionFrecuenteEnTexto("la entrega es en la SFN");
    expect(ambSfn.coincidencia).toBeNull();
    expect(ambSfn.marcaAmbigua).toBe("Sociedad Funeraria Nacional");
    expect(ambSfn.ambiguas.map((u) => u.id)).toEqual([
      "fun-sfn-18-septiembre",
      "fun-sfn-eloy-alfaro",
    ]);

    const ambMem = buscarUbicacionFrecuenteEnTexto("envío para Funeraria Memorial");
    expect(ambMem.coincidencia).toBeNull();
    expect(ambMem.marcaAmbigua).toBe("Memorial");
    expect(ambMem.ambiguas.map((u) => u.id)).toEqual([
      "fun-memorial-america",
      "fun-memorial-rio-coca",
    ]);
  });

  it("no genera falsos positivos en frases genéricas de condolencias sin nombre de funeraria", () => {
    expect(
      buscarUbicacionFrecuenteEnTexto("hola... necesito algo para un funeral")
    ).toEqual({
      coincidencia: null,
      aliasCoincidente: null,
      ambiguas: [],
      marcaAmbigua: null,
    });
    expect(
      buscarUbicacionFrecuenteEnTexto("tienen coronas para entregar en una funeraria en Quito?")
    ).toEqual({
      coincidencia: null,
      aliasCoincidente: null,
      ambiguas: [],
      marcaAmbigua: null,
    });
  });

  it("preserva tarifas fijas editables por funeraria (0=Gratis, $X fijo o null=Auto GPS)", () => {
    const norm = normalizarUbicacionesFrecuentes(
      [
        {
          id: "fun-monteolivo-norte",
          nombre: "Camposanto Monteolivo",
          tipo: "CEMENTERIO",
          aliases: ["Monteolivo"],
          direccion: "Av. Simón Bolívar",
          sector: "Iñaquito",
          urlMaps: "https://maps.app.goo.gl/LoTFSCP7ecWjNJsS6",
          latitud: -0.1647471,
          longitud: -78.4528934,
          tarifaEnvioUsd: 1,
          activo: true,
        },
        {
          id: "fun-memorial-rio-coca",
          nombre: "Memorial Río Coca",
          tipo: "FUNERARIA",
          aliases: ["Memorial Río Coca"],
          direccion: "Av. Río Coca",
          sector: "Jipijapa",
          urlMaps: "https://maps.app.goo.gl/SYuY8J1uUkEjHeiv9",
          latitud: -0.1640958,
          longitud: -78.4692765,
          tarifaEnvioUsd: 0,
          activo: true,
        },
        {
          id: "fun-sfn-18-septiembre",
          nombre: "SFN 18 de Septiembre",
          tipo: "FUNERARIA",
          aliases: ["SFN 18 de septiembre"],
          direccion: "Av. 18 de Septiembre",
          sector: "San Juan",
          urlMaps: "https://maps.app.goo.gl/d6bhZ4bcLHkNup8g7",
          latitud: -0.2049194,
          longitud: -78.5021051,
          tarifaEnvioUsd: null,
          activo: true,
        },
      ],
      "tinkay"
    );
    expect(norm[0]?.tarifaEnvioUsd).toBe(1);
    expect(norm[1]?.tarifaEnvioUsd).toBe(0);
    expect(norm[2]?.tarifaEnvioUsd).toBeNull();
  });

  it("clasifica correctamente las ubicaciones de Quito en sus sectores de reparto por GPS", () => {
    const sectores = normalizarSectoresReparto(undefined);
    expect(sectores.length).toBe(SECTORES_REPARTO_QUITO_POR_DEFECTO.length);

    expect(clasificarSectorReparto(sectores, { lat: -0.1763, lng: -78.4793 })?.nombre).toBe("Norte");
    expect(clasificarSectorReparto(sectores, { lat: -0.2201, lng: -78.5123 })?.nombre).toBe("Centro");
    expect(clasificarSectorReparto(sectores, { lat: -0.265, lng: -78.52 })?.nombre).toBe("Sur");
    expect(clasificarSectorReparto(sectores, { lat: -0.285, lng: -78.565 })?.nombre).toBe("Chillogallo");
    expect(clasificarSectorReparto(sectores, { lat: -0.095, lng: -78.423 })?.nombre).toBe("Calderón");
    expect(clasificarSectorReparto(sectores, { lat: -0.31, lng: -78.45 })?.nombre).toBe(
      "Valle de los Chillos"
    );
    expect(clasificarSectorReparto(sectores, { lat: -0.205, lng: -78.435 })?.nombre).toBe("Cumbayá");
    expect(clasificarSectorReparto(sectores, { lat: -0.21, lng: -78.4 })?.nombre).toBe("Tumbaco");
    expect(clasificarSectorReparto(sectores, { lat: -0.18, lng: -78.34 })?.nombre).toBe("Puembo");
    expect(clasificarSectorReparto(sectores, { lat: -0.155, lng: -78.438 })?.nombre).toBe(
      "Nayón / Zámbiza"
    );
    expect(clasificarSectorReparto(sectores, { lat: -0.02, lng: -78.455 })?.nombre).toBe(
      "Pomasqui / Mitad del Mundo"
    );
  });

  it("clasifica por nombre de parroquia o barrio cuando no hay coordenadas GPS", () => {
    const sectores = normalizarSectoresReparto(undefined);
    expect(clasificarSectorReparto(sectores, null, "Entrega en Carapungo etapa 2")?.nombre).toBe(
      "Calderón"
    );
    expect(clasificarSectorReparto(sectores, null, "Conocoto, frente al parque")?.nombre).toBe(
      "Valle de los Chillos"
    );
    expect(clasificarSectorReparto(sectores, null, "Sector Sur, cerca de Solanda")?.nombre).toBe(
      "Sur"
    );
    expect(clasificarSectorReparto(sectores, null, "Entrega en el sur")?.nombre).toBe("Sur");
    expect(clasificarSectorReparto(sectores, null, "La Ecuatoriana")?.nombre).toBe("Chillogallo");
    expect(clasificarSectorReparto(sectores, null, "Cerca del Aeropuerto Tababela")?.nombre).toBe(
      "Puembo"
    );
    expect(clasificarSectorReparto(sectores, null, "Sin dirección válida")).toBeNull();
  });

  it("adjunta sectorReparto en cotizarEnvioDomicilio sin alterar tarifas y respeta retiroEnLocal", () => {
    const configTinkay = crearConfiguracionLogisticaPorDefecto("tinkay");
    const cumbaya = { lat: -0.205, lng: -78.435 };
    const cotDom = cotizarEnvioDomicilio({
      config: configTinkay,
      destino: cumbaya,
      distanciaVialKm: 9.8,
    });
    expect(cotDom.costoTotalEnvio).toBe(3.5);
    expect(cotDom.sectorReparto?.nombre).toBe("Cumbayá");

    const cotRetiro = cotizarEnvioDomicilio({
      config: configTinkay,
      destino: cumbaya,
      retiroEnLocal: true,
    });
    expect(cotRetiro.costoTotalEnvio).toBe(0);
    expect(cotRetiro.sectorReparto).toBeNull();

    expect(extraerCoordenadasDeTexto("https://www.google.com/maps?q=-0.205,-78.435")).toEqual({
      lat: -0.205,
      lng: -78.435,
    });
  });

  it("garantiza que los 11 sectores base de Quito no se solapen en ningún punto interior", () => {
    const sectores = normalizarSectoresReparto(undefined);
    const solapes: string[] = [];

    // Muestreo fino en todo el Distrito Metropolitano de Quito (evitando exactamente líneas de frontera)
    for (let lat = -0.415; lat <= 0.04; lat += 0.0023) {
      for (let lng = -78.615; lng <= -78.29; lng += 0.0023) {
        const coincidentes = sectores.filter((s) => puntoEnPoligono({ lat, lng }, s.poligono));
        if (coincidentes.length > 1) {
          solapes.push(
            `(${lat.toFixed(4)}, ${lng.toFixed(4)}): ${coincidentes.map((c) => c.nombre).join(" & ")}`
          );
        }
      }
    }

    expect(solapes).toEqual([]);
  });
});

describe("extraerConsultaLugarDeUrlMapa (enlaces «Compartir lugar» sin coordenadas)", () => {
  it("lee el nombre/dirección (q) y el identificador del lugar (ftid)", () => {
    const r = extraerConsultaLugarDeUrlMapa(
      "https://maps.google.com/?q=Toyota+Casabaca+-+Sur,+y,+El+Tablon,+170139+Quito&ftid=0x91d598f3b6467c43:0x98192c9b1c8235fe&entry=gps&g_st=ic"
    );
    expect(r).toEqual({
      consulta: "Toyota Casabaca - Sur, y, El Tablon, 170139 Quito",
      ftid: "0x91d598f3b6467c43:0x98192c9b1c8235fe",
    });
  });

  it("también dentro de la pantalla de consentimiento (continue=…)", () => {
    const destino = encodeURIComponent("https://www.google.com/maps?q=Hospital+de+los+Valles&ftid=0xabc:0xdef");
    const r = extraerConsultaLugarDeUrlMapa(`https://consent.google.com/m?continue=${destino}&gl=EC`);
    expect(r?.consulta).toBe("Hospital de los Valles");
    expect(r?.ftid).toBe("0xabc:0xdef");
  });

  it("ignora q con coordenadas", () => {
    expect(extraerConsultaLugarDeUrlMapa("https://www.google.com/maps?q=-0.27,-78.52")).toBeNull();
  });
});
