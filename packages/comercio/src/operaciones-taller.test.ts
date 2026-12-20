import { validarTextoConfirmacionEliminacion } from "@eco/primitivas";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  CLASIFICACIONES_OPERATIVAS_PEDIDO,
  CLAVE_PRESET_ENTREGA_OTROS,
  DATOS_PROVEEDOR_TINKAY_DEFECTO,
  OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES,
  OPCIONES_SALA_EXEQUIALES,
  PRESETS_ENTREGA_INMEDIATA,
  RANGOS_HORARIO_ENTREGA_TIENDA,
  SOLICITANTES_EXEQUIALES_FRECUENTES,
  agruparEntregasPorDiaMesEcuador,
  agruparPendientesExequialesPorSala,
  COORDINADORES_IESS_DEFECTO,
  UBICACION_FIJA_EXEQUIALES,
  calcularPrecioRebajadoEntregaInmediata,
  combinarUsosConInferidos,
  consolidarFotosInventario,
  construirIsoFechaEcuador,
  construirValoresHorarioGuardar,
  entregaTieneDatosPendientes,
  entregaTieneFotografia,
  esEntregaConfirmadaOrden,
  esEstadoPedidoConfirmado,
  esEstadoVisibleEnTaller,
  esFechaDentroDeMesActualEcuador,
  esNombreFallecidoPendiente,
  esPedidoDeElaboracionEnFecha,
  esPedidoHistoricoOcultoPorDefecto,
  esResponsableEntregaPendiente,
  esSalaOficinaSinRestriccion,
  esServicioSetCondolencias,
  evaluarAlertasInformesExequiales,
  evaluarControlDiarioSetCondolencias,
  ordenarEntregasPorFechaHoraAsc,
  extraerConteoJsonDesdeRespuestaAria,
  extraerYoutubeVideoOPlaylist,
  filtrarEntregasExequialesPorRangoEcuador,
  formatearFechaCorteInventario,
  formatearFechaEntregaHumana,
  formatearHorarioEntregaOrden,
  formatearResumenInventarioTexto,
  generarCuadriculaMesCalendario,
  inferirClasificacionPedido,
  inferirSugerenciasIaDesdeCatalogo,
  inferirUsosEntregaInmediata,
  normalizarCaracteristicasEntregaInmediata,
  normalizarEstadosPedidosConfig,
  normalizarFranjaHorariaTienda,
  normalizarImagenesEvidenciaEntrega,
  obtenerFechaHoraLocalEcuadorInput,
  obtenerFechaYmdEcuador,
  obtenerMesesConEntregasEcuador,
  obtenerRangoMesActualEcuador,
  obtenerRangoSemanaLunesADomingo,
  obtenerResumenCalendarioMesEcuador,
  ordenarPedidosPorPrioridadTaller,
  parsearColoresPedido,
  resolverEstadoInicialHorario,
  resolverEstadoOperativoEntregaExequial,
  resolverPresetEntregaInmediataPorNombre,
  resolverSalaExequialEfectiva,
  validarRequisitosConfirmacionExequial,
} from "./operaciones-taller";
import {
  CATALOGO_SEMILLA_VARIEDADES_ROSAS,
  obtenerVariedadDefectoPorColor,
} from "./catalogo-variedades-rosas";
import { generarPdfInformeQuincenalIess } from "./pdf-informe-iess";

