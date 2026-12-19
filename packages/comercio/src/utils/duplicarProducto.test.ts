import { describe, expect, it } from "vitest";
import type { VarianteCatalogo } from "../acciones";
import {
  clonarDetalleJsonSeguro,
  construirVarianteDuplicada,
  generarNombreCopiaUnico,
  generarSkuCopiaUnico,
} from "./duplicarProducto";

describe("duplicarProducto", () => {
  it("genera nombres de copia secuenciales y evita duplicar sufijos (Copia)", () => {
    expect(generarNombreCopiaUnico("Arco Floral", ["Arco Floral"])).toBe("Arco Floral (Copia)");
    expect(
      generarNombreCopiaUnico("Arco Floral", ["Arco Floral", "Arco Floral (Copia)"])
    ).toBe("Arco Floral (Copia 2)");
    expect(
      generarNombreCopiaUnico("Arco Floral (Copia)", ["Arco Floral", "Arco Floral (Copia)"])
    ).toBe("Arco Floral (Copia 2)");
    expect(
      generarNombreCopiaUnico("Arco Floral (Copia 2)", [
        "Arco Floral",
        "Arco Floral (Copia)",
        "Arco Floral (Copia 2)",
      ])
    ).toBe("Arco Floral (Copia 3)");
  });

  it("genera SKUs únicos sin colisiones y sin encadenar -C1-C1", () => {
    const existentes = new Set(["TIN-ARCOFLOR", "tin-arcoflor-c1"]);
    expect(generarSkuCopiaUnico("TIN-ARCOFLOR", existentes)).toBe("TIN-ARCOFLOR-C2");
    expect(generarSkuCopiaUnico("TIN-ARCOFLOR-C1", existentes)).toBe("TIN-ARCOFLOR-C2");
  });

  it("clona profundamente var_detalle_variante sin compartir referencias mutables", () => {
    const original: VarianteCatalogo = {
      var_id: "var-orig-1",
      var_producto_id: "pro-1",
      var_sku: "TIN-ARCO-L",
      var_nombre: "Arco Grande",
      var_precio: 75,
      var_precio_comparacion: 90,
      var_codigo_impuesto_sri: "IVA_0",
      var_tarifa_iva_porcentaje: 0,
      var_tipo_oferta: "REGULAR",
      var_activo: true,
      monto_iva: 0,
      precio_total: 75,
      var_detalle_variante: {
        orden: 1,
        portada_url: "https://ejemplo.com/arco.jpg",
        galeria_urls: ["https://ejemplo.com/arco-1.jpg", "https://ejemplo.com/arco-2.jpg"],
        beneficios_custom: ["Incluye instalación", "Flores frescas"],
        composicion_receta: { rosas: 50, chocolates: 6 },
        personalizacion_floral: {
          activa: true,
          composicionSegunEvento: true,
          tipoEnvoltorio: "estructura_mobiliario",
          coloresRosas: ["rojo", "blanco"],
        },
        escalas_volumen: [{ cantidad_minima: 2, tipo: "precio_unitario", valor: 70 }],
      },
    };

    const copia = construirVarianteDuplicada(original, {
      productoId: "pro-1",
      nombresExistentes: ["Arco Grande"],
      skusExistentes: new Set(["TIN-ARCO-L"]),
      orden: 2,
    });

    expect(copia.var_id).not.toBe(original.var_id);
    expect(copia.var_nombre).toBe("Arco Grande (Copia)");
    expect(copia.var_sku).toBe("TIN-ARCO-L-C1");
    expect(copia.var_precio).toBe(75);
    expect(copia.var_precio_comparacion).toBe(90);
    expect(copia.var_detalle_variante.orden).toBe(2);
    expect(copia.var_detalle_variante.personalizacion_floral.tipoEnvoltorio).toBe(
      "estructura_mobiliario"
    );
    expect(copia.var_detalle_variante.composicion_receta).toEqual({ rosas: 50, chocolates: 6 });

    // Mutar la copia no debe afectar al original
    copia.var_detalle_variante.galeria_urls.push("https://ejemplo.com/nueva.jpg");
    copia.var_detalle_variante.personalizacion_floral.coloresRosas.push("amarillo");
    copia.var_detalle_variante.composicion_receta.rosas = 100;

    expect(original.var_detalle_variante.galeria_urls).toHaveLength(2);
    expect(original.var_detalle_variante.personalizacion_floral.coloresRosas).toEqual([
      "rojo",
      "blanco",
    ]);
    expect(original.var_detalle_variante.composicion_receta.rosas).toBe(50);
  });

  it("clonarDetalleJsonSeguro preserva primitivos y null/undefined", () => {
    expect(clonarDetalleJsonSeguro(null)).toBeNull();
    expect(clonarDetalleJsonSeguro(undefined)).toBeUndefined();
    expect(clonarDetalleJsonSeguro("texto")).toBe("texto");
    expect(clonarDetalleJsonSeguro(42)).toBe(42);
  });
});
