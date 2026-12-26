import { describe, expect, it } from "vitest";
import {
  construirValoresHorarioGuardar,
  formatearFechaHoraCabeceraPedido,
  formatearHorarioEntregaOrden,
  formatearVentanaExequialDesdeLimite,
  normalizarRangoHorarioExequial,
  resolverEstadoInicialHorario,
} from "./operaciones-taller";

describe("Exequiales: la hora es el límite y la franja es de 30 min antes", () => {
  it("muestra «límite − 30 min - límite»", () => {
    expect(formatearVentanaExequialDesdeLimite("10:00")).toBe("09:30 - 10:00");
    expect(formatearVentanaExequialDesdeLimite("9:15")).toBe("08:45 - 09:15");
    expect(formatearVentanaExequialDesdeLimite("")).toBe("");
    expect(
      formatearHorarioEntregaOrden({ horaEspecifica: "10:00", franjaHoraria: "A) 09:00 - 13:00", esExequiales: true })
    ).toBe("09:30 - 10:00");
    expect(formatearHorarioEntregaOrden({ horaEspecifica: "Lo antes posible", esExequiales: true })).toBe(
      "Lo antes posible"
    );
  });

  it("los pedidos normales siguen igual (hora de inicio + 1 h)", () => {
    expect(formatearHorarioEntregaOrden({ horaEspecifica: "10:00" })).toBe("10:00 - 11:00");
  });

  it("la cabecera de la tarjeta también muestra la franja", () => {
    const cab = formatearFechaHoraCabeceraPedido({
      fechaEntrega: "2026-12-26",
      horaEspecifica: "13:00",
      esExequiales: true,
      hoyYmd: "2026-12-26",
    });
    expect(cab.texto).toContain("12:30 - 13:00");
    expect(cab.esHoy).toBe(true);
  });

  it("al editar, se muestra la franja y se guarda solo la hora límite", () => {
    const ini = resolverEstadoInicialHorario({ horaEspecifica: "10:00", esExequiales: true });
    expect(ini).toEqual({ modo: "HORA_EXACTA", horaExacta: "09:30 - 10:00" });
    expect(construirValoresHorarioGuardar("HORA_EXACTA", ini.horaExacta, { esExequiales: true })).toEqual({
      franjaHoraria: "A) 09:00 - 13:00",
      horaEspecifica: "10:00",
    });
    expect(construirValoresHorarioGuardar("HORA_EXACTA", "15:30", { esExequiales: true })).toEqual({
      franjaHoraria: "B) 13:00 - 17:00",
      horaEspecifica: "15:30",
    });
    expect(normalizarRangoHorarioExequial("11:00", true)).toBe("10:30 - 11:00");
    expect(normalizarRangoHorarioExequial("11:00", false)).toBe("11:00");
  });
});