describe("operaciones-taller y pdf-informe-iess", () => {
  it("consolida múltiples fotos de bonches por color y formatea el resumen", () => {
    const res = consolidarFotosInventario([
      { id: "f1", imagenUrl: "https://x/1.jpg", conteoColores: { rojo: 6, blanco: 3, rosado: 2 } },
      { id: "f2", imagenUrl: "https://x/2.jpg", conteoColores: { rojos: 4, blancos: 2 } },
    ]);

    expect(res.totalPaquetes).toBe(17);
    expect(res.resumenColores).toEqual({ rojo: 10, blanco: 5, rosado: 2 });
    expect(formatearResumenInventarioTexto(res.resumenColores)).toBe(
      "10 rojo, 5 blanco & crema, 2 rosa"
    );
  });

  it("resuelve variedades por defecto Floraroma y extrae orquídeas Cymbidium con número de flores", () => {
    expect(obtenerVariedadDefectoPorColor(CATALOGO_SEMILLA_VARIEDADES_ROSAS, "rojo")?.nombre).toBe(
      "Explorer"
    );
    expect(obtenerVariedadDefectoPorColor(CATALOGO_SEMILLA_VARIEDADES_ROSAS, "rosado")?.nombre).toBe(
      "Frutteto"
    );
    expect(obtenerVariedadDefectoPorColor(CATALOGO_SEMILLA_VARIEDADES_ROSAS, "lavanda")?.nombre).toBe(
      "Cool Water"
    );

    const extraidoOrq = extraerConteoJsonDesdeRespuestaAria(
      '{"girasoles": 14, "orquideas": [{"color": "amarillo", "variedad": "Orquídea Amarilla", "varas": 1, "numero_orquideas": 9}], "nota": "14 girasoles y 1 vara orquídea amarilla con 9 flores"}'
    );
    expect(extraidoOrq.variedadesDetectadas).toHaveLength(2);
    expect(extraidoOrq.variedadesDetectadas?.[0]).toMatchObject({
      tipoFlor: "girasol",
      colorClave: "girasol",
      cantidad: 14,
    });
    expect(extraidoOrq.variedadesDetectadas?.[1]).toMatchObject({
      tipoFlor: "orquidea",
      colorClave: "amarilla",
      cantidad: 1,
      numeroFlores: 9,
    });
  });

  it("extrae conteo desde JSON de ARIA o texto natural en español", () => {
    const desdeJson = extraerConteoJsonDesdeRespuestaAria(
      '```json\n{"colores": {"rojo": 10, "blanco": 5, "rosado": 2}, "nota": "Lote completo"}\n```'
    );
    expect(desdeJson.conteoColores).toEqual({ rojo: 10, blanco: 5, rosado: 2 });
    expect(desdeJson.notaIa).toBe("Lote completo");

    const desdeTexto = extraerConteoJsonDesdeRespuestaAria(
      "Veo 8 rojos, 4 blancos y 3 rozados en la mesa."
    );
    expect(desdeTexto.conteoColores).toEqual({ rojo: 8, blanco: 4, rosado: 3 });
  });

  it("formatea la fecha del último inventario al estilo 'Lunes 16Nov 8:00AM'", () => {
    // 2026-11-16 13:00:00Z = Lunes 16 Nov 8:00 AM en America/Guayaquil (UTC-5)
    const texto = formatearFechaCorteInventario("2026-11-16T13:00:00.000Z");
    expect(texto).toContain("Lunes");
    expect(texto).toContain("16Nov");
    expect(texto).toContain("8:00AM");
  });

  it("expone exactamente las 5 salas exequiales y las opciones base de descripción de servicio", () => {
    expect(OPCIONES_SALA_EXEQUIALES).toEqual([
      "Sala 1",
      "Sala 2",
      "Sala 3",
      "Sala 4",
      "Capilla / Oficina",
    ]);
    expect(OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES).toEqual([
      "Set condolencias (3 arreglos)",
      "Cubre cofre (1 arreglo)",
    ]);
    expect(SOLICITANTES_EXEQUIALES_FRECUENTES).toEqual(["Cristian Montaluisa", "Cristina"]);
  });

  it("normaliza los 3 rangos horarios oficiales A/B/C y calcula calendario Hoy/Semana/Mes", () => {
    expect(RANGOS_HORARIO_ENTREGA_TIENDA.map((r) => r.valor)).toEqual([
      "A) 09:00 - 13:00",
      "B) 13:00 - 17:00",
      "C) 17:00 - 20:00",
    ]);
    expect(normalizarFranjaHorariaTienda("manana")).toBe("A) 09:00 - 13:00");
    expect(normalizarFranjaHorariaTienda("tarde")).toBe("B) 13:00 - 17:00");
    expect(normalizarFranjaHorariaTienda("C) 17:00 - 20:00")).toBe("C) 17:00 - 20:00");

    const sem = obtenerRangoSemanaLunesADomingo("2026-11-18");
    expect(sem.dias).toHaveLength(7);
    expect(sem.inicioLunes).toBe("2026-11-16");
    expect(sem.finDomingo).toBe("2026-11-22");

    const mes = generarCuadriculaMesCalendario(2026, 11);
    expect(mes).toHaveLength(42);

    // Pedido enviado a elaboración hoy (16 Nov) pero cuya entrega es el miércoles 18 Nov
    expect(
      esPedidoDeElaboracionEnFecha(
        {
          fechaEntrega: "2026-11-18",
          fechaElaboracion: "2026-11-16",
          estadoTaller: "ENVIADO_TALLER",
        },
        "2026-11-16",
        "2026-11-16"
      )
    ).toBe(true);

    expect(formatearFechaEntregaHumana("2026-11-17", "2026-11-16").horizonte).toBe("MANANA");
  });

  it("genera el PDF oficial INFORME DE SERVICIO PROVEEDORES con portada, sala y fichas", async () => {
    const bytes = await generarPdfInformeQuincenalIess({
      numeroInforme: "INF-IESS-2026-001",
      fechaInforme: "2026-11-15",
      fechaInicio: "2026-11-01",
      fechaFin: "2026-11-15",
      datosProveedor: DATOS_PROVEEDOR_TINKAY_DEFECTO,
      incluirPortadaResumen: true,
      entregas: [
        {
          id: "ent-1",
          uuidCliente: "00000000-0000-4000-8000-000000000001",
          codigoOt: "OT-0001",
          tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
          entregadorNombre: "Carlos Repartidor",
          salaServicio: "Sala 2",
          fallecidoDestinatario: "Por confirmar (Sala 2)",
          fechaServicio: "2026-11-10T14:30:00.000Z",
          capturadoEn: "2026-11-10T14:30:00.000Z",
          descripcionServicio: "Set condolencias (3 arreglos)",
          ubicacionNombre: "",
          coordinadorNombre: "Cristian Montaluiza",
          recursosUtilizados: "Flores, follaje, bases y oasis",
          latitud: -0.176234,
          longitud: -78.479812,
          precisionMetros: 12,
          estado: "ENTREGADA_PENDIENTE_INFORME",
        },
      ],
    });

    expect(bytes.byteLength).toBeGreaterThan(1500);
  });

  it("distingue las 4 clasificaciones del negocio (Condolencias, Eventos, Exequiales, Pedido) y gestiona rangos u hora exacta", () => {
    expect(CLASIFICACIONES_OPERATIVAS_PEDIDO.map((c) => c.clave)).toEqual([
      "CONDOLENCIAS",
      "EVENTOS",
      "EXEQUIALES",
      "FLORISTERIA_OCASIONES",
    ]);
    expect(
      CLASIFICACIONES_OPERATIVAS_PEDIDO.find((c) => c.clave === "FLORISTERIA_OCASIONES")?.etiqueta
    ).toBe("Pedido");

    expect(
      inferirClasificacionPedido({
        origenTipo: "EXEQUIALES_LLAMADA",
        salaServicio: "Sala 1",
        productoResumen: "Set condolencias (3 arreglos)",
      })
    ).toBe("EXEQUIALES");

    expect(
      inferirClasificacionPedido({
        origenTipo: "VENTA_TIENDA",
        productoResumen: "Corona fúnebre blanca XL",
        ubicacionEntrega: "Camposanto Monteolivo",
      })
    ).toBe("CONDOLENCIAS");

    expect(
      inferirClasificacionPedido({
        origenTipo: "PROFORMA_EVENTO",
        productoResumen: "Arco floral ceremonia",
      })
    ).toBe("EVENTOS");

    expect(
      inferirClasificacionPedido({
        productoResumen: "Juego de 3 pedestales dorados en renta",
      })
    ).toBe("EVENTOS");

    expect(
      inferirClasificacionPedido({
        retiroEnLocal: true,
        productoResumen: "Bouquet 24 rosas cumpleaños",
      })
    ).toBe("FLORISTERIA_OCASIONES");

    expect(
      inferirClasificacionPedido({
        productoResumen: "Box floral mediano aniversario",
        ubicacionEntrega: "Av. República del Salvador",
      })
    ).toBe("FLORISTERIA_OCASIONES");

    // Horario por rango vs hora exacta
    expect(
      resolverEstadoInicialHorario({
        franjaHoraria: "B) 13:00 - 17:00",
        horaEspecifica: null,
      })
    ).toEqual({ modo: "B) 13:00 - 17:00", horaExacta: "" });

    expect(
      resolverEstadoInicialHorario({
        franjaHoraria: "B) 13:00 - 17:00",
        horaEspecifica: "15:30",
      })
    ).toEqual({ modo: "HORA_EXACTA", horaExacta: "15:30" });

    expect(construirValoresHorarioGuardar("HORA_EXACTA", "15:30")).toEqual({
      franjaHoraria: "B) 13:00 - 17:00",
      horaEspecifica: "15:30",
    });

    expect(construirValoresHorarioGuardar("C) 17:00 - 20:00", "15:30")).toEqual({
      franjaHoraria: "C) 17:00 - 20:00",
      horaEspecifica: null,
    });

    expect(
      formatearHorarioEntregaOrden({
        franjaHoraria: "A) 09:00 - 13:00",
        horaEspecifica: "10:45",
      })
    ).toBe("Hora exacta: 10:45");

    expect(esNombreFallecidoPendiente("Por coordinar")).toBe(true);
    expect(esNombreFallecidoPendiente("Por confirmar (Sala 2)")).toBe(true);
    expect(esNombreFallecidoPendiente("Myrian Graciela Rodríguez")).toBe(false);

    expect(
      esEntregaConfirmadaOrden({
        estadoTaller: "EN_PREPARACION",
        evidenciaFotoUrl: null,
      })
    ).toBe(false);

    expect(
      esEntregaConfirmadaOrden({
        estadoTaller: "ENTREGADO",
        evidenciaFotoUrl: "https://cdn/evidencia.jpg",
      })
    ).toBe(true);
  });

  it("parsea colores de pedidos, URLs de YouTube y respeta prioridad manual en TV Taller", () => {
    const chips = parsearColoresPedido("Rojo, Blanco y Dorado");
    expect(chips).toHaveLength(3);
    expect(chips[0]?.hex).toBe("#EF4444");
    expect(chips[1]?.hex).toBe("#F8FAFC");
    expect(chips[2]?.hex).toBe("#D97706");

    expect(
      extraerYoutubeVideoOPlaylist("https://www.youtube.com/watch?v=jfKfPfyJRdk&list=PL1234567890ab")
    ).toEqual({
      videoId: "jfKfPfyJRdk",
      playlistId: "PL1234567890ab",
    });
    expect(extraerYoutubeVideoOPlaylist("https://youtu.be/4oStw0r33so")).toEqual({
      videoId: "4oStw0r33so",
      playlistId: null,
    });

    const ordenados = ordenarPedidosPorPrioridadTaller([
      { id: "a", prioridadOrden: 3, clasificacionPedido: "FLORISTERIA_OCASIONES" },
      { id: "b", prioridadOrden: 1, clasificacionPedido: "FLORISTERIA_OCASIONES" },
      { id: "c", prioridadOrden: null, clasificacionPedido: "EXEQUIALES" },
      { id: "d", prioridadOrden: 2, clasificacionPedido: "FLORISTERIA_OCASIONES" },
    ]);
    expect(ordenados.map((o) => o.id)).toEqual(["b", "d", "a", "c"]);
  });

  it("expone presets rápidos de Entrega Inmediata y asigna automáticamente uso condolencias", () => {
    expect(CLAVE_PRESET_ENTREGA_OTROS).toBe("otros");
    expect(
      PRESETS_ENTREGA_INMEDIATA.map((p) => ({
        nombre: p.nombre,
        precio: p.precioSugerido,
      }))
    ).toEqual([
      { nombre: "Abanico Condolencias XL", precio: 45 },
      { nombre: "Pedestal Condolencias XL", precio: 50 },
      { nombre: "Bouquet Coreano M", precio: undefined },
    ]);

    expect(inferirUsosEntregaInmediata("Abanico Condolencias XL")).toEqual(["condolencias"]);
    expect(inferirUsosEntregaInmediata("Pedestal Condolencias XL")).toEqual(["condolencias"]);
    expect(inferirUsosEntregaInmediata("Corona de condolencias blanca")).toEqual(["condolencias"]);
    expect(inferirUsosEntregaInmediata("ARREGLO CONDOLENCIA")).toEqual(["condolencias"]);
    expect(inferirUsosEntregaInmediata("Bouquet Coreano M")).toEqual([]);
    expect(inferirUsosEntregaInmediata("")).toEqual([]);

    expect(combinarUsosConInferidos(["corporativo"], "Pedestal Condolencias XL")).toEqual([
      "corporativo",
      "condolencias",
    ]);
    expect(combinarUsosConInferidos(["condolencias"], "Abanico Condolencias XL")).toEqual([
      "condolencias",
    ]);

    expect(resolverPresetEntregaInmediataPorNombre("Abanico Condolencias XL")).toBe(
      "abanico_condolencias_xl"
    );
    expect(resolverPresetEntregaInmediataPorNombre("pedestal condolencias xl")).toBe(
      "pedestal_condolencias_xl"
    );
    expect(resolverPresetEntregaInmediataPorNombre("Bouquet Coreano M")).toBe(
      "bouquet_coreano_m"
    );
    expect(resolverPresetEntregaInmediataPorNombre("Caja 24 Rosas Rojas")).toBe("otros");
    expect(resolverPresetEntregaInmediataPorNombre("")).toBe("");
  });

  it("controla 1 Set condolencias diario por sala, permite múltiples en Oficina sin restricción y detecta datos pendientes", () => {
    expect(esSalaOficinaSinRestriccion("Capilla / Oficina")).toBe(true);
    expect(esSalaOficinaSinRestriccion("Oficina")).toBe(true);
    expect(esSalaOficinaSinRestriccion("Sala 1")).toBe(false);

    expect(esServicioSetCondolencias("Set condolencias (3 arreglos)")).toBe(true);
    expect(esServicioSetCondolencias("SetCondolencias")).toBe(true);
    expect(esServicioSetCondolencias("Cubre cofre (1 arreglo)")).toBe(false);

    const entregasBase = [
      {
        id: "ent-s1",
        codigoOt: "OT-0101",
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
        estado: "ENTREGADA_PENDIENTE_INFORME" as const,
        salaServicio: "Sala 1",
        descripcionServicio: "Set condolencias (3 arreglos)",
        fallecidoDestinatario: "Por confirmar (Sala 1)",
        fechaServicio: "2026-12-07T15:00:00.000Z", // 2026-12-07 10:00 Ecuador
        entregadorNombre: "Por asignar",
        fotoUrl: "https://cdn/foto1.jpg",
      },
      {
        id: "ent-s2-anulada",
        codigoOt: "OT-0102",
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
        estado: "ANULADA" as const,
        salaServicio: "Sala 2",
        descripcionServicio: "Set condolencias (3 arreglos)",
        fallecidoDestinatario: "Anulada",
        fechaServicio: "2026-12-07T15:00:00.000Z",
        entregadorNombre: "Pedro",
      },
      {
        id: "ent-s2-cofre",
        codigoOt: "OT-0103",
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
        estado: "ENTREGADA_PENDIENTE_INFORME" as const,
        salaServicio: "Sala 2",
        descripcionServicio: "Cubre cofre (1 arreglo)",
        fallecidoDestinatario: "María Pérez",
        fechaServicio: "2026-12-07T16:00:00.000Z",
        entregadorNombre: "Carlos",
      },
      {
        id: "ent-ofi",
        codigoOt: "OT-0104",
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
        estado: "ENTREGADA_PENDIENTE_INFORME" as const,
        salaServicio: "Capilla / Oficina",
        descripcionServicio: "Set condolencias (3 arreglos)",
        fallecidoDestinatario: "Por confirmar (Capilla / Oficina)",
        fechaServicio: "2026-12-07T17:00:00.000Z",
        entregadorNombre: "Por asignar",
      },
    ];

    // Mismo día y misma sala normal (Sala 1) -> requiere confirmación
    const resSala1 = evaluarControlDiarioSetCondolencias({
      entregasExistentes: entregasBase,
      salaServicio: "Sala 1",
      descripcionServicio: "Set condolencias (3 arreglos)",
      fechaServicioYmd: "2026-12-07",
    });
    expect(resSala1.aplicaControl).toBe(true);
    expect(resSala1.esOficina).toBe(false);
    expect(resSala1.requiereConfirmacion).toBe(true);
    expect(resSala1.existentesMismoDia).toHaveLength(1);
    expect(resSala1.mensajeAdvertencia).toContain("Sala 1");

    // Completando esa misma entrega programada -> no requiere confirmación
    const resMismoId = evaluarControlDiarioSetCondolencias({
      entregasExistentes: entregasBase,
      salaServicio: "Sala 1",
      descripcionServicio: "Set condolencias (3 arreglos)",
      fechaServicioYmd: "2026-12-07",
      entregaIdActual: "ent-s1",
    });
    expect(resMismoId.requiereConfirmacion).toBe(false);

    // Misma Sala 1 en fecha distinta -> sin alerta
    const resOtroDia = evaluarControlDiarioSetCondolencias({
      entregasExistentes: entregasBase,
      salaServicio: "Sala 1",
      descripcionServicio: "Set condolencias (3 arreglos)",
      fechaServicioYmd: "2026-12-06",
    });
    expect(resOtroDia.requiereConfirmacion).toBe(false);

    // Sala 2 solo tiene ANULADA y Cubre cofre -> permitido directo
    const resSala2 = evaluarControlDiarioSetCondolencias({
      entregasExistentes: entregasBase,
      salaServicio: "Sala 2",
      descripcionServicio: "Set condolencias (3 arreglos)",
      fechaServicioYmd: "2026-12-07",
    });
    expect(resSala2.requiereConfirmacion).toBe(false);

    // Oficina (Capilla / Oficina) ya tiene 1 Set condolencias -> permite otro sin restricción
    const resOficina = evaluarControlDiarioSetCondolencias({
      entregasExistentes: entregasBase,
      salaServicio: "Capilla / Oficina",
      descripcionServicio: "Set condolencias (3 arreglos)",
      fechaServicioYmd: "2026-12-07",
    });
    expect(resOficina.esOficina).toBe(true);
    expect(resOficina.requiereConfirmacion).toBe(false);
    expect(resOficina.existentesMismoDia).toHaveLength(1);

    // Datos pendientes de completar por administrador (responsable es opcional)
    expect(esResponsableEntregaPendiente("Por asignar")).toBe(true);
    expect(esResponsableEntregaPendiente("")).toBe(true);
    expect(esResponsableEntregaPendiente("Juan López")).toBe(false);
    expect(entregaTieneDatosPendientes(entregasBase[0]!)).toBe(true);
    expect(entregaTieneDatosPendientes(entregasBase[2]!)).toBe(false);
    expect(
      entregaTieneDatosPendientes({
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
        fallecidoDestinatario: "Luis Andrade",
        entregadorNombre: "Por asignar",
      })
    ).toBe(false);
    expect(
      entregaTieneDatosPendientes({
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
        fallecidoDestinatario: "Luis Andrade",
        entregadorNombre: "",
      })
    ).toBe(false);
  });

  it("calcula rango del mes actual en Ecuador y convierte timestamps sin desfase UTC", () => {
    // 2026-12-08 02:30Z = 2026-12-07 21:30 Ecuador (UTC-5)
    const refNoche = new Date("2026-12-08T02:30:00.000Z");
    expect(obtenerFechaYmdEcuador(refNoche)).toBe("2026-12-07");
    expect(obtenerRangoMesActualEcuador(refNoche)).toEqual({
      inicioMes: "2026-12-01",
      hoy: "2026-12-07",
    });
    expect(esFechaDentroDeMesActualEcuador("2026-12-01", refNoche)).toBe(true);
    expect(esFechaDentroDeMesActualEcuador("2026-12-07", refNoche)).toBe(true);
    expect(esFechaDentroDeMesActualEcuador("2026-11-30", refNoche)).toBe(false);
    expect(esFechaDentroDeMesActualEcuador("2026-12-08", refNoche)).toBe(false);

    const iso = construirIsoFechaEcuador("2026-12-05", "14:30");
    expect(iso).toBe("2026-12-05T19:30:00.000Z");
    expect(obtenerFechaHoraLocalEcuadorInput(iso)).toBe("2026-12-05T14:30");
  });

  it("agrupa órdenes pendientes sin sala en Capilla / Oficina, fuerza Entregado si hay foto y valida requisitos de Confirmado", () => {
    expect(resolverSalaExequialEfectiva(null)).toBe("Capilla / Oficina");
    expect(resolverSalaExequialEfectiva("")).toBe("Capilla / Oficina");
    expect(resolverSalaExequialEfectiva("Sala 3")).toBe("Sala 3");

    const baseReg = {
      uuidCliente: "00000000-0000-4000-8000-000000000010",
      tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
      fallecidoDestinatario: "Por confirmar",
      fechaServicio: "2026-12-07T15:00:00.000Z",
      capturadoEn: "2026-12-07T15:00:00.000Z",
      descripcionServicio: "Set condolencias (3 arreglos)",
      ubicacionNombre: "Exequiales",
      entregadorNombre: "Por asignar",
    };

    const pendientesAgrupadas = agruparPendientesExequialesPorSala([
      { ...baseReg, id: "p1", codigoOt: "OT-1", salaServicio: "Sala 1", estado: "PROGRAMADA", fotoUrl: null },
      { ...baseReg, id: "p2", codigoOt: "OT-2", salaServicio: null, estado: "PROGRAMADA", fotoUrl: null },
      { ...baseReg, id: "p3", codigoOt: "OT-3", salaServicio: "Capilla / Oficina", estado: "PROGRAMADA", fotoUrl: "" },
      // Ya tiene foto -> aunque estado diga PROGRAMADA, debe resolverse como ENTREGADO (no pendiente)
      { ...baseReg, id: "p4", codigoOt: "OT-4", salaServicio: "Sala 2", estado: "PROGRAMADA", fotoUrl: "https://cdn/gps.jpg" },
    ]);

    expect(pendientesAgrupadas.totalPendientes).toBe(3);
    expect(pendientesAgrupadas.porSala["Sala 1"]?.map((x) => x.codigoOt)).toEqual(["OT-1"]);
    expect(pendientesAgrupadas.porSala["Sala 2"]).toEqual([]);
    expect(pendientesAgrupadas.porSala["Capilla / Oficina"]?.map((x) => x.codigoOt)).toEqual([
      "OT-2",
      "OT-3",
    ]);

    // Transiciones de estado
    expect(
      resolverEstadoOperativoEntregaExequial({
        estado: "PROGRAMADA",
        fotoUrl: null,
        fotoOriginalUrl: null,
      })
    ).toBe("PENDIENTE");
    expect(
      resolverEstadoOperativoEntregaExequial({
        estado: "PROGRAMADA",
        fotoUrl: "https://cdn/gps.jpg",
      })
    ).toBe("ENTREGADO");
    expect(
      resolverEstadoOperativoEntregaExequial({
        estado: "ENTREGADA_PENDIENTE_INFORME",
        fotoUrl: "https://cdn/gps.jpg",
        confirmadoOperador: true,
      })
    ).toBe("CONFIRMADO");
    expect(
      resolverEstadoOperativoEntregaExequial({
        estado: "INCLUIDA_EN_INFORME",
        fotoUrl: "https://cdn/gps.jpg",
        confirmadoOperador: true,
      })
    ).toBe("EN_INFORME");

    // Normalización y deduplicación de doble foto (Original + GPS + adicional)
    const imgs = normalizarImagenesEvidenciaEntrega({
      fotoOriginalUrl: "https://cdn/orig.jpg",
      fotoUrl: "https://cdn/gps.jpg",
      imagenesEvidencia: [
        { id: "orig", url: "https://cdn/orig.jpg", tipo: "ORIGINAL" },
        { id: "extra", url: "https://cdn/extra.jpg", tipo: "ADICIONAL" },
      ],
    });
    expect(imgs.map((x) => x.tipo)).toEqual(["ORIGINAL", "GPS", "ADICIONAL"]);
    expect(entregaTieneFotografia({ fotoOriginalUrl: "https://cdn/orig.jpg" })).toBe(true);

    // Validación para pasar a Confirmado (responsable de entrega es opcional)
    expect(
      validarRequisitosConfirmacionExequial({
        salaServicio: "Sala 1",
        fallecidoDestinatario: "Por confirmar (Sala 1)",
        entregadorNombre: "Por asignar",
        fotoUrl: "https://cdn/gps.jpg",
      })
    ).toEqual({
      listaParaConfirmar: false,
      faltantes: ["Nombre del fallecido"],
    });

    expect(
      validarRequisitosConfirmacionExequial({
        salaServicio: "Sala 1",
        fallecidoDestinatario: "Luis Alberto Mena",
        entregadorNombre: "",
        fotoUrl: "https://cdn/gps.jpg",
      })
    ).toEqual({
      listaParaConfirmar: true,
      faltantes: [],
    });

    expect(
      validarRequisitosConfirmacionExequial({
        salaServicio: "Sala 1",
        fallecidoDestinatario: "Luis Alberto Mena",
        entregadorNombre: "Carlos Pérez",
        fotoUrl: "https://cdn/gps.jpg",
      })
    ).toEqual({
      listaParaConfirmar: true,
      faltantes: [],
    });

    // Ubicación fija, coordinadores defecto y calendario mensual
    expect(UBICACION_FIJA_EXEQUIALES).toContain("Avenida Río Coca");
    expect(COORDINADORES_IESS_DEFECTO.length).toBeGreaterThanOrEqual(2);
    const calMes = agruparEntregasPorDiaMesEcuador(
      [
        {
          ...baseReg,
          id: "c1",
          codigoOt: "OT-C1",
          estado: "ENTREGADA_PENDIENTE_INFORME",
          fechaServicio: "2026-12-07T14:00:00.000Z",
        },
        {
          ...baseReg,
          id: "c2",
          codigoOt: "OT-C2",
          estado: "ANULADA",
          fechaServicio: "2026-12-07T18:00:00.000Z",
        },
        {
          ...baseReg,
          id: "c3",
          codigoOt: "OT-C3",
          estado: "ENTREGADA_PENDIENTE_INFORME",
          fechaServicio: "2026-11-30T15:00:00.000Z",
        },
      ],
      2026,
      12
    );
    expect(Object.keys(calMes)).toEqual(["2026-12-07"]);
    expect(calMes["2026-12-07"]?.map((x) => x.id)).toEqual(["c1"]);
  });

  it("evalúa meses con órdenes, filtrado por rango y alertas de datos faltantes para informes", () => {
    const baseItem = {
      uuidCliente: "00000000-0000-4000-8000-000000000099",
      tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
      entregadorNombre: "",
      capturadoEn: "2026-09-03T15:00:00.000Z",
      descripcionServicio: "Set condolencias (3 arreglos)",
      ubicacionNombre: UBICACION_FIJA_EXEQUIALES,
      estado: "INCLUIDA_EN_INFORME" as const,
    };

    const lista = [
      {
        ...baseItem,
        id: "s1",
        codigoOt: "OT-SEP1-06",
        fallecidoDestinatario: "Por confirmar (Capilla / Oficina)",
        fechaServicio: "2026-09-03T15:00:00.000Z",
        salaServicio: "Capilla / Oficina",
        coordinadorNombre: "Sonia Posso",
        fotoUrl: null,
      },
      {
        ...baseItem,
        id: "s2",
        codigoOt: "OT-SEP2-01",
        fallecidoDestinatario: "Erazo Sánchez Cristofer Santiago",
        fechaServicio: "2026-09-16T14:00:00.000Z",
        salaServicio: "Capilla / Oficina",
        coordinadorNombre: "Sonia Posso",
        fotoUrl: "/evidencias-historico-sep-2026/sep2-01-img1.jpg",
      },
      {
        ...baseItem,
        id: "o1",
        codigoOt: "OT-OCT1-01",
        fallecidoDestinatario: "Galarraga Carlos",
        fechaServicio: "2026-10-03T14:00:00.000Z",
        salaServicio: "Sala 1",
        coordinadorNombre: "Cristian Montaluiza",
        fotoUrl: "/evidencias-historico-oct-2026/oct1-01-img1.jpg",
      },
      {
        ...baseItem,
        id: "an1",
        codigoOt: "OT-ANUL",
        fallecidoDestinatario: "Por confirmar",
        fechaServicio: "2026-11-01T14:00:00.000Z",
        salaServicio: "Sala 2",
        coordinadorNombre: "",
        fotoUrl: null,
        estado: "ANULADA" as const,
      },
    ];

    const meses = obtenerMesesConEntregasEcuador(lista);
    expect(meses).toEqual([
      {
        ym: "2026-09",
        etiqueta: "Sep 2026",
        total: 2,
        conFaltantes: 1,
        primerDiaConOrden: "2026-09-03",
      },
      {
        ym: "2026-10",
        etiqueta: "Oct 2026",
        total: 1,
        conFaltantes: 0,
        primerDiaConOrden: "2026-10-03",
      },
    ]);

    const rango = filtrarEntregasExequialesPorRangoEcuador(lista, "2026-09-01", "2026-09-30");
    expect(rango.map((x) => x.codigoOt)).toEqual(["OT-SEP1-06", "OT-SEP2-01"]);

    const evalAlertas = evaluarAlertasInformesExequiales(rango);
    expect(evalAlertas.totalConAlertas).toBe(1);
    expect(evalAlertas.alertas[0]).toEqual({
      id: "s1",
      codigoOt: "OT-SEP1-06",
      fechaYmd: "2026-09-03",
      sala: "Capilla / Oficina",
      fallecido: "Por confirmar (Capilla / Oficina)",
      faltantes: ["Sin nombre de fallecido", "Sin fotografía de evidencia"],
    });
  });

  it("valida texto escrito 'Eliminar' o ID exacto del registro para confirmaciones destructivas", () => {
    expect(validarTextoConfirmacionEliminacion("", "OT-0010")).toBe(false);
    expect(validarTextoConfirmacionEliminacion("otro", "OT-0010")).toBe(false);
    expect(validarTextoConfirmacionEliminacion("Eliminar")).toBe(true);
    expect(validarTextoConfirmacionEliminacion("  eliminar  ")).toBe(true);
    expect(validarTextoConfirmacionEliminacion("ELIMINAR", "OT-0010")).toBe(true);
    expect(validarTextoConfirmacionEliminacion("OT-0010", "OT-0010")).toBe(true);
    expect(validarTextoConfirmacionEliminacion("ot-0010", "OT-0010")).toBe(true);
  });

  it("resume actividad mensual del calendario y ubica meses adyacentes con órdenes cuando un mes está vacío", () => {
    const baseItem = {
      secuencial: 1,
      uuidCliente: "uuid-test",
      capturadoEn: "2026-09-01T14:00:00.000Z",
      tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
      clasificacionPedido: "EXEQUIALES" as const,
      entregadoPor: null,
      entregadorNombre: "",
      ubicacionNombre: UBICACION_FIJA_EXEQUIALES,
      descripcionServicio: "Set condolencias (3 arreglos)",
      recursosUtilizados: "Flores, follaje, bases y oasis",
      estado: "INCLUIDA_EN_INFORME" as const,
      confirmadoOperador: true,
    };

    const lista = [
      {
        ...baseItem,
        id: "s1",
        codigoOt: "OT-SEP1-01",
        fallecidoDestinatario: "Perez Juan",
        fechaServicio: "2026-09-10T14:00:00.000Z",
        salaServicio: "Sala 1",
        coordinadorNombre: "Cristian Montaluiza",
        fotoUrl: "/evidencias-historico-sep-2026/sep1-01-img1.jpg",
      },
      {
        ...baseItem,
        id: "o1",
        codigoOt: "OT-OCT1-01",
        fallecidoDestinatario: "Galarraga Carlos",
        fechaServicio: "2026-10-03T14:00:00.000Z",
        salaServicio: "Sala 2",
        coordinadorNombre: "Cristian Montaluiza",
        fotoUrl: "/evidencias-historico-oct-2026/oct1-01-img1.jpg",
      },
      {
        ...baseItem,
        id: "d1",
        codigoOt: "OT-0011",
        fallecidoDestinatario: "Por confirmar",
        fechaServicio: "2026-12-07T14:00:00.000Z",
        salaServicio: "Sala 1",
        coordinadorNombre: "Cristian Montaluiza",
        fotoUrl: "https://ejemplo/1.jpg",
        estado: "ENTREGADA_PENDIENTE_INFORME" as const,
      },
      {
        ...baseItem,
        id: "d2",
        codigoOt: "OT-0012",
        fallecidoDestinatario: "Aguayo Octavio",
        fechaServicio: "2026-12-07T14:28:00.000Z",
        salaServicio: "Sala 2",
        coordinadorNombre: "Cristian Montaluiza",
        fotoUrl: "https://ejemplo/2.jpg",
        estado: "ENTREGADA_PENDIENTE_INFORME" as const,
      },
      {
        ...baseItem,
        id: "d3",
        codigoOt: "OT-0015",
        fallecidoDestinatario: "Por confirmar",
        fechaServicio: "2026-12-07T15:00:00.000Z",
        salaServicio: "Capilla / Oficina",
        coordinadorNombre: "Cristina",
        fotoUrl: "https://ejemplo/3.jpg",
        estado: "ENTREGADA_PENDIENTE_INFORME" as const,
      },
    ];

    const resNov = obtenerResumenCalendarioMesEcuador(lista, "2026-11");
    expect(resNov.totalMes).toBe(0);
    expect(resNov.diasConOrdenes).toBe(0);
    expect(resNov.ultimoDiaConOrden).toBeNull();
    expect(resNov.mesAnteriorConOrdenes?.ym).toBe("2026-10");
    expect(resNov.mesSiguienteConOrdenes?.ym).toBe("2026-12");

    const resDic = obtenerResumenCalendarioMesEcuador(lista, "2026-12");
    expect(resDic.totalMes).toBe(3);
    expect(resDic.diasConOrdenes).toBe(1);
    expect(resDic.ultimoDiaConOrden).toBe("2026-12-07");
    expect(resDic.mesAnteriorConOrdenes?.ym).toBe("2026-10");
    expect(resDic.mesSiguienteConOrdenes).toBeNull();
  });

  it("ordena entregas cronológicamente por fecha/hora y genera un único PDF consolidado con carátula paginada", async () => {
    const desordenadas = Array.from({ length: 40 }, (_, idx) => 40 - idx).map((n) => {
      const dia = String(((n - 1) % 28) + 1).padStart(2, "0");
      const hora = n > 28 ? "18:30:00.000Z" : "14:00:00.000Z";
      return {
        id: `pdf-${n}`,
        secuencial: n,
        uuidCliente: `uuid-${n}`,
        codigoOt: `OT-T-${String(n).padStart(2, "0")}`,
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO" as const,
        clasificacionPedido: "EXEQUIALES" as const,
        entregadoPor: null,
        entregadorNombre: "",
        fallecidoDestinatario: `Fallecido ${n}`,
        fechaServicio: `2026-09-${dia}T${hora}`,
        capturadoEn: `2026-09-${dia}T${hora}`,
        descripcionServicio: "Set condolencias (3 arreglos)",
        salaServicio: "Sala 1",
        ubicacionNombre: UBICACION_FIJA_EXEQUIALES,
        coordinadorNombre: "Sonia Posso",
        recursosUtilizados: "Flores, follaje, bases y oasis",
        estado: "INCLUIDA_EN_INFORME" as const,
        confirmadoOperador: true,
      };
    });

    const copiaOriginal = desordenadas.map((x) => x.id);
    const ordenadas = ordenarEntregasPorFechaHoraAsc(desordenadas);
    // No muta el arreglo original
    expect(desordenadas.map((x) => x.id)).toEqual(copiaOriginal);
    // Primera entrega corresponde al día 01 (14:00Z), últimas las de hora 18:30Z
    expect(Date.parse(ordenadas[0]!.fechaServicio)).toBeLessThanOrEqual(
      Date.parse(ordenadas[1]!.fechaServicio)
    );
    expect(Date.parse(ordenadas[ordenadas.length - 1]!.fechaServicio)).toBeGreaterThanOrEqual(
      Date.parse(ordenadas[ordenadas.length - 2]!.fechaServicio)
    );

    const bytes = await generarPdfInformeQuincenalIess({
      numeroInforme: "INF-TEST-UNICO",
      fechaInforme: "2026-09-30",
      fechaInicio: "2026-09-01",
      fechaFin: "2026-09-30",
      datosProveedor: DATOS_PROVEEDOR_TINKAY_DEFECTO,
      entregas: desordenadas,
      incluirPortadaResumen: true,
    });

    const doc = await PDFDocument.load(bytes);
    // 40 fichas individuales + al menos 2 páginas de carátula resumen paginada (40 filas > 34 por hoja)
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(42);
  });

  it("normaliza características, calcula rebajas de precio y sugiere soporte IA al copiar productos del catálogo", () => {
    expect(
      normalizarCaracteristicasEntregaInmediata(
        "• Aprox. 60 rosas\n- Follaje natural de temporada\n• Follaje natural de temporada.\n✓ Trípode/Pedestal"
      )
    ).toEqual([
      "Aprox. 60 rosas",
      "Follaje natural de temporada",
      "Trípode/Pedestal",
    ]);

    // Primera rebaja fija: conserva el precio anterior como Antes ($)
    expect(
      calcularPrecioRebajadoEntregaInmediata({
        precioActual: 55,
        precioAntes: null,
        tipo: "monto",
        valor: 10,
      })
    ).toEqual({ nuevoPrecio: 45, nuevoAntes: 55 });

    // Rebaja acumulada fija: mantiene el Antes ($) original (55) y baja el precio actual (45 -> 40)
    expect(
      calcularPrecioRebajadoEntregaInmediata({
        precioActual: 45,
        precioAntes: 55,
        tipo: "monto",
        valor: 5,
      })
    ).toEqual({ nuevoPrecio: 40, nuevoAntes: 55 });

    // Rebaja porcentual: aplica el porcentaje sobre Antes ($) (20% de $80 = $64) y respeta piso mínimo $1
    expect(
      calcularPrecioRebajadoEntregaInmediata({
        precioActual: 70,
        precioAntes: 80,
        tipo: "porcentaje",
        valor: 20,
      })
    ).toEqual({ nuevoPrecio: 64, nuevoAntes: 80 });
    expect(
      calcularPrecioRebajadoEntregaInmediata({
        precioActual: 3,
        precioAntes: 10,
        tipo: "monto",
        valor: 50,
      })
    ).toEqual({ nuevoPrecio: 1, nuevoAntes: 10 });

    // Sugerencias IA desde catálogo
    expect(
      inferirSugerenciasIaDesdeCatalogo({
        nombre: "Corona (L)",
        categoriaNombre: "Condolencias & Funerarios",
      })
    ).toEqual({ tipoSoporteIa: "pedestal", coreanoIa: false });
    expect(
      inferirSugerenciasIaDesdeCatalogo({
        nombre: "Bouquet Mediano",
        categoriaNombre: "Estilo Coreano",
      })
    ).toEqual({ tipoSoporteIa: "mesa", coreanoIa: true });
    expect(
      inferirSugerenciasIaDesdeCatalogo({
        nombre: "Abanico Condolencias XL",
      })
    ).toEqual({ tipoSoporteIa: "piso", coreanoIa: false });
  });

  it("habilita delivery y comisiones únicamente sobre pedidos confirmados y los bloquea en pendientes o cancelados", () => {
    // Estados confirmados / pagados / en operación
    expect(esEstadoPedidoConfirmado("NUEVO_CONFIRMADO")).toBe(true);
    expect(esEstadoPedidoConfirmado("ORDEN_CONFIRMADA")).toBe(true);
    expect(esEstadoPedidoConfirmado("RESERVADA_70")).toBe(true);
    expect(esEstadoPedidoConfirmado("APROBADA")).toBe(true);
    expect(esEstadoPedidoConfirmado("PAGADO")).toBe(true);
    expect(esEstadoPedidoConfirmado("EN_PREPARACION")).toBe(true);
    expect(esEstadoPedidoConfirmado("EN_RUTA")).toBe(true);
    expect(esEstadoPedidoConfirmado("ENTREGADO")).toBe(true);
    expect(esEstadoPedidoConfirmado("ENTREGADO_CONFIRMADO")).toBe(true);

    // Estados sin confirmar, por pagar, proformas o cancelados
    expect(esEstadoPedidoConfirmado("NUEVO_POR_CONFIRMAR")).toBe(false);
    expect(esEstadoPedidoConfirmado("PENDIENTE_PAGO")).toBe(false);
    expect(esEstadoPedidoConfirmado("ENVIADA")).toBe(false);
    expect(esEstadoPedidoConfirmado("NO_ACEPTADA")).toBe(false);
    expect(esEstadoPedidoConfirmado("CANCELADO")).toBe(false);
    expect(esEstadoPedidoConfirmado("ANULADO")).toBe(false);
    expect(esEstadoPedidoConfirmado("")).toBe(false);
    expect(esEstadoPedidoConfirmado(null)).toBe(false);

    // Estado personalizado en configuración del negocio
    const estadosCustom = [
      {
        valor: "LISTO_VIP",
        etiqueta: "Listo VIP",
        colorFondo: "#DCFCE7",
        colorTexto: "#166534",
        orden: 55,
        activo: true,
        visibleEnTaller: true,
      },
      {
        valor: "EN_REVISION",
        etiqueta: "En Revisión",
        colorFondo: "#FEF3C7",
        colorTexto: "#92400E",
        orden: 15,
        activo: true,
        visibleEnTaller: false,
      },
    ];
    expect(esEstadoPedidoConfirmado("LISTO_VIP", estadosCustom)).toBe(true);
    expect(esEstadoPedidoConfirmado("EN_REVISION", estadosCustom)).toBe(false);
  });

  it("inyecta ENTREGADO_CONFIRMADO oculto en taller y filtra histórico de entregados y Exequiales por defecto", () => {
    const legacy = [
      {
        valor: "ENTREGADO",
        etiqueta: "Entregado",
        colorFondo: "#F0FDF4",
        colorTexto: "#15803D",
        orden: 70,
        activo: true,
        visibleEnTaller: true,
      },
      {
        valor: "CANCELADO",
        etiqueta: "Cancelado",
        colorFondo: "#FEE2F2",
        colorTexto: "#991B1B",
        orden: 90,
        activo: true,
        visibleEnTaller: false,
      },
    ];
    const normalizados = normalizarEstadosPedidosConfig(legacy);
    const ec = normalizados.find((e) => e.valor === "ENTREGADO_CONFIRMADO");
    expect(ec).toBeDefined();
    expect(ec?.etiqueta).toBe("Entregado - Confirmado");
    expect(ec?.visibleEnTaller).toBe(false);
    expect(esEstadoVisibleEnTaller("ENTREGADO_CONFIRMADO", normalizados)).toBe(false);

    // Ocultos por defecto en consulta de Pedidos Tienda
    expect(
      esPedidoHistoricoOcultoPorDefecto({
        estado: "ENTREGADO_CONFIRMADO",
        clasificacion: "FLORISTERIA_OCASIONES",
      })
    ).toBe(true);
    expect(
      esPedidoHistoricoOcultoPorDefecto({
        estado: "ENTREGADO",
        clasificacion: "EXEQUIALES",
      })
    ).toBe(true);
    expect(
      esPedidoHistoricoOcultoPorDefecto({
        estado: "ENTREGADO",
        tipoOrigen: "EXEQUIALES_LLAMADA",
      })
    ).toBe(true);

    // Visibles por defecto en consulta de Pedidos Tienda
    expect(
      esPedidoHistoricoOcultoPorDefecto({
        estado: "ENTREGADO",
        clasificacion: "FLORISTERIA_OCASIONES",
      })
    ).toBe(false);
    expect(
      esPedidoHistoricoOcultoPorDefecto({
        estado: "NUEVO_CONFIRMADO",
        clasificacion: "EXEQUIALES",
      })
    ).toBe(false);
  });
});
