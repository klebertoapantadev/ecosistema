import { describe, expect, it } from "vitest";
import {
  COLORES_ORQUIDEAS_PERSONALIZACION,
  COLORES_ROSAS_PERSONALIZACION,
  OPCIONES_BASE_CRISTAL,
  OPCIONES_COLOR_BASE,
  OPCIONES_COLOR_PAPEL,
  TEXTO_COMPOSICION_SEGUN_EVENTO,
  calcularDescuentoColorOferta,
  combinarCaracteristicasConBeneficios,
  construirItemsIncluidosClasificadosCatalogo,
  crearConfiguracionPersonalizacionFloralPorDefecto,
  describirConfiguracionPersonalizacionCliente,
  evaluarVigenciaInventarioRosas,
  formatearComposicionCompletaCliente,
  inferirTipoEnvoltorioPorColeccion,
  inferirTipoEnvoltorioPorNombre,
  modoRequiereColoresRosas,
  normalizarConfiguracionPersonalizacionFloral,
  obtenerCaracteristicasComposicionCliente,
  obtenerColoresOrquideasConInventario,
  obtenerColoresRosasConInventario,
  obtenerEstadoGirasolesInventario,
  obtenerModosFlorDisponibles,
  obtenerMaxColoresRosasParaModo,
  obtenerOpcionesColorEnvoltorio,
  resolverExtrasConfiguradosProductoCatalogo,
  resolverPersonalizacionFloralEfectiva,
  resumirConfiguracionPersonalizacionAdmin,
  validarSeleccionPersonalizacionFloral,
} from "./personalizacionFloral";

