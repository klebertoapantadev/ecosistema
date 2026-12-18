import { describe, expect, it } from "vitest";
import { distribuirAbonoFifo, type ItemPendienteCxC, type ResumenDeudorCxC } from "./cuentas-por-cobrar";
import { generarPdfInformeCuentasPorCobrar } from "./pdf-informe-cxc";

describe("Cuentas por Cobrar — distribución FIFO de abonos parciales e informe PDF", () => {
  it("distribuye un abono parcial de $50 sobre una deuda de $100 manteniendo saldo", () => {
    const res = distribuirAbonoFifo([{ id: "ord-1", saldoPendiente: 100 }], 50);
    expect(res.seleccion["ord-1"]).toBe(true);
    expect(res.montos["ord-1"]).toBe("50.00");
    expect(res.totalAplicado).toBe(50);
  });

  it("distribuye un abono parcial entre varias órdenes en orden FIFO con precisión de centavos", () => {
    const res = distribuirAbonoFifo(
      [
        { id: "ord-1", saldoPendiente: 30.25 },
        { id: "ord-2", saldoPendiente: 40.5 },
        { id: "ord-3", saldoPendiente: 50.0 },
      ],
      50.5
    );
    expect(res.seleccion).toEqual({
      "ord-1": true,
      "ord-2": true,
      "ord-3": false,
    });
    expect(res.montos["ord-1"]).toBe("30.25");
    expect(res.montos["ord-2"]).toBe("20.25");
    expect(res.montos["ord-3"]).toBe("50.00");
    expect(res.totalAplicado).toBe(50.5);
  });

  it("genera un documento PDF válido con encabezado e ítems pendientes", async () => {
    const items: ItemPendienteCxC[] = [
      {
        id: "ord-1",
        tipoOrigen: "ORDEN_TALLER",
        deudorClave: "cli:1",
        tipoDeudor: "CLIENTE_CREDITO",
        clienteId: "1",
        convenioCodigo: null,
        deudorNombre: "Cliente Nicolas Custode 2",
        deudorTelefono: "+593960901724",
        etiquetaCredito: "VIP",
        codigo: "TNK-CRD-261201-3338",
        fechaEntrega: "2026-12-01",
        descripcion: "Arreglo en casa de Larisa",
        clasificacionPedido: "DOMICILIO",
        estadoTaller: "ENTREGADO",
        estadoPago: "CREDITO_PARCIAL",
        montoTotal: 100,
        montoPagado: 50,
        saldoPendiente: 50,
        quincenaClave: "2026-12-Q1",
        quincenaEtiqueta: "1ra Quincena Dic 2026",
        ultimaFechaPago: "2026-12-18",
      },
    ];
    const deudores: ResumenDeudorCxC[] = [
      {
        deudorClave: "cli:1",
        tipoDeudor: "CLIENTE_CREDITO",
        clienteId: "1",
        convenioCodigo: null,
        nombre: "Cliente Nicolas Custode 2",
        telefono: "+593960901724",
        etiquetaCredito: "VIP",
        cantidadPendientes: 1,
        saldoPendienteTotal: 50,
        fechaMasAntigua: "2026-12-01",
        fechaMasReciente: "2026-12-01",
        diasAntiguedadMax: 17,
      },
    ];

    const bytes = await generarPdfInformeCuentasPorCobrar({
      negocioNombre: "Tinkay Floristería",
      fechaEmision: "2026-12-18",
      tituloFiltro: "Cartera completa",
      items,
      deudores,
    });
    const cabecera = new TextDecoder().decode(bytes.slice(0, 5));
    expect(cabecera).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(800);
  });
});
