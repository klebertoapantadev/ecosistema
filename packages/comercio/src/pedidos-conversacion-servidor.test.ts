import { describe, expect, it } from "vitest";
import { eliminarPedidosNoPagados, listarPedidosDeConversacion } from "./pedidos-conversacion-servidor";

const CHAT = "4835f807-e7fb-46e3-bc4d-7027341bd28c";

/** Cliente falso: devuelve filas por tabla y registra las actualizaciones. */
function dbFalsa(filas: Record<string, any[]>) {
  const actualizaciones: Array<{ tabla: string; ids: string[] }> = [];
  const consulta = (tabla: string) => {
    let ids: string[] = [];
    let esUpdate = false;
    const q: any = {
      select: () => q,
      eq: () => q,
      is: () => q,
      or: () => q,
      limit: () => q,
      update: () => {
        esUpdate = true;
        return q;
      },
      in: (col: string, valores: string[]) => {
        if (col.endsWith("_id")) ids = valores;
        return q;
      },
      then: (resolve: (v: any) => void) => {
        if (esUpdate) {
          actualizaciones.push({ tabla, ids });
          const col = tabla === "com_orden_taller" ? "ota_id" : "prf_id";
          resolve({ data: ids.map((id) => ({ [col]: id })) });
        } else {
          resolve({ data: filas[tabla] ?? [] });
        }
      },
    };
    return q;
  };
  return {
    actualizaciones,
    db: { schema: () => ({ from: (t: string) => consulta(t) }) },
  };
}

describe("pedidos de un chat al eliminarlo", () => {
  it("elimina solo los no pagados y conserva pagados, convenio y la proforma de una orden pagada", async () => {
    const { db, actualizaciones } = dbFalsa({
      com_proforma: [
        { prf_id: "11111111-1111-1111-1111-111111111111", prf_estado: "PENDIENTE_PAGO", prf_total: 43.75, prf_detalle_proforma: { codigo_orden: "TNK-LNK-0068" } },
        { prf_id: "22222222-2222-2222-2222-222222222222", prf_estado: "RESERVA_CONFIRMADA", prf_total: 43.75, prf_detalle_proforma: { codigo_orden: "PED-261231-7B31" } },
        { prf_id: "33333333-3333-3333-3333-333333333333", prf_estado: "PENDIENTE_PAGO", prf_total: 30, prf_detalle_proforma: { codigo_orden: "TNK-LNK-0070" } },
      ],
      com_orden_taller: [
        { ota_id: "44444444-4444-4444-4444-444444444444", ota_codigo: "TNK-ORD-0060", ota_estado_pago: "PENDIENTE_PAGO", ota_estado_taller: "PENDIENTE_ENVIO" },
        { ota_id: "55555555-5555-5555-5555-555555555555", ota_codigo: "TNK-ORD-0061", ota_estado_pago: "PAGADO", ota_estado_taller: "PENDIENTE_ENVIO", ota_proforma_id: "33333333-3333-3333-3333-333333333333" },
        { ota_id: "66666666-6666-6666-6666-666666666666", ota_codigo: "TNK-ORD-0062", ota_estado_pago: "CONVENIO_IESS", ota_estado_taller: "PENDIENTE_ENVIO" },
        { ota_id: "77777777-7777-7777-7777-777777777777", ota_codigo: "TNK-ORD-0063", ota_estado_pago: "PENDIENTE_PAGO", ota_estado_taller: "EN_PREPARACION" },
      ],
    });

    const pedidos = await listarPedidosDeConversacion(db, "tinkay", CHAT, { codigoPedido: "PED-261231-7B31" });
    const porCodigo = Object.fromEntries(pedidos.map((p) => [p.codigo, p.eliminable]));
    expect(porCodigo).toEqual({
      "TNK-LNK-0068": true,
      "PED-261231-7B31": false,
      "TNK-LNK-0070": false, // enlace de una orden pagada
      "TNK-ORD-0060": true,
      "TNK-ORD-0061": false,
      "TNK-ORD-0062": false,
      "TNK-ORD-0063": false, // ya en taller
    });

    const r = await eliminarPedidosNoPagados(db, pedidos);
    expect(r.eliminados.map((p) => p.codigo).sort()).toEqual(["TNK-LNK-0068", "TNK-ORD-0060"]);
    expect(actualizaciones).toEqual([
      { tabla: "com_orden_taller", ids: ["44444444-4444-4444-4444-444444444444"] },
      { tabla: "com_proforma", ids: ["11111111-1111-1111-1111-111111111111"] },
    ]);
  });

  it("sin chat válido no busca pedidos", async () => {
    const { db } = dbFalsa({});
    expect(await listarPedidosDeConversacion(db, "tinkay", "rt-123", null)).toEqual([]);
  });
});