describe("personalizacionFloral", () => {
  it("infiere envoltorio por colección: Para Florero/Estilo Coreano -> Papel, BOX -> Base, resto -> No aplica", () => {
    expect(
      inferirTipoEnvoltorioPorColeccion({ categoriaNombre: "Para Florero", categoriaSlug: "cat-floreros" })
    ).toBe("papel_envoltorio");
    expect(
      inferirTipoEnvoltorioPorColeccion({ categoriaNombre: "Estilo Coreano", categoriaSlug: "cat-coreanos" })
    ).toBe("papel_envoltorio");
    expect(
      inferirTipoEnvoltorioPorColeccion({ categoriaNombre: "Box Florales", categoriaSlug: "box-florales" })
    ).toBe("base");
    expect(inferirTipoEnvoltorioPorColeccion({ categoriaNombre: "BOX" })).toBe("base");
    expect(
      inferirTipoEnvoltorioPorColeccion({ categoriaNombre: "Condolencias", categoriaSlug: "cat-condolencias" })
    ).toBe("no_aplica");
    expect(
      inferirTipoEnvoltorioPorColeccion({ categoriaNombre: "Corazones de Rosas" })
    ).toBe("no_aplica");
    expect(inferirTipoEnvoltorioPorNombre("Ramo Especial Aniversario")).toBe("no_aplica");
  });

  it("usa colores específicos por tipo de envoltorio (Papel: Claros/Oscuros/Tonos Pastel; Base: Blanco/Negro/Rosado)", () => {
    const defPapel = crearConfiguracionPersonalizacionFloralPorDefecto(true, "papel_envoltorio");
    expect(defPapel.mostrarColorBase).toBe(true);
    expect(defPapel.coloresBaseDisponibles).toEqual(["claros", "oscuros", "rosa"]);
    expect(OPCIONES_COLOR_PAPEL.map((o) => o.etiqueta)).toEqual([
      "Colores Claros",
      "Colores Oscuros",
      "Tonos Pastel",
    ]);

    const defBase = crearConfiguracionPersonalizacionFloralPorDefecto(true, "base");
    expect(defBase.mostrarColorBase).toBe(true);
    expect(defBase.coloresBaseDisponibles).toEqual(["blanco", "negro", "rosado"]);
    expect(OPCIONES_COLOR_BASE.map((o) => o.etiqueta)).toEqual(["Blanco", "Negro", "Rosado"]);

    const defNoAplica = crearConfiguracionPersonalizacionFloralPorDefecto(true, "no_aplica");
    expect(defNoAplica.mostrarColorBase).toBe(false);
    expect(defNoAplica.coloresBaseDisponibles).toEqual([]);
    expect(obtenerOpcionesColorEnvoltorio("no_aplica")).toEqual([]);
  });

  it("permite combinar girasoles y 1 color de rosas con Papel (Claros/Oscuros/Tonos Pastel) e indicaciones", () => {
    const cfg = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      maxColoresRosas: 1,
      permiteSoloRosas: true,
      permiteSoloGirasoles: true,
      permiteGirasolesYRosas: true,
      tipoEnvoltorio: "papel_envoltorio",
    });

    expect(obtenerModosFlorDisponibles(cfg).map((m) => m.id)).toEqual([
      "solo_rosas",
      "solo_girasoles",
      "girasoles_y_rosas",
    ]);

    const res = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "girasoles_y_rosas",
      coloresRosas: ["Rojo"],
      cantidadOrquideas: 0,
      colorBasePapel: "claros",
      indicacionesAdicionales: "Girasoles con 1 rosa roja al centro",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.seleccionFinal.resumenTexto).toContain("Girasoles y Rosas (Rojo)");
      expect(res.seleccionFinal.resumenTexto).toContain("Papel: Colores Claros (Blanco / Beige)");
      expect(res.seleccionFinal.resumenTexto).toContain("Girasoles con 1 rosa roja al centro");
    }
  });

  it("permite 2 colores de rosas y 5 orquídeas y rechaza exceder el límite de colores", () => {
    const cfg = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      maxColoresRosas: 2,
      permiteSoloRosas: true,
      orquideasMin: 0,
      orquideasMax: 5,
      tipoEnvoltorio: "papel_envoltorio",
    });

    const okRes = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo", "Blanco / Crema"],
      cantidadOrquideas: 5,
      colorBasePapel: "oscuros",
    });

    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.seleccionFinal.cantidadOrquideas).toBe(5);
      expect(okRes.seleccionFinal.resumenTexto).toContain("Rosas (Rojo, Blanco / Crema)");
      expect(okRes.seleccionFinal.resumenTexto).toContain("+ 5 orquídeas");
      expect(okRes.seleccionFinal.resumenTexto).toContain("Papel: Colores Oscuros (Negro / Gris)");
    }

    const failColores = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo", "Rosado", "Amarillo"],
      cantidadOrquideas: 2,
      colorBasePapel: "rosa",
    });
    expect(failColores.ok).toBe(false);
  });

  it("permite solo girasoles sin exigir colores de rosas y etiqueta Papel como Tonos Pastel", () => {
    const cfg = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      maxColoresRosas: 1,
      permiteSoloRosas: true,
      permiteSoloGirasoles: true,
      orquideasMax: 3,
      tipoEnvoltorio: "papel_envoltorio",
    });

    const sinPapel = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "solo_girasoles",
      coloresRosas: [],
      cantidadOrquideas: 0,
      colorBasePapel: null,
    });
    expect(sinPapel.ok).toBe(false);

    const conPapel = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "solo_girasoles",
      coloresRosas: [],
      cantidadOrquideas: 0,
      colorBasePapel: "rosa",
    });
    expect(conPapel.ok).toBe(true);
    if (conPapel.ok) {
      expect(conPapel.seleccionFinal.coloresRosas).toEqual([]);
      expect(conPapel.seleccionFinal.resumenTexto).toContain("Solo Girasoles");
      expect(conPapel.seleccionFinal.resumenTexto).toContain("Papel: Tonos Pastel (Rosado / Lila)");
    }

    expect(describirConfiguracionPersonalizacionCliente(cfg)).toContain(
      "Colores y decoración según la ocasión"
    );
    expect(describirConfiguracionPersonalizacionCliente(cfg)).toContain("Girasoles");
    expect(describirConfiguracionPersonalizacionCliente(cfg)).toContain("hasta 3 orquídeas");
  });

  it('permite elegir "Mismos colores de la foto" sin obligar a seleccionar colores manuales', () => {
    const cfg = crearConfiguracionPersonalizacionFloralPorDefecto(true, "papel_envoltorio");
    const res = validarSeleccionPersonalizacionFloral(cfg, {
      mismosColoresFoto: true,
      modoFlores: "solo_rosas",
      coloresRosas: [],
      cantidadOrquideas: 0,
      colorBasePapel: null,
      indicacionesAdicionales: "Con lazo dorado si es posible",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.seleccionFinal.mismosColoresFoto).toBe(true);
      expect(res.seleccionFinal.resumenTexto).toBe(
        "Mismos colores de la foto · Nota: Con lazo dorado si es posible"
      );
    }

    const resConFoto = validarSeleccionPersonalizacionFloral(cfg, {
      mismosColoresFoto: true,
      fotoReferenciaUrl: "https://cdn.tinkay.com/bouquet-foto-2.jpg",
      fotoReferenciaIndice: 2,
      fotoReferenciaTotal: 3,
      modoFlores: "solo_girasoles",
      coloresRosas: [],
      cantidadOrquideas: 0,
      colorBasePapel: null,
    });
    expect(resConFoto.ok).toBe(true);
    if (resConFoto.ok) {
      expect(resConFoto.seleccionFinal.fotoReferenciaUrl).toBe(
        "https://cdn.tinkay.com/bouquet-foto-2.jpg"
      );
      expect(resConFoto.seleccionFinal.fotoReferenciaIndice).toBe(2);
      expect(resConFoto.seleccionFinal.fotoReferenciaTotal).toBe(3);
      expect(resConFoto.seleccionFinal.resumenTexto).toBe(
        "Mismos colores de la foto (Foto 2 de 3)"
      );
    }
  });

  it("resuelve configuración heredada de Master vs personalizada por variante/tamaño", () => {
    const master = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      maxColoresRosas: 1,
      permiteSoloRosas: true,
      orquideasMax: 0,
      tipoEnvoltorio: "base",
    });

    const boxM = resolverPersonalizacionFloralEfectiva({
      configMaster: master,
      modoVariante: "heredar",
      configVariante: { maxColoresRosas: 3 },
    });
    expect(boxM.maxColoresRosas).toBe(1);
    expect(boxM.tipoEnvoltorio).toBe("base");
    expect(boxM.coloresBaseDisponibles).toEqual(["blanco", "negro", "rosado"]);

    const boxLConOrquideas = resolverPersonalizacionFloralEfectiva({
      configMaster: master,
      modoVariante: "personalizado",
      configVariante: {
        habilitada: true,
        maxColoresRosas: 3,
        permiteSoloRosas: true,
        permiteGirasolesYRosas: true,
        orquideasMin: 1,
        orquideasMax: 5,
      },
    });
    expect(boxLConOrquideas.maxColoresRosas).toBe(3);
    expect(boxLConOrquideas.orquideasMax).toBe(5);
    expect(resumirConfiguracionPersonalizacionAdmin(boxLConOrquideas)).toContain("hasta 3 colores");
    expect(resumirConfiguracionPersonalizacionAdmin(boxLConOrquideas)).toContain("1–5 orquídeas");
  });

  it("valida Base únicamente con Blanco, Negro y Rosado y omite envoltorio cuando es No aplica", () => {
    const cfgBase = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "base",
    });
    expect(cfgBase.coloresBaseDisponibles).toEqual(["blanco", "negro", "rosado"]);

    const resBase = validarSeleccionPersonalizacionFloral(cfgBase, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo"],
      cantidadOrquideas: 0,
      colorBasePapel: "negro",
    });
    expect(resBase.ok).toBe(true);
    if (resBase.ok) {
      expect(resBase.seleccionFinal.tipoEnvoltorio).toBe("base");
      expect(resBase.seleccionFinal.colorBasePapel).toBe("negro");
      expect(resBase.seleccionFinal.resumenTexto).toContain("Base: Negro");
    }

    const cfgNoAplica = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "no_aplica",
    });
    expect(cfgNoAplica.mostrarColorBase).toBe(false);
    expect(resumirConfiguracionPersonalizacionAdmin(cfgNoAplica)).toContain("No aplica");

    const resNoAplica = validarSeleccionPersonalizacionFloral(cfgNoAplica, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo"],
      cantidadOrquideas: 0,
      colorBasePapel: null,
    });
    expect(resNoAplica.ok).toBe(true);
    if (resNoAplica.ok) {
      expect(resNoAplica.seleccionFinal.tipoEnvoltorio).toBeNull();
      expect(resNoAplica.seleccionFinal.colorBasePapel).toBeNull();
      expect(resNoAplica.seleccionFinal.resumenTexto).toBe("Rosas (Rojo)");
    }
  });

  it('elimina "Surtido / Mix" (multicolor) de la paleta, normalización y validación, y mapea alias heredado "azul" -> "tinturado"', () => {
    expect(COLORES_ROSAS_PERSONALIZACION.some((c) => c.clave === "multicolor")).toBe(false);
    expect(
      COLORES_ROSAS_PERSONALIZACION.some((c) => c.etiqueta.toLowerCase().includes("surtido"))
    ).toBe(false);

    const cfg = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      coloresRosasDisponibles: ["rojo", "multicolor", "azul", "verde"],
    });
    expect(cfg.coloresRosasDisponibles).toEqual(["rojo", "tinturado", "verde"]);

    const resExcluido = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Surtido / Mix"],
      cantidadOrquideas: 0,
      colorBasePapel: null,
    });
    expect(resExcluido.ok).toBe(false);
  });

  it('carga disponibilidad desde inventario, ordena disponibles primero y marca "bajo confirmación" en colores sin stock', () => {
    const cfg = crearConfiguracionPersonalizacionFloralPorDefecto(true, "papel_envoltorio");
    const colores = obtenerColoresRosasConInventario(cfg, {
      tieneInventarioRegistrado: true,
      fechaUltimoCorte: "2026-11-19T16:56:43.109162+00:00",
      coloresEnStock: ["rojo", "blanco", "rosado", "durazno", "amarillo", "orquidea_blanco"],
      coloresCatalogo: [
        "amarillo",
        "blanco",
        "durazno",
        "fucsia",
        "lavanda",
        "naranja",
        "novedad",
        "rojo",
        "rosado",
        "tinturado",
        "verde",
      ],
      categoriasColores: {},
    });

    // Ninguna clave de orquídea ni multicolor aparece como color de rosa
    expect(colores.some((c) => c.clave.includes("orquidea"))).toBe(false);
    expect(colores.some((c) => c.clave === "multicolor")).toBe(false);

    const enStock = colores.filter((c) => c.disponibleEnInventario);
    const bajoConf = colores.filter((c) => c.bajoConfirmacion);
    expect(enStock.map((c) => c.clave)).toEqual(["rojo", "blanco", "rosado", "amarillo", "durazno"]);
    expect(bajoConf.map((c) => c.clave)).toContain("verde");
    expect(bajoConf.map((c) => c.clave)).toContain("tinturado");
    expect(bajoConf.map((c) => c.clave)).toContain("novedad");

    // Todos los disponibles aparecen antes de los de bajo confirmación
    expect(colores.slice(0, enStock.length).every((c) => c.disponibleEnInventario)).toBe(true);
    expect(colores.slice(enStock.length).every((c) => c.bajoConfirmacion)).toBe(true);

    const validacionVerde = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Verde"],
      coloresBajoConfirmacion: ["Verde"],
      cantidadOrquideas: 0,
      colorBasePapel: "claros",
    });
    expect(validacionVerde.ok).toBe(true);
    if (validacionVerde.ok) {
      expect(validacionVerde.seleccionFinal.requiereConfirmacionColor).toBe(true);
      expect(validacionVerde.seleccionFinal.coloresBajoConfirmacion).toEqual(["Verde"]);
      expect(validacionVerde.seleccionFinal.resumenTexto).toContain(
        "Bajo confirmación o reserva 1 día (Verde)"
      );
    }

    // Sin inventario registrado todavía: no marca colores como bajo confirmación
    const sinInv = obtenerColoresRosasConInventario(cfg, {
      tieneInventarioRegistrado: false,
      coloresEnStock: [],
    });
    expect(sinInv.every((c) => c.disponibleEnInventario && !c.bajoConfirmacion)).toBe(true);
  });

  it("aplica descuento configurable (10% por defecto) al seleccionar colores en oferta del inventario", () => {
    const cfg = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      maxColoresRosas: 2,
      tipoEnvoltorio: "papel_envoltorio",
    });
    const colores = obtenerColoresRosasConInventario(cfg, {
      tieneInventarioRegistrado: true,
      coloresEnStock: ["rojo", "amarillo", "durazno"],
      ofertaColoresActiva: true,
      porcentajeDescuentoOferta: 10,
      coloresEnOferta: ["amarillo", "durazno", "verde"], // verde no está en stock, no debe marcarse en oferta
    });

    const amarillo = colores.find((c) => c.clave === "amarillo");
    const verde = colores.find((c) => c.clave === "verde");
    expect(amarillo?.enOferta).toBe(true);
    expect(amarillo?.porcentajeDescuentoOferta).toBe(10);
    expect(verde?.enOferta).toBe(false);
    expect(verde?.bajoConfirmacion).toBe(true);
    // Los colores en oferta aparecen primero
    expect(colores[0]?.enOferta).toBe(true);

    // 1) Selecciona color en oferta -> aplica 10% sobre $80 => $72
    const descOk = calcularDescuentoColorOferta({
      pvpUnitarioBase: 80,
      tarifaIvaPorcentaje: 0,
      cantidad: 1,
      coloresElegidos: ["Amarillo"],
      coloresConInventario: colores,
    });
    expect(descOk.aplicaDescuento).toBe(true);
    expect(descOk.porcentajeDescuento).toBe(10);
    expect(descOk.pvpUnitarioFinal).toBe(72);
    expect(descOk.ahorroTotalLinea).toBe(8);

    // 2) Selecciona 2 colores y ambos están en oferta -> aplica descuento
    const descDosOferta = calcularDescuentoColorOferta({
      pvpUnitarioBase: 50,
      tarifaIvaPorcentaje: 15,
      cantidad: 2,
      coloresElegidos: ["Amarillo", "Durazno"],
      coloresConInventario: colores,
    });
    expect(descDosOferta.aplicaDescuento).toBe(true);
    expect(descDosOferta.pvpUnitarioFinal).toBe(45);
    expect(descDosOferta.subtotalLineaFinal).toBe(90);
    expect(descDosOferta.baseImponibleUnitariaFinal).toBe(39.13);

    // 3) Combina un color en oferta con un color regular -> no aplica descuento, marca mezcla
    const descMezcla = calcularDescuentoColorOferta({
      pvpUnitarioBase: 80,
      coloresElegidos: ["Amarillo", "Rojo"],
      coloresConInventario: colores,
    });
    expect(descMezcla.aplicaDescuento).toBe(false);
    expect(descMezcla.tieneMezclaConColorRegular).toBe(true);

    // 4) "Mismos colores de la foto" -> no aplica descuento de color en oferta
    const descFoto = calcularDescuentoColorOferta({
      pvpUnitarioBase: 80,
      mismosColoresFoto: true,
      coloresElegidos: ["Amarillo"],
      coloresConInventario: colores,
    });
    expect(descFoto.aplicaDescuento).toBe(false);

    // 5) Validación incluye oferta en resumenTexto
    const valOferta = validarSeleccionPersonalizacionFloral(cfg, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Amarillo"],
      coloresEnOferta: ["Amarillo"],
      descuentoColorOfertaPct: 10,
      cantidadOrquideas: 0,
      colorBasePapel: "claros",
    });
    expect(valOferta.ok).toBe(true);
    if (valOferta.ok) {
      expect(valOferta.seleccionFinal.descuentoColorOfertaPct).toBe(10);
      expect(valOferta.seleccionFinal.resumenTexto).toContain("Oferta color -10%");
    }
  });

  it("evalúa vigencia del inventario de rosas con límite de 15 horas", () => {
    const ahora = new Date("2026-11-26T12:00:00.000Z");
    const reciente = evaluarVigenciaInventarioRosas("2026-11-26T00:00:00.000Z", 15, ahora);
    expect(reciente.requiereAlerta).toBe(false);
    expect(reciente.horasDesdeUltimoCorte).toBe(12);

    const vencido = evaluarVigenciaInventarioRosas("2026-11-25T20:00:00.000Z", 15, ahora);
    expect(vencido.requiereAlerta).toBe(true);
    expect(vencido.horasDesdeUltimoCorte).toBe(16);

    const sinCorte = evaluarVigenciaInventarioRosas(null, 15, ahora);
    expect(sinCorte.requiereAlerta).toBe(true);
    expect(sinCorte.horasDesdeUltimoCorte).toBeNull();
  });

  it("soporta porcentaje de descuento individual por color, girasoles y los 5 colores de orquídeas", () => {
    expect(COLORES_ORQUIDEAS_PERSONALIZACION.map((c) => c.clave)).toEqual([
      "blanco",
      "beige",
      "verde",
      "amarilla",
      "lila",
    ]);

    const inv = {
      tieneInventarioRegistrado: true,
      coloresEnStock: ["rojo", "naranja", "blanco"],
      girasolesEnStock: 18,
      orquideasEnStock: ["blanco", "verde"],
      orquideasUnidadesPorColor: { blanco: 9, verde: 6 },
      ofertaColoresActiva: true,
      porcentajeDescuentoOferta: 10,
      coloresEnOferta: ["rojo", "naranja", "girasol", "orquidea_blanco"],
      descuentosPorColor: {
        rojo: 10,
        naranja: 6,
        girasol: 12,
        orquidea_blanco: 15,
      },
    };

    const cfg = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      maxColoresRosas: 2,
      permiteSoloRosas: true,
      permiteSoloGirasoles: true,
      permiteGirasolesYRosas: true,
      orquideasMin: 0,
      orquideasMax: 5,
    });

    const coloresRosas = obtenerColoresRosasConInventario(cfg, inv);
    expect(coloresRosas.find((c) => c.clave === "rojo")?.porcentajeDescuentoOferta).toBe(10);
    expect(coloresRosas.find((c) => c.clave === "naranja")?.porcentajeDescuentoOferta).toBe(6);

    // 1) Promedio exacto al combinar 2 colores en oferta con distinto % (10% y 6% => 8%)
    const descComboRosas = calcularDescuentoColorOferta({
      pvpUnitarioBase: 100,
      coloresElegidos: ["Rojo", "Naranja"],
      coloresConInventario: coloresRosas,
    });
    expect(descComboRosas.aplicaDescuento).toBe(true);
    expect(descComboRosas.porcentajeDescuento).toBe(8);
    expect(descComboRosas.pvpUnitarioFinal).toBe(92);

    // 2) Oferta en Girasoles (12%)
    const estadoGir = obtenerEstadoGirasolesInventario(inv);
    expect(estadoGir.disponibleEnInventario).toBe(true);
    expect(estadoGir.unidadesEnStock).toBe(18);
    expect(estadoGir.enOferta).toBe(true);
    expect(estadoGir.porcentajeDescuentoOferta).toBe(12);

    const descSoloGir = calcularDescuentoColorOferta({
      pvpUnitarioBase: 50,
      modoFlores: "solo_girasoles",
      requiereColoresRosas: false,
      coloresElegidos: [],
      coloresConInventario: coloresRosas,
      estadoGirasoles: estadoGir,
    });
    expect(descSoloGir.aplicaDescuento).toBe(true);
    expect(descSoloGir.porcentajeDescuento).toBe(12);
    expect(descSoloGir.pvpUnitarioFinal).toBe(44);

    // 3) Orquídeas: 5 colores, unidades exactas y descuento por color (Blanco 15%, Lila bajo confirmación)
    const orqInv = obtenerColoresOrquideasConInventario(inv);
    const orqBlanca = orqInv.find((o) => o.clave === "blanco");
    const orqLila = orqInv.find((o) => o.clave === "lila");
    expect(orqBlanca?.unidadesEnStock).toBe(9);
    expect(orqBlanca?.enOferta).toBe(true);
    expect(orqBlanca?.porcentajeDescuentoOferta).toBe(15);
    expect(orqLila?.bajoConfirmacion).toBe(true);
    expect(orqLila?.enOferta).toBe(false);

    const descOrq = calcularDescuentoColorOferta({
      pvpUnitarioBase: 100,
      modoFlores: "solo_orquideas",
      requiereColoresRosas: false,
      coloresElegidos: [],
      coloresConInventario: coloresRosas,
      cantidadOrquideas: 2,
      colorOrquideaElegido: "blanco",
      orquideasConInventario: orqInv,
    });
    expect(descOrq.aplicaDescuento).toBe(true);
    expect(descOrq.porcentajeDescuento).toBe(15);
    expect(descOrq.pvpUnitarioFinal).toBe(85);
  });

  it("solo exige seleccionar colores de rosas cuando la receta del producto incluye rosas (y soporta override por variante)", () => {
    // 1) Receta SOLO girasoles (sin rosas) -> NO pide color de rosas
    const cfgSoloGirasoles = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      maxColoresRosas: 2,
      permiteSoloRosas: true,
      tipoEnvoltorio: "papel_envoltorio",
      composicionReceta: [{ clave: "girasoles", nombre: "Girasoles", cantidad: 18, aproximado: true }],
    });
    expect(cfgSoloGirasoles.maxColoresRosas).toBe(0);
    const modosGir = obtenerModosFlorDisponibles(cfgSoloGirasoles);
    expect(modosGir.map((m) => m.id)).toEqual(["solo_girasoles"]);
    expect(modoRequiereColoresRosas("solo_girasoles", cfgSoloGirasoles)).toBe(false);
    expect(modoRequiereColoresRosas("solo_rosas", cfgSoloGirasoles)).toBe(false);
    expect(resumirConfiguracionPersonalizacionAdmin(cfgSoloGirasoles)).toContain(
      "Aprox. 18 girasoles"
    );

    const valGir = validarSeleccionPersonalizacionFloral(cfgSoloGirasoles, {
      modoFlores: "solo_girasoles",
      coloresRosas: [],
      cantidadOrquideas: 0,
      colorBasePapel: "claros",
    });
    expect(valGir.ok).toBe(true);

    // 2) Receta SOLO gerberas y lirios (sin rosas, sin girasoles, sin orquídeas, sin envoltorio) -> modo flores_receta, jamás pide color de rosas
    const cfgGerberasLirios = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "no_aplica",
      composicionReceta: [
        { clave: "gerberas", nombre: "Gerberas", cantidad: 12, aproximado: true },
        { clave: "lirios", nombre: "Lirios", cantidad: 6, aproximado: true },
      ],
    });
    const modosGerb = obtenerModosFlorDisponibles(cfgGerberasLirios);
    expect(modosGerb.map((m) => m.id)).toEqual(["flores_receta"]);
    expect(modoRequiereColoresRosas("flores_receta", cfgGerberasLirios)).toBe(false);
    const valGerb = validarSeleccionPersonalizacionFloral(cfgGerberasLirios, {
      modoFlores: "flores_receta",
      coloresRosas: [],
      cantidadOrquideas: 0,
      colorBasePapel: null,
    });
    expect(valGerb.ok).toBe(true);

    // 3) Receta con rosas (50 rosas, 3 colores) + girasoles (18) -> girasoles ocupan 1 tono, permite 1..2 colores de rosas (o Solo Girasoles)
    const cfgRosasYGirasoles = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "papel_envoltorio",
      composicionReceta: [
        { clave: "rosas", nombre: "Rosas", cantidad: 50, aproximado: true, maxColores: 3 },
        { clave: "girasoles", nombre: "Girasoles", cantidad: 18, aproximado: true },
      ],
    });
    expect(cfgRosasYGirasoles.maxColoresRosas).toBe(3);
    expect(obtenerMaxColoresRosasParaModo(cfgRosasYGirasoles, "girasoles_y_rosas")).toBe(2);
    expect(obtenerMaxColoresRosasParaModo(cfgRosasYGirasoles, "solo_girasoles")).toBe(0);
    const modosCombo = obtenerModosFlorDisponibles(cfgRosasYGirasoles);
    expect(modosCombo[0]?.id).toBe("girasoles_y_rosas");
    expect(modosCombo.some((m) => m.id === "solo_girasoles")).toBe(true);
    expect(modoRequiereColoresRosas("girasoles_y_rosas", cfgRosasYGirasoles)).toBe(true);

    const sinColorRosas = validarSeleccionPersonalizacionFloral(cfgRosasYGirasoles, {
      modoFlores: "girasoles_y_rosas",
      coloresRosas: [],
      cantidadOrquideas: 0,
      colorBasePapel: "claros",
    });
    expect(sinColorRosas.ok).toBe(false);

    const conDosColores = validarSeleccionPersonalizacionFloral(cfgRosasYGirasoles, {
      modoFlores: "girasoles_y_rosas",
      coloresRosas: ["Rojo", "Amarillo"],
      cantidadOrquideas: 0,
      colorBasePapel: "claros",
    });
    expect(conDosColores.ok).toBe(true);

    const conTresColoresYGirasoles = validarSeleccionPersonalizacionFloral(cfgRosasYGirasoles, {
      modoFlores: "girasoles_y_rosas",
      coloresRosas: ["Rojo", "Amarillo", "Rosado"],
      cantidadOrquideas: 0,
      colorBasePapel: "claros",
    });
    expect(conTresColoresYGirasoles.ok).toBe(false);

    // 4) Herencia Master vs Override en Variante: Master tiene rosas, Variante solo girasoles -> Variante NO pide color de rosas
    const varEfectiva = resolverPersonalizacionFloralEfectiva({
      configMaster: cfgRosasYGirasoles,
      modoVariante: "personalizado",
      configVariante: {
        habilitada: true,
        tipoEnvoltorio: "papel_envoltorio",
        composicionReceta: [
          { clave: "girasoles", nombre: "Girasoles", cantidad: 18, aproximado: true },
        ],
      },
    });
    expect(modoRequiereColoresRosas("solo_girasoles", varEfectiva)).toBe(false);
    expect(varEfectiva.maxColoresRosas).toBe(0);
  });

  it("soporta Base de cristal (Florero Grande de cristal y Base tipo pecera), follaje por defecto y composición completa para el cliente", () => {
    const defCristal = crearConfiguracionPersonalizacionFloralPorDefecto(true, "base_cristal");
    expect(defCristal.mostrarColorBase).toBe(true);
    expect(defCristal.incluyeFollaje).toBe(true);
    expect(defCristal.incluyeTarjetaImpresa).toBe(true);
    expect(defCristal.incluyeTarjetaDigital).toBe(true);
    expect(defCristal.incluyeTarjetaCondolencias).toBe(false);
    expect(defCristal.extrasModo).toBe("automatico");
    expect(defCristal.extrasDisponiblesIds).toEqual([]);
    expect(defCristal.incluyeCintaDedicatoria).toBe(false);
    expect(defCristal.coloresBaseDisponibles).toEqual([
      "florero_grande_cristal",
      "base_tipo_pecera",
    ]);
    expect(OPCIONES_BASE_CRISTAL.map((o) => o.etiqueta)).toEqual([
      "Florero Grande de cristal",
      "Base tipo pecera",
    ]);
    expect(obtenerOpcionesColorEnvoltorio("base_cristal")).toHaveLength(2);

    const cfgPapel = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "papel_envoltorio",
      incluyeTarjetaDigital: false,
      composicionReceta: [{ clave: "rosas", nombre: "Rosas", cantidad: 25, aproximado: true }],
    });
    expect(formatearComposicionCompletaCliente(cfgPapel)).toBe(
      "Aprox. 25 rosas, follaje natural de temporada, envoltorio/wrapping papel coreano, tarjeta impresa"
    );

    const cfgBase = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "base",
      incluyeTarjetaDigital: false,
      composicionReceta: [{ clave: "rosas", nombre: "Rosas", cantidad: 60, aproximado: true }],
    });
    expect(formatearComposicionCompletaCliente(cfgBase)).toBe(
      "Aprox. 60 rosas, follaje natural de temporada, Base de madera, tarjeta impresa"
    );

    const cfgCristalUnico = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "base_cristal",
      coloresBaseDisponibles: ["florero_grande_cristal"],
      incluyeFollaje: false,
      incluyeTarjetaDigital: false,
      composicionReceta: [{ clave: "rosas", nombre: "Rosas", cantidad: 24, aproximado: true }],
    });
    expect(formatearComposicionCompletaCliente(cfgCristalUnico)).toBe(
      "Aprox. 24 rosas, Florero Grande de cristal, tarjeta impresa"
    );

    const valCristal = validarSeleccionPersonalizacionFloral(cfgCristalUnico, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo"],
      cantidadOrquideas: 0,
      colorBasePapel: "florero_grande_cristal",
    });
    expect(valCristal.ok).toBe(true);
    if (valCristal.ok) {
      expect(valCristal.seleccionFinal.resumenTexto).toContain(
        "Base de cristal: Florero Grande de cristal"
      );
    }

    const valCristalFaltante = validarSeleccionPersonalizacionFloral(cfgCristalUnico, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo"],
      cantidadOrquideas: 0,
      colorBasePapel: null,
    });
    expect(valCristalFaltante.ok).toBe(false);

    const cfgConCinta = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "papel_envoltorio",
      incluyeTarjetaDigital: false,
      incluyeCintaDedicatoria: true,
      composicionReceta: [{ clave: "rosas", nombre: "Rosas", cantidad: 25, aproximado: true }],
    });
    expect(cfgConCinta.incluyeCintaDedicatoria).toBe(true);
    expect(formatearComposicionCompletaCliente(cfgConCinta)).toBe(
      "Aprox. 25 rosas, follaje natural de temporada, envoltorio/wrapping papel coreano, tarjeta impresa, cinta dedicatoria"
    );

    const itemsComp = obtenerCaracteristicasComposicionCliente(cfgConCinta);
    expect(itemsComp).toEqual([
      "Aprox. 25 rosas (selecciona el color de rosas de tu preferencia)",
      "Follaje natural de temporada",
      "Envoltorio/wrapping papel coreano",
      "Cinta dedicatoria",
      "Tarjeta impresa",
    ]);

    expect(
      combinarCaracteristicasConBeneficios(itemsComp, [
        "Incluye tarjeta de dedicatoria.",
        "Envío gratis en Centro-Norte de Quito.",
        "Tarjeta impresa",
      ])
    ).toEqual([
      "Aprox. 25 rosas (selecciona el color de rosas de tu preferencia)",
      "Follaje natural de temporada",
      "Envoltorio/wrapping papel coreano",
      "Cinta dedicatoria",
      "Tarjeta impresa",
      "Envío gratis en Centro-Norte de Quito.",
    ]);
  });

  it("configura tipos de tarjeta (Impresa + Digital juntas, solo Impresa, solo Digital y Condolencias) y extras por producto/variante", () => {
    const cfgImpresaYDigital = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "papel_envoltorio",
      extrasModo: "seleccionados",
      extrasDisponiblesIds: ["extra-1", "extra-2"],
      composicionReceta: [{ clave: "rosas", nombre: "Rosas", cantidad: 25, aproximado: true }],
    });
    expect(cfgImpresaYDigital.incluyeTarjetaImpresa).toBe(true);
    expect(cfgImpresaYDigital.incluyeTarjetaDigital).toBe(true);
    expect(cfgImpresaYDigital.incluyeTarjetaCondolencias).toBe(false);
    expect(cfgImpresaYDigital.extrasModo).toBe("seleccionados");
    expect(cfgImpresaYDigital.extrasDisponiblesIds).toEqual(["extra-1", "extra-2"]);
    expect(obtenerCaracteristicasComposicionCliente(cfgImpresaYDigital)).toEqual([
      "Aprox. 25 rosas (selecciona el color de rosas de tu preferencia)",
      "Follaje natural de temporada",
      "Envoltorio/wrapping papel coreano",
      "Tarjeta dedicatoria impresa",
      "Tarjeta dedicatoria digital",
    ]);

    const cfgVariasRosas = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "papel_envoltorio",
      incluyeFollaje: false,
      incluyeTarjetaImpresa: false,
      incluyeTarjetaDigital: false,
      composicionReceta: [
        { clave: "rosas", nombre: "Rosas", cantidad: 60, aproximado: true, maxColores: 3 },
      ],
    });
    expect(obtenerCaracteristicasComposicionCliente(cfgVariasRosas)).toEqual([
      "Aprox. 60 rosas (puedes combinar hasta 3 colores de rosas)",
      "Envoltorio/wrapping papel coreano",
    ]);

    const cfgSoloGirasoles = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "papel_envoltorio",
      incluyeFollaje: false,
      incluyeTarjetaImpresa: false,
      incluyeTarjetaDigital: false,
      composicionReceta: [{ clave: "girasoles", nombre: "Girasoles", cantidad: 20, aproximado: true }],
    });
    expect(obtenerCaracteristicasComposicionCliente(cfgSoloGirasoles)).toEqual([
      "Aprox. 20 girasoles",
      "Envoltorio/wrapping papel coreano",
    ]);

    const cfgSoloDigital = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "no_aplica",
      incluyeTarjetaImpresa: false,
      incluyeTarjetaDigital: true,
      extrasModo: "ninguno",
      composicionReceta: [{ clave: "rosas", nombre: "Rosas", cantidad: 12 }],
    });
    expect(cfgSoloDigital.incluyeTarjetaImpresa).toBe(false);
    expect(cfgSoloDigital.incluyeTarjetaDigital).toBe(true);
    expect(cfgSoloDigital.extrasModo).toBe("ninguno");
    expect(formatearComposicionCompletaCliente(cfgSoloDigital)).toBe(
      "Aprox. 12 rosas, follaje natural de temporada, tarjeta dedicatoria digital"
    );

    const cfgCondolencias = normalizarConfiguracionPersonalizacionFloral(
      {
        habilitada: true,
        tipoEnvoltorio: "tripode_pedestal_madera",
        incluyeCintaDedicatoria: true,
        incluyeCintaCondolencias: true,
        composicionReceta: [{ clave: "rosas", nombre: "Rosas", cantidad: 36, aproximado: true }],
      },
      { esCondolenciasPorDefecto: true }
    );
    expect(cfgCondolencias.incluyeTarjetaCondolencias).toBe(true);
    expect(cfgCondolencias.incluyeTarjetaImpresa).toBe(false);
    expect(cfgCondolencias.incluyeTarjetaDigital).toBe(false);
    // Cinta Dedicatoria y Cinta Condolencias son mutuamente excluyentes
    expect(cfgCondolencias.incluyeCintaCondolencias).toBe(true);
    expect(cfgCondolencias.incluyeCintaDedicatoria).toBe(false);
    // Trípode/Pedestal no requiere seleccionar color de base
    expect(cfgCondolencias.tipoEnvoltorio).toBe("tripode_pedestal_madera");
    expect(cfgCondolencias.mostrarColorBase).toBe(false);
    expect(formatearComposicionCompletaCliente(cfgCondolencias)).toBe(
      'Aprox. 36 rosas, follaje natural de temporada, Trípode/Pedestal, Incluye tarjeta "Nota de Pesar" personalizada., cinta de condolencias'
    );
    const carCondol = obtenerCaracteristicasComposicionCliente(cfgCondolencias);
    expect(carCondol).toContain("Trípode/Pedestal");
    expect(carCondol).toContain('Incluye tarjeta "Nota de Pesar" personalizada.');
    expect(carCondol).toContain("Cinta de condolencias");
    expect(
      combinarCaracteristicasConBeneficios(carCondol, [
        'Incluye tarjeta "Nota de Pesar" personalizada.',
        "Cinta fúnebre.",
        "Trípode/Pedestal.",
      ])
    ).toEqual([...carCondol, "Trípode/Pedestal."].filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase().replace(/[.]+$/, "") === v.toLowerCase().replace(/[.]+$/, "")) === i));

    const sinMensajeCintaCond = validarSeleccionPersonalizacionFloral(cfgCondolencias, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Blanco / Crema"],
      cantidadOrquideas: 0,
      colorBasePapel: null,
    });
    expect(sinMensajeCintaCond.ok).toBe(false);

    const conMensajeCintaCond = validarSeleccionPersonalizacionFloral(cfgCondolencias, {
      modoFlores: "solo_rosas",
      coloresRosas: ["Blanco / Crema"],
      cantidadOrquideas: 0,
      colorBasePapel: null,
      mensajeCinta: "DESCANSA EN PAZ",
      esCintaPersonalizada: false,
    });
    expect(conMensajeCintaCond.ok).toBe(true);
    if (conMensajeCintaCond.ok) {
      expect(conMensajeCintaCond.seleccionFinal.resumenTexto).toContain('Cinta: "DESCANSA EN PAZ"');
    }
  });

  it("incluye Trípode/Pedestal, follaje, cinta y tarjeta en características incluso cuando la receta floral está en 0", () => {
    const cfgCoronaSinReceta = normalizarConfiguracionPersonalizacionFloral(
      {
        habilitada: true,
        tipoEnvoltorio: "tripode_pedestal_madera",
        incluyeFollaje: true,
        incluyeCintaCondolencias: true,
        incluyeTarjetaCondolencias: true,
        composicionReceta: [],
      },
      { esCondolenciasPorDefecto: true }
    );

    const caracteristicas = obtenerCaracteristicasComposicionCliente(cfgCoronaSinReceta);
    expect(caracteristicas).toEqual([
      "Follaje natural de temporada",
      "Trípode/Pedestal",
      "Cinta de condolencias",
      'Incluye tarjeta "Nota de Pesar" personalizada.',
    ]);

    expect(formatearComposicionCompletaCliente(cfgCoronaSinReceta)).toBe(
      'Follaje natural de temporada, Trípode/Pedestal, Incluye tarjeta "Nota de Pesar" personalizada., cinta de condolencias'
    );

    const beneficioCorona =
      "Corona de crisantemos blancos con detalle de rosas seleccionadas blancas o del color de su preferencia y follaje natural.";
    expect(
      combinarCaracteristicasConBeneficios(caracteristicas, [
        beneficioCorona,
        "Follaje natural",
        "Trípode/Pedestal.",
        "Cinta fúnebre.",
        'Incluye tarjeta "Nota de Pesar" personalizada.',
      ])
    ).toEqual([
      "Follaje natural de temporada",
      "Trípode/Pedestal",
      "Cinta de condolencias",
      'Incluye tarjeta "Nota de Pesar" personalizada.',
      beneficioCorona,
    ]);

    const cfgNoFloralSinReceta = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "no_aplica",
      incluyeFollaje: true,
      incluyeCintaDedicatoria: false,
      incluyeCintaCondolencias: false,
      incluyeTarjetaCondolencias: false,
      composicionReceta: [],
    });
    expect(obtenerCaracteristicasComposicionCliente(cfgNoFloralSinReceta)).toEqual([]);
    expect(formatearComposicionCompletaCliente(cfgNoFloralSinReceta)).toBe("");
  });

  it("clasifica ítems de ¿Qué incluye? diferenciando Heredado del producto principal, Configuración del producto y Manual", () => {
    // Caso 1: Variante heredando receta del producto principal + anexando beneficios manuales
    const itemsAnexar = construirItemsIncluidosClasificadosCatalogo({
      caracteristicasComposicion: [
        "Aprox. 25 rosas",
        "Follaje natural de temporada",
        "Tarjeta dedicatoria impresa",
      ],
      composicionHeredadaDePrincipal: true,
      beneficiosMaster: ["No requiere florero.", "Follaje natural"], // "Follaje natural" se deduplica
      beneficiosVarianteCustom: ["Incluye lazo satinado artesanal"],
      beneficiosModoVariante: "anexar",
      tieneVarianteActiva: true,
      detalleVariante: "Entrega en 1 a 2 horas",
    });

    expect(itemsAnexar.map((i) => ({ texto: i.texto, origen: i.origen, heredado: i.heredadoDePrincipal }))).toEqual([
      { texto: "Aprox. 25 rosas", origen: "CONFIGURACION", heredado: true },
      { texto: "Follaje natural de temporada", origen: "CONFIGURACION", heredado: true },
      { texto: "Tarjeta dedicatoria impresa", origen: "CONFIGURACION", heredado: true },
      { texto: "No requiere florero.", origen: "HEREDADO", heredado: true },
      { texto: "Incluye lazo satinado artesanal", origen: "MANUAL", heredado: false },
      { texto: "Entrega en 1 a 2 horas", origen: "MANUAL", heredado: false },
    ]);

    // Caso 2: Variante con configuración propia ("personalizado") y reemplazo manual de beneficios
    const itemsPropios = construirItemsIncluidosClasificadosCatalogo({
      caracteristicasComposicion: ["Aprox. 60 rosas (puedes combinar hasta 2 colores de rosas)"],
      composicionHeredadaDePrincipal: false,
      beneficiosMaster: ["Texto viejo del principal"],
      beneficiosVarianteCustom: ["Diseño monumental en base de mimbre"],
      beneficiosModoVariante: "reemplazar",
      tieneVarianteActiva: true,
    });

    expect(itemsPropios.map((i) => ({ texto: i.texto, origen: i.origen, heredado: i.heredadoDePrincipal }))).toEqual([
      {
        texto: "Aprox. 60 rosas (puedes combinar hasta 2 colores de rosas)",
        origen: "CONFIGURACION",
        heredado: false,
      },
      {
        texto: "Diseño monumental en base de mimbre",
        origen: "MANUAL",
        heredado: false,
      },
    ]);
  });

  it("soporta Base cerámica (base_ceramica) sin selector de color y la incluye y deduplica en características", () => {
    const cfgCeramica = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "base_ceramica",
      incluyeFollaje: true,
      incluyeTarjetaImpresa: true,
      incluyeTarjetaDigital: false,
      composicionReceta: [],
    });

    expect(cfgCeramica.tipoEnvoltorio).toBe("base_ceramica");
    expect(cfgCeramica.mostrarColorBase).toBe(false);
    expect(cfgCeramica.coloresBaseDisponibles).toEqual([]);

    const caracteristicas = obtenerCaracteristicasComposicionCliente(cfgCeramica);
    expect(caracteristicas).toEqual([
      "Follaje natural de temporada",
      "Base cerámica",
      "Tarjeta impresa",
    ]);
    expect(formatearComposicionCompletaCliente(cfgCeramica)).toBe(
      "Follaje natural de temporada, Base cerámica, tarjeta impresa"
    );
    expect(
      combinarCaracteristicasConBeneficios(caracteristicas, [
        "Base de cerámica.",
        "Detalle artesanal",
      ])
    ).toEqual([
      "Follaje natural de temporada",
      "Base cerámica",
      "Tarjeta impresa",
      "Detalle artesanal",
    ]);

    const cfgCanasta = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      tipoEnvoltorio: "canasta_artesanal",
      incluyeFollaje: true,
      incluyeTarjetaImpresa: true,
      incluyeTarjetaDigital: false,
      composicionReceta: [],
    });
    expect(cfgCanasta.tipoEnvoltorio).toBe("canasta_artesanal");
    expect(cfgCanasta.mostrarColorBase).toBe(false);
    expect(cfgCanasta.coloresBaseDisponibles).toEqual([]);
    expect(obtenerCaracteristicasComposicionCliente(cfgCanasta)).toEqual([
      "Follaje natural de temporada",
      "Canasta Artesanal",
      "Tarjeta impresa",
    ]);
    expect(formatearComposicionCompletaCliente(cfgCanasta)).toBe(
      "Follaje natural de temporada, Canasta Artesanal, tarjeta impresa"
    );
    expect(
      combinarCaracteristicasConBeneficios(obtenerCaracteristicasComposicionCliente(cfgCanasta), [
        "Canasta de mimbre.",
        "Moño decorativo",
      ])
    ).toEqual([
      "Follaje natural de temporada",
      "Canasta Artesanal",
      "Tarjeta impresa",
      "Moño decorativo",
    ]);
  });

  it("resuelve el listado de extras configurados para visualización en catálogo (automático, seleccionados y ninguno)", () => {
    const catalogoExtras = [
      { id: "ex-ferrero", slug: "ferrero-8", nombre: "Chocolates Ferrero (8u)", precio: 8, esCondolencias: false },
      { id: "ex-globo", slug: "globo-burbuja", nombre: "Globo Burbuja", precio: 6, esCondolencias: false },
      { id: "ex-cinta", slug: "cinta-condolencias", nombre: "Cinta de condolencias", precio: 5, esCondolencias: true },
    ];

    const autoCond = resolverExtrasConfiguradosProductoCatalogo({
      extrasModo: "automatico",
      extrasCatalogo: catalogoExtras,
      esProductoCondolencias: true,
      heredadoDePrincipal: true,
    });
    expect(autoCond.etiquetaModo).toBe("Automático");
    expect(autoCond.heredadoDePrincipal).toBe(true);
    expect(autoCond.extras.map((e) => e.id)).toEqual(["ex-cinta"]);

    const autoReg = resolverExtrasConfiguradosProductoCatalogo({
      extrasModo: "automatico",
      extrasCatalogo: catalogoExtras,
      esProductoCondolencias: false,
      heredadoDePrincipal: false,
    });
    expect(autoReg.extras.map((e) => e.id)).toEqual(["ex-ferrero", "ex-globo"]);

    const sel = resolverExtrasConfiguradosProductoCatalogo({
      extrasModo: "seleccionados",
      extrasDisponiblesIds: ["ex-ferrero", "cinta-condolencias"],
      extrasCatalogo: catalogoExtras,
      esProductoCondolencias: false,
      heredadoDePrincipal: false,
    });
    expect(sel.etiquetaModo).toBe("Seleccionados");
    expect(sel.extras.map((e) => e.id)).toEqual(["ex-ferrero", "ex-cinta"]);

    const ninguno = resolverExtrasConfiguradosProductoCatalogo({
      extrasModo: "ninguno",
      extrasDisponiblesIds: ["ex-ferrero"],
      extrasCatalogo: catalogoExtras,
      esProductoCondolencias: false,
      heredadoDePrincipal: true,
    });
    expect(ninguno.etiquetaModo).toBe("Sin extras");
    expect(ninguno.extras).toEqual([]);
  });

  it("soporta base Estructura/mobiliario y Colores y composición floral según el evento", () => {
    const cfgEvento = normalizarConfiguracionPersonalizacionFloral({
      habilitada: true,
      permiteSoloRosas: false,
      permiteSoloGirasoles: false,
      permiteGirasolesYRosas: false,
      composicionSegunEvento: true,
      tipoEnvoltorio: "estructura_mobiliario",
      incluyeFollaje: true,
      incluyeTarjetaImpresa: false,
      incluyeTarjetaDigital: false,
      composicionReceta: [],
    });

    expect(cfgEvento.tipoEnvoltorio).toBe("estructura_mobiliario");
    expect(cfgEvento.mostrarColorBase).toBe(false);
    expect(cfgEvento.coloresBaseDisponibles).toEqual([]);
    expect(cfgEvento.composicionSegunEvento).toBe(true);
    expect(cfgEvento.permiteSoloRosas).toBe(false);

    const modos = obtenerModosFlorDisponibles(cfgEvento);
    expect(modos.map((m) => m.id)).toEqual(["segun_evento"]);
    expect(modoRequiereColoresRosas("segun_evento", cfgEvento)).toBe(false);

    const caracteristicas = obtenerCaracteristicasComposicionCliente(cfgEvento);
    expect(caracteristicas).toEqual([
      TEXTO_COMPOSICION_SEGUN_EVENTO,
      "Follaje natural de temporada",
      "Estructura/mobiliario",
    ]);
    expect(formatearComposicionCompletaCliente(cfgEvento)).toContain("Estructura/mobiliario");
    expect(formatearComposicionCompletaCliente(cfgEvento)).toContain(
      "rosas, hortensias, alhelí, eucalipto, gerberas, girasoles, claveles"
    );

    const val = validarSeleccionPersonalizacionFloral(cfgEvento, {
      modoFlores: "segun_evento",
      coloresRosas: [],
      cantidadOrquideas: 0,
      indicacionesAdicionales: "Boda tonos blanco y champaña",
    });
    expect(val.ok).toBe(true);
    if (val.ok) {
      expect(val.seleccionFinal.resumenTexto).toContain(
        "Colores y composición floral según el evento"
      );
    }

    expect(resumirConfiguracionPersonalizacionAdmin(cfgEvento)).toContain("Estructura/mobiliario");
    expect(resumirConfiguracionPersonalizacionAdmin(cfgEvento)).toContain(
      "Composición según evento"
    );
  });
});

