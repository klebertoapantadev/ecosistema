import { describe, expect, it } from "vitest";
import {
  avisoTemporadaParaColores,
  calcularPrecioTemporada,
  coloresDeFoto,
  coloresDeSeleccionFloral,
  describirPreciosTemporadaParaAria,
  inferirColoresDesdeTexto,
  normalizarColorTemporada,
  normalizarColoresFotos,
  proximoPeriodoRegla,
  reglaVigenteEnFecha,
  type ReglaPrecioTemporada,
} from "./preciosTemporada";

const sanValentin: ReglaPrecioTemporada = {
  id: "r1",
  nombre: "San Valentín",
  colores: ["rojo"],
  porcentaje: 30,
  fechaInicio: "2027-02-08",
  fechaFin: "2027-02-14",
  repetirAnual: true,
  categorias: [],
  activa: true,
};
const floresAmarillas: ReglaPrecioTemporada = {
  id: "r2",
  nombre: "Flores amarillas",
  colores: ["amarillo"],
  porcentaje: 20,
  fechaInicio: "2026-09-18",
  fechaFin: "2026-09-21",
  repetirAnual: false,
  categorias: [],
  activa: true,
};

describe("precios de temporada: fechas", () => {
  it("cuenta la fecha de entrega, incluidos los extremos", () => {
    expect(reglaVigenteEnFecha(sanValentin, "2027-02-08")).toBe(true);
    expect(reglaVigenteEnFecha(sanValentin, "2027-02-14")).toBe(true);
    expect(reglaVigenteEnFecha(sanValentin, "2027-02-15")).toBe(false);
    expect(reglaVigenteEnFecha(sanValentin, "2027-02-07")).toBe(false);
  });

  it("se repite cada año, pero no antes del primer año configurado", () => {
    expect(reglaVigenteEnFecha(sanValentin, "2028-02-10")).toBe(true);
    expect(reglaVigenteEnFecha(sanValentin, "2026-02-10")).toBe(false);
    expect(reglaVigenteEnFecha(floresAmarillas, "2027-09-20")).toBe(false);
  });

  it("temporada que cruza el fin de año", () => {
    const navidad = { ...sanValentin, fechaInicio: "2026-12-28", fechaFin: "2027-01-03" };
    expect(reglaVigenteEnFecha(navidad, "2026-12-31")).toBe(true);
    expect(reglaVigenteEnFecha(navidad, "2027-01-02")).toBe(true);
    expect(reglaVigenteEnFecha(navidad, "2027-12-30")).toBe(true);
    expect(reglaVigenteEnFecha(navidad, "2027-01-10")).toBe(false);
    expect(proximoPeriodoRegla(navidad, "2027-06-01")).toEqual({ inicio: "2027-12-28", fin: "2028-01-03" });
  });

  it("una regla inactiva no aplica", () => {
    expect(reglaVigenteEnFecha({ ...sanValentin, activa: false }, "2027-02-10")).toBe(false);
  });
});

describe("precios de temporada: cálculo", () => {
  it("rojo +30% en San Valentín, redondeado a $0,50", () => {
    const r = calcularPrecioTemporada({
      pvp: 45,
      tarifaIva: 15,
      colores: ["Rojo"],
      fechaEntrega: "2027-02-14",
      reglas: [sanValentin],
    });
    expect(r).toMatchObject({ aplica: true, porcentaje: 30, pvpFinal: 58.5, etiqueta: "San Valentín" });
    expect(r.baseImponibleFinal).toBe(50.87);
  });

  it("fuera de fechas o en otro color, precio normal", () => {
    expect(calcularPrecioTemporada({ pvp: 45, colores: ["rojo"], fechaEntrega: "2027-02-20", reglas: [sanValentin] }).aplica).toBe(false);
    expect(calcularPrecioTemporada({ pvp: 45, colores: ["blanco"], fechaEntrega: "2027-02-14", reglas: [sanValentin] }).aplica).toBe(false);
  });

  it("colores mezclados: en proporción", () => {
    const r = calcularPrecioTemporada({
      pvp: 40,
      colores: ["rojo", "blanco"],
      fechaEntrega: "2027-02-12",
      reglas: [sanValentin],
    });
    expect(r.porcentaje).toBe(15);
    expect(r.pvpFinal).toBe(46);
    expect(r.coloresConTemporada).toEqual(["rojo"]);
  });

  it("girasoles cuentan como amarillo; un descuento también funciona", () => {
    const r = calcularPrecioTemporada({
      pvp: 30,
      colores: ["girasol"],
      fechaEntrega: "2026-09-21",
      reglas: [floresAmarillas],
    });
    expect(r).toMatchObject({ aplica: true, porcentaje: 20, pvpFinal: 36 });
    const baja = calcularPrecioTemporada({
      pvp: 30,
      colores: ["blanco"],
      fechaEntrega: "2026-03-01",
      reglas: [{ ...floresAmarillas, colores: ["blanco"], porcentaje: -10, fechaInicio: "2026-03-01", fechaFin: "2026-03-05" }],
    });
    expect(baja.pvpFinal).toBe(27);
  });

  it("regla solo para algunas categorías", () => {
    const soloRamos = { ...sanValentin, categorias: ["ramos"] };
    expect(calcularPrecioTemporada({ pvp: 45, colores: ["rojo"], fechaEntrega: "2027-02-10", reglas: [soloRamos], categorias: ["cajas"] }).aplica).toBe(false);
    expect(calcularPrecioTemporada({ pvp: 45, colores: ["rojo"], fechaEntrega: "2027-02-10", reglas: [soloRamos], categorias: ["Ramos"] }).aplica).toBe(true);
  });
});

