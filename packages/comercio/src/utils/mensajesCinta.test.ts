import { describe, expect, it } from "vitest";
import {
  MAX_PALABRAS_CINTA_PERSONALIZADA,
  MENSAJES_CINTA_CONDOLENCIAS_DEFECTO,
  MENSAJES_CINTA_DEDICATORIA_DEFECTO,
  contarPalabrasMensajeCinta,
  crearCatalogoMensajesCintaPorDefecto,
  esCintaDeCondolencias,
  esProductoExtraCinta,
  normalizarCatalogoMensajesCinta,
  normalizarListaMensajesCinta,
  obtenerMensajesCintaPorTipo,
  validarMensajeCintaPersonalizada,
} from "./mensajesCinta";
import {
  crearConfiguracionPersonalizacionFloralPorDefecto,
  formatearResumenPersonalizacionFloral,
  validarSeleccionPersonalizacionFloral,
} from "./personalizacionFloral";

describe("mensajesCinta", () => {
  it("expone las frases predeterminadas de dedicatoria y condolencias", () => {
    const def = crearCatalogoMensajesCintaPorDefecto();
    expect(def.dedicatoria).toEqual([
      "Feliz Cumpleaños",
      "Feliz Aniversario",
      "La graduada más Bonita",
      "Te Amo",
    ]);
    expect(def.condolencias).toEqual(["DESCANSA EN PAZ"]);
    expect(def.maxPalabrasPersonalizada).toBe(MAX_PALABRAS_CINTA_PERSONALIZADA);
    expect(MENSAJES_CINTA_DEDICATORIA_DEFECTO).toHaveLength(4);
    expect(MENSAJES_CINTA_CONDOLENCIAS_DEFECTO).toEqual(["DESCANSA EN PAZ"]);
  });

  it("cuenta palabras ignorando espacios múltiples y valida máximo 4 palabras", () => {
    expect(contarPalabrasMensajeCinta("")).toBe(0);
    expect(contarPalabrasMensajeCinta("   ")).toBe(0);
    expect(contarPalabrasMensajeCinta("Te Amo")).toBe(2);
    expect(contarPalabrasMensajeCinta("  La   graduada  más  Bonita  ")).toBe(4);
    expect(contarPalabrasMensajeCinta("Uno dos tres cuatro cinco")).toBe(5);

    const vacio = validarMensajeCintaPersonalizada("   ");
    expect(vacio.ok).toBe(false);

    const valido4 = validarMensajeCintaPersonalizada("Feliz Cumpleaños Mi Amor");
    expect(valido4).toEqual({
      ok: true,
      mensajeLimpio: "Feliz Cumpleaños Mi Amor",
      palabras: 4,
    });

    const invalido5 = validarMensajeCintaPersonalizada("Muchas felicidades en tu gran día");
    expect(invalido5.ok).toBe(false);
    if (!invalido5.ok) {
      expect(invalido5.palabras).toBe(6);
      expect(invalido5.error).toContain("máximo 4 palabras");
    }
  });

  it("normaliza listas deduplicando sin perder capitalización y hace fallback si está vacía", () => {
    expect(
      normalizarListaMensajesCinta(
        [" Te Amo ", "te amo", "TE AMO", "Feliz Día"],
        MENSAJES_CINTA_DEDICATORIA_DEFECTO
      )
    ).toEqual(["Te Amo", "Feliz Día"]);

    expect(
      normalizarListaMensajesCinta(["  ", ""], MENSAJES_CINTA_CONDOLENCIAS_DEFECTO)
    ).toEqual(["DESCANSA EN PAZ"]);

    const cat = normalizarCatalogoMensajesCinta({
      dedicatoria: ["Feliz Día Mamá"],
      condolencias: ["CON ETERNO CARIÑO"],
      maxPalabrasPersonalizada: 4,
    });
    expect(obtenerMensajesCintaPorTipo(cat, "dedicatoria")).toEqual(["Feliz Día Mamá"]);
    expect(obtenerMensajesCintaPorTipo(cat, "condolencias")).toEqual(["CON ETERNO CARIÑO"]);
  });

  it("detecta productos extras de cinta y diferencia condolencias vs dedicatoria", () => {
    expect(
      esProductoExtraCinta({
        nombre: "Cinta condolencias personalizada",
        slug: "cinta-condolencias-personalizada",
      })
    ).toBe(true);
    expect(esProductoExtraCinta({ nombre: "Ferrero x8", slug: "ferrero-8" })).toBe(false);

    expect(
      esCintaDeCondolencias({
        nombre: "Cinta condolencias personalizada",
        slug: "cinta-condolencias",
      })
    ).toBe(true);
    expect(
      esCintaDeCondolencias({
        nombre: "Cinta dedicatoria dorada",
        slug: "cinta-dedicatoria-dorada",
        esCondolencias: false,
      })
    ).toBe(false);
  });

  it("exige mensaje de cinta y valida máximo 4 palabras personalizadas en personalizacionFloral", () => {
    const cfgConCinta = {
      ...crearConfiguracionPersonalizacionFloralPorDefecto(true, "papel_envoltorio"),
      incluyeCintaDedicatoria: true,
    };

    const sinMensaje = validarSeleccionPersonalizacionFloral(cfgConCinta, {
      mismosColoresFoto: true,
      modoFlores: "solo_rosas",
      coloresRosas: [],
      cantidadOrquideas: 0,
    });
    expect(sinMensaje.ok).toBe(false);

    const conPreset = validarSeleccionPersonalizacionFloral(cfgConCinta, {
      mismosColoresFoto: true,
      modoFlores: "solo_rosas",
      coloresRosas: [],
      cantidadOrquideas: 0,
      mensajeCinta: "Feliz Aniversario",
      esCintaPersonalizada: false,
    });
    expect(conPreset.ok).toBe(true);
    if (conPreset.ok) {
      expect(conPreset.seleccionFinal.mensajeCinta).toBe("Feliz Aniversario");
      expect(conPreset.seleccionFinal.resumenTexto).toContain('Cinta: "Feliz Aniversario"');
    }

    const customLargo = validarSeleccionPersonalizacionFloral(cfgConCinta, {
      mismosColoresFoto: false,
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo"],
      colorBasePapel: "claros",
      cantidadOrquideas: 0,
      mensajeCinta: "Feliz cumpleaños querida amiga mía",
      esCintaPersonalizada: true,
    });
    expect(customLargo.ok).toBe(false);

    const resumenManual = formatearResumenPersonalizacionFloral({
      mismosColoresFoto: false,
      modoFlores: "solo_rosas",
      coloresRosas: ["Rojo"],
      cantidadOrquideas: 0,
      tipoEnvoltorio: "papel_envoltorio",
      colorBasePapel: "claros",
      mensajeCinta: "La graduada más Bonita",
    });
    expect(resumenManual).toContain('Cinta: "La graduada más Bonita"');
  });
});