describe("nuevos tipos de base/envoltorio", () => {
  it("Base plástica no pide color y aparece en características", async () => {
    const m = await import("./personalizacionFloral");
    expect(m.obtenerEtiquetaTipoEnvoltorio("base_plastica")).toBe("Base plástica");
    expect(m.obtenerEtiquetaTipoEnvoltorio("tripode_pedestal_madera")).toBe("Trípode/Pedestal");
    expect(m.resolverTipoEnvoltorioSeleccionable({ mostrarColorBase: true, tipoEnvoltorio: "base_plastica" })).toBeNull();
    expect(m.obtenerColoresPorDefectoEnvoltorio("base_plastica")).toEqual([]);
  });
  it("Base + Espuma + papel coreano ofrece los colores del papel", async () => {
    const m = await import("./personalizacionFloral");
    expect(m.obtenerColoresPorDefectoEnvoltorio("base_espuma_papel_coreano")).toEqual(["claros", "oscuros", "rosa"]);
    expect(m.resolverTipoEnvoltorioSeleccionable({ mostrarColorBase: true, tipoEnvoltorio: "base_espuma_papel_coreano" })).toBe("papel_envoltorio");
    expect(m.OPCIONES_TIPO_ENVOLTORIO_FLORAL.map((o) => o.id)).toContain("base_espuma_papel_coreano");
  });
});