describe("colores de las fotos", () => {
  it("deduce colores del nombre del producto o del tamaño", () => {
    expect(inferirColoresDesdeTexto({ nombre: "Ramo de 24 Rosas Rojas" })).toEqual(["rojo"]);
    expect(inferirColoresDesdeTexto({ nombre: "Rosas rojas y blancas" })).toEqual(["rojo", "blanco"]);
    expect(inferirColoresDesdeTexto({ nombre: "Girasoles alegres" })).toEqual(["amarillo"]);
    expect(inferirColoresDesdeTexto({ nombre: "Bouquet", variante: "12 rosas rosadas" })).toEqual(["rosado"]);
    // «rosas» es la flor, no el color rosado
    expect(inferirColoresDesdeTexto({ nombre: "Caja de rosas" })).toEqual([]);
  });

  it("en la descripción solo cuenta el color junto a la flor", () => {
    expect(
      inferirColoresDesdeTexto({ nombre: "Amor eterno", descripcion: "24 rosas rojas en papel negro con lazo dorado" })
    ).toEqual(["rojo"]);
    expect(inferirColoresDesdeTexto({ nombre: "Sorpresa", descripcion: "Caja negra con bombones" })).toEqual([]);
  });

  it("lo asignado a mano manda sobre lo automático (también «sin color»)", () => {
    const coloresFotos = normalizarColoresFotos({ "https://f/1.jpg": ["Rosado"], "https://f/2.jpg": [] });
    expect(coloresDeFoto({ url: "https://f/1.jpg", coloresFotos, nombre: "Rosas rojas" })).toEqual({
      colores: ["rosado"],
      automatico: false,
    });
    expect(coloresDeFoto({ url: "https://f/2.jpg", coloresFotos, nombre: "Rosas rojas" })).toEqual({
      colores: [],
      automatico: false,
    });
    expect(coloresDeFoto({ url: "https://f/3.jpg", coloresFotos, nombre: "Rosas rojas" })).toEqual({
      colores: ["rojo"],
      automatico: true,
    });
  });

  it("selección del cliente: colores elegidos o, con «mismos colores de la foto», los de la foto", () => {
    expect(coloresDeSeleccionFloral({ mismosColoresFoto: true, coloresRosas: ["Blanco"], coloresFoto: ["rojo"] })).toEqual(["rojo"]);
    expect(coloresDeSeleccionFloral({ coloresRosas: ["Rojo", "Blanco / Crema"], coloresFoto: ["rosado"] })).toEqual(["rojo", "blanco"]);
    expect(coloresDeSeleccionFloral({ modoFlores: "girasoles_y_rosas", coloresRosas: ["Rojo"], coloresFoto: [] })).toEqual(["rojo", "amarillo"]);
    expect(coloresDeSeleccionFloral({ modoFlores: "solo_orquideas", colorOrquidea: "lila", coloresRosas: [], coloresFoto: [] })).toEqual(["lavanda"]);
    expect(coloresDeSeleccionFloral({ coloresRosas: [], coloresFoto: ["rojo"] })).toEqual(["rojo"]);
  });

  it("normaliza nombres de colores y flores", () => {
    expect(normalizarColorTemporada("Amarillas")).toBe("amarillo");
    expect(normalizarColorTemporada("orquidea_amarilla")).toBe("amarillo");
    expect(normalizarColorTemporada("Lila / Lavanda")).toBe("lavanda");
    expect(normalizarColorTemporada("Blanco / Crema")).toBe("blanco");
    expect(normalizarColorTemporada("surtido")).toBe("");
  });
});

describe("avisos y Carolina", () => {
  it("aviso en la ficha cuando la temporada está cerca", () => {
    const a = avisoTemporadaParaColores({ colores: ["rojo", "blanco"], reglas: [sanValentin], desde: "2027-01-20" });
    expect(a?.texto).toBe("San Valentín: rojo +30% para entregas del 8 feb al 14 feb.");
    expect(avisoTemporadaParaColores({ colores: ["rojo"], reglas: [sanValentin], desde: "2026-11-01" })).toBeNull();
  });

  it("bloque para el prompt con vigentes y próximas", () => {
    const txt = describirPreciosTemporadaParaAria([sanValentin, floresAmarillas], "2027-02-10");
    expect(txt).toContain("San Valentín: flores rojo +30% para entregas del 8 feb al 14 feb (vigente hoy).");
    expect(txt).not.toContain("Flores amarillas");
    expect(describirPreciosTemporadaParaAria([floresAmarillas], "2026-12-26")).toBe("");
  });
});
