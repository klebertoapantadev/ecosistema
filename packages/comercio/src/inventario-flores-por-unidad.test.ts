import { describe, expect, it } from "vitest";
import {
  calcularResumenColoresDesdeItems,
  consolidarVariedadesDesdeFotos,
  convertirConteoColoresAItemsVariedad,
  interpretarClaveResumenFlorPorUnidad,
  type ItemConteoVariedad,
} from "./catalogo-variedades-rosas";
import { formatearResumenInventarioTexto } from "./operaciones-taller";

const item = (p: Partial<ItemConteoVariedad>): ItemConteoVariedad => ({
  id: Math.random().toString(36).slice(2),
  colorClave: "rojo",
  variedadNombre: "",
  cantidad: 0,
  origen: "manual",
  ...p,
});

describe("inventario: rosas por paquete, demás flores por unidad", () => {
  const fotos = [
    {
      itemsVariedad: [
        item({ tipoFlor: "rosa", colorClave: "rojo", variedadNombre: "Explorer", cantidad: 5 }),
        item({ tipoFlor: "gerbera", colorClave: "rojo", variedadNombre: "Gerbera Roja", cantidad: 10 }),
        item({ tipoFlor: "orquidea", colorClave: "verde", variedadNombre: "Orquídea Verde", cantidad: 1, numeroFlores: 5 }),
        item({ tipoFlor: "lirio", colorClave: "blanco", variedadNombre: "Lirio Blanco", cantidad: 20 }),
        item({ tipoFlor: "tulipan", colorClave: "rojo", variedadNombre: "Tulipán Rojo", cantidad: 20 }),
      ],
    },
  ];

  it("no suma gerberas, lirios ni tulipanes como paquetes de rosas", () => {
    const cons = consolidarVariedadesDesdeFotos(fotos, []);
    expect(cons.totalPaquetes).toBe(5);
    expect(cons.resumenColores.rojo).toBe(5);
    expect(cons.resumenColores.gerbera_rojo).toBe(10);
    expect(cons.resumenColores.lirio_blanco).toBe(20);
    expect(cons.resumenColores.tulipan_rojo).toBe(20);
    expect(cons.resumenColores.orquidea_verde).toBe(5);
    expect(cons.totalGerberas).toBe(10);
    expect(cons.totalLirios).toBe(20);
    expect(cons.totalTulipanes).toBe(20);
    expect(cons.totalFloresOrquidea).toBe(5);
    const tipos = cons.resumenVariedades.map((v) => v.tipoFlor);
    expect(tipos).toEqual(["rosa", "orquidea", "gerbera", "lirio", "tulipan"]);
  });

  it("calcula el resumen de cada lote con las mismas claves", () => {
    const resumen = calcularResumenColoresDesdeItems(fotos[0]!.itemsVariedad);
    expect(resumen).toEqual({
      rojo: 5,
      gerbera_rojo: 10,
      orquidea_verde: 5,
      lirio_blanco: 20,
      tulipan_rojo: 20,
    });
  });

  it("reconstruye gerberas, lirios y tulipanes desde un resumen sin ítems", () => {
    const items = convertirConteoColoresAItemsVariedad({ gerbera_rojo: 10, lirio_blanco: 20, rojo: 3 }, [], "manual");
    expect(items.map((i) => [i.tipoFlor, i.colorClave, i.cantidad])).toEqual([
      ["gerbera", "rojo", 10],
      ["lirio", "blanco", 20],
      ["rosa", "rojo", 3],
    ]);
    expect(items[0]!.variedadNombre).toBe("Gerbera Roja");
  });

  it("interpreta solo las claves de flores por unidad", () => {
    expect(interpretarClaveResumenFlorPorUnidad("tulipan_morado")).toEqual({ tipo: "tulipan", color: "morado" });
    expect(interpretarClaveResumenFlorPorUnidad("rojo")).toBeNull();
    expect(interpretarClaveResumenFlorPorUnidad("orquidea_verde")).toBeNull();
  });

  it("describe el resumen en palabras sencillas", () => {
    expect(formatearResumenInventarioTexto({ rojo: 5, gerbera_rojo: 10, lirio_blanco: 1 })).toContain("10 gerberas rojo");
    expect(formatearResumenInventarioTexto({ lirio_blanco: 1 })).toBe("1 lirio blanco");
  });
});
