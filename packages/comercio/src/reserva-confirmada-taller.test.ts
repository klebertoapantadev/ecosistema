import { describe, expect, it } from "vitest";
import {
  calcularFechaElaboracionTaller,
  ESTADOS_PEDIDO_DEFECTO,
  esEstadoVisibleEnTaller,
  esPedidoParaTallerHoy,
  normalizarEstadosPedidosConfig,
} from "./operaciones-taller";

describe("Reserva Confirmada y paso a taller según fecha", () => {
  it("fecha de elaboración: mismo día, o el día anterior en Rango A", () => {
    expect(calcularFechaElaboracionTaller("2027-01-15", "B) 13:00 - 17:00")).toBe("2027-01-15");
    expect(calcularFechaElaboracionTaller("2027-01-15", "A) 09:00 - 13:00")).toBe("2027-01-14");
    expect(calcularFechaElaboracionTaller("2027-01-01", "A")).toBe("2026-12-31");
    expect(calcularFechaElaboracionTaller("", "A")).toBeNull();
  });

  it("decide si va hoy al taller", () => {
    const hoy = "2026-12-19";
    expect(esPedidoParaTallerHoy("2026-12-19", "C) 17:00 - 20:00", hoy)).toBe(true);
    expect(esPedidoParaTallerHoy("2026-12-20", "A) 09:00 - 13:00", hoy)).toBe(true);
    expect(esPedidoParaTallerHoy("2026-12-20", "B) 13:00 - 17:00", hoy)).toBe(false);
    expect(esPedidoParaTallerHoy("2027-01-15", "A) 09:00 - 13:00", hoy)).toBe(false);
    expect(esPedidoParaTallerHoy(null, null, hoy)).toBe(true);
  });

  it("el estado Reserva Confirmada existe y no se ve en el taller", () => {
    expect(ESTADOS_PEDIDO_DEFECTO.some((e) => e.valor === "RESERVA_CONFIRMADA")).toBe(true);
    const cfgGuardada = normalizarEstadosPedidosConfig([
      { valor: "PENDIENTE_PAGO", etiqueta: "Pendiente Pago" },
      { valor: "EN_PREPARACION", etiqueta: "En Taller" },
    ]);
    const reserva = cfgGuardada.find((e) => e.valor === "RESERVA_CONFIRMADA");
    expect(reserva?.etiqueta).toBe("Reserva Confirmada");
    expect(esEstadoVisibleEnTaller("RESERVA_CONFIRMADA", cfgGuardada)).toBe(false);
  });
});
