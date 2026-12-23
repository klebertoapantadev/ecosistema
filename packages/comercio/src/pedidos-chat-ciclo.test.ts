import { describe, expect, it } from "vitest";
import {
  autoCompletarDatosVentaDesdeMensajes,
  construirBloquePedidosClienteParaAria,
  construirDatosVentaDesdeOrdenTaller,
  datosVentaTienenPedido,
  detectarConsultaEstadoPedidoCliente,
  estadoPedidoClienteTexto,
  extraerCodigosPedidoDeTexto,
  filtrarMensajesDelPedidoActual,
  nivelEstadoPedidoCliente,
  normalizarPedidosClienteChat,
  type MensajeOmnicanal,
  type PedidoClienteChat,
} from "./omnicanal";
import { buscarPedidosSimilaresEnLista, describirCoincidenciasPedido, evaluarSimilitudPedido } from "./operaciones-taller";

const msg = (origen: string, contenido: string, creadoEn: string, detalle: Record<string, unknown> = {}) =>
  ({ id: creadoEn, conversacionId: "c1", origen, contenido, creadoEn, detalle }) as unknown as MensajeOmnicanal;

describe("estado del pedido para el cliente (estado unificado 0..6)", () => {
  it("mapea cada estado de la orden", () => {
    expect(nivelEstadoPedidoCliente("PENDIENTE_ENVIO")).toBe(0);
    expect(nivelEstadoPedidoCliente("ENVIADO_TALLER")).toBe(1);
    expect(nivelEstadoPedidoCliente("EN_PREPARACION")).toBe(1);
    expect(nivelEstadoPedidoCliente("LISTO_ENTREGA")).toBe(2);
    expect(nivelEstadoPedidoCliente("EN_RUTA")).toBe(3);
    expect(nivelEstadoPedidoCliente("LISTO_ENTREGA", true)).toBe(3);
    expect(nivelEstadoPedidoCliente("ENTREGADO")).toBe(4);
    expect(nivelEstadoPedidoCliente("CONFIRMADO")).toBe(4);
    expect(nivelEstadoPedidoCliente("CERRADO")).toBe(4);
    expect(nivelEstadoPedidoCliente("ANULADO")).toBe(-1);
    expect(estadoPedidoClienteTexto("ENVIADO_TALLER")).toBe("En preparación");
    expect(estadoPedidoClienteTexto("LISTO_ENTREGA")).toBe("Listo en el taller");
    expect(estadoPedidoClienteTexto("EN_RUTA")).toBe("En ruta");
  });

  it("recalcula estado y pendiente aunque la base devuelva los textos anteriores", () => {
    const lista = normalizarPedidosClienteChat([
      { codigo: "PED-261220-AAAA", estadoTaller: "CERRADO", estadoCliente: "Agendado", pendiente: true },
      { codigo: "PED-261223-BBBB", estadoTaller: "EN_RUTA", estadoCliente: "Agendado", pendiente: true },
      { codigo: "PED-261223-CCCC", estadoTaller: "ANULADO", pendiente: false },
    ]);
    expect(lista.map((p) => p.codigo)).toEqual(["PED-261223-BBBB", "PED-261220-AAAA"]);
    expect(lista[0]).toMatchObject({ estadoCliente: "En ruta", pendiente: true });
    expect(lista[1]).toMatchObject({ estadoCliente: "Entregado", pendiente: false });
  });
});

describe("consulta de estado del cliente", () => {
  it("reconoce números de pedido escritos de varias formas", () => {
    expect(extraerCodigosPedidoDeTexto("mi pedido es el ped 261223 c3c7")).toEqual(["PED-261223-C3C7"]);
    expect(extraerCodigosPedidoDeTexto("PED-261223-E2BD y PED261223C3C7")).toEqual([
      "PED-261223-E2BD",
      "PED-261223-C3C7",
    ]);
  });

  it("detecta preguntas por el estado del pedido", () => {
    for (const t of [
      "¿Ya salió mi pedido?",
      "cuál es el estado de mi pedido",
      "Cómo va mi arreglo?",
      "dónde está mi pedido",
      "ya está listo?",
      "ya lo entregaron?",
      "¿PED-261223-C3C7 ya salió?",
    ]) {
      expect(detectarConsultaEstadoPedidoCliente(t), t).toBe(true);
    }
    for (const t of ["quiero un bouquet de rosas", "cuánto cuesta el envío a Cumbayá", "gracias"]) {
      expect(detectarConsultaEstadoPedidoCliente(t), t).toBe(false);
    }
  });

  const pedidos: PedidoClienteChat[] = [
    { codigo: "PED-261223-C3C7", producto: "Bouquet Mix Floral", fechaEntrega: "2026-12-23", estadoTaller: "EN_PREPARACION", pendiente: true },
    { codigo: "PED-261224-E2BD", producto: "Caja de rosas", fechaEntrega: "2026-12-24", estadoTaller: "PENDIENTE_ENVIO", pendiente: true },
  ];

  it("con varios pedidos pendientes pide el número antes de dar el estado", () => {
    const b = construirBloquePedidosClienteParaAria(pedidos, {
      dominioWeb: "https://www.tinkay.net",
      textoCliente: "ya salió mi pedido?",
    });
    expect(b).toContain("2 pedidos pendientes");
    expect(b).toContain("pregúntale en una línea el número de pedido");
    expect(b).toContain("PED-261223-C3C7 · Bouquet Mix Floral");
    expect(b).toContain("Estado: En preparación");
  });

  it("si el cliente da el número, responde solo sobre ese pedido", () => {
    const b = construirBloquePedidosClienteParaAria(pedidos, {
      dominioWeb: "https://www.tinkay.net",
      textoCliente: "cómo va el PED-261224-E2BD?",
    });
    expect(b).toContain("pregunta por PED-261224-E2BD");
    expect(b).not.toContain("pregúntale en una línea");
  });

  it("con un solo pedido pendiente responde directo", () => {
    const b = construirBloquePedidosClienteParaAria([pedidos[0]!], {
      dominioWeb: "https://www.tinkay.net",
      textoCliente: "dónde está mi pedido",
    });
    expect(b).toContain("un solo pedido pendiente (PED-261223-C3C7)");
  });

  it("marca el último pedido enviado desde el chat", () => {
    const b = construirBloquePedidosClienteParaAria(pedidos, {
      dominioWeb: "https://www.tinkay.net",
      codigoPedidoReciente: "PED-261223-C3C7",
    });
    expect(b).toContain("(último pedido hecho en este chat)");
  });
});

describe("ciclo de pedidos del chat", () => {
  const mensajes = [
    msg("CLIENTE", "mi ubicación https://maps.app.goo.gl/Aji41nVE3KczanNx9", "2026-12-23T10:00:00.000Z"),
    msg("NOTA_INTERNA", "🆕 Pedido PED-261223-C3C7 enviado al taller.", "2026-12-23T11:00:00.000Z", {
      tipo_nota: "NUEVO_PEDIDO_CHAT",
    }),
    msg("CLIENTE", "quiero otro arreglo", "2026-12-23T11:05:00.000Z"),
  ];

  it("después de enviar a taller, los mensajes del pedido anterior no llenan los campos", () => {
    const dv = autoCompletarDatosVentaDesdeMensajes(
      { pedidoAnteriorCodigo: "PED-261223-C3C7", pedidoIniciadoEn: "2026-12-23T11:00:00.000Z" },
      mensajes
    );
    expect(dv.ubicacionUrl).toBeUndefined();
    expect(filtrarMensajesDelPedidoActual(mensajes, { pedidoIniciadoEn: "2026-12-23T11:00:00.000Z" })).toHaveLength(2);
  });

  it("sin marca de inicio usa la nota de pedido nuevo", () => {
    expect(filtrarMensajesDelPedidoActual(mensajes, { pedidoAnteriorCodigo: "PED-261223-C3C7" })).toHaveLength(2);
    // Chat con un solo pedido: se usan todos los mensajes
    expect(filtrarMensajesDelPedidoActual(mensajes, {})).toHaveLength(3);
    expect(autoCompletarDatosVentaDesdeMensajes({}, mensajes).ubicacionUrl).toContain("maps.app.goo.gl");
  });

  it("carga un pedido guardado en los campos de venta", () => {
    const dv = construirDatosVentaDesdeOrdenTaller({
      ota_codigo: "PED-261223-E2BD",
      ota_clasificacion_pedido: "FLORISTERIA_OCASIONES",
      ota_producto_resumen: "Bouquet Mix Floral",
      ota_colores: "Rosas rosadas",
      ota_fecha_entrega: "2026-12-23",
      ota_franja_horaria: "C) 17:00 - 20:00",
      ota_ubicacion_entrega: "Entrega 5km · Jose Maria Bidarrue",
      ota_enlace_mapa: "https://www.google.com/maps?q=-0.18,-78.48",
      ota_destinatario_fallecido: "Andrea",
      ota_cliente_solicita: "Kevin",
      ota_dedicatoria: "Feliz cumpleaños\n— Kevin",
      ota_estado_pago: "PAGADO",
      ota_total_usd: 24,
      ota_detalle_orden: {
        destinatario_telefono: "0998086695",
        sector_reparto: "Norte",
        desglose_valores: { precioProductoUsd: 20, costoEnvioUsd: 4 },
      },
    });
    expect(dv).toMatchObject({
      codigoPedido: "PED-261223-E2BD",
      producto: "Bouquet Mix Floral",
      preferenciasDetalle: "Rosas rosadas",
      fechaEntrega: "2026-12-23",
      sector: "Entrega 5km",
      direccionReferencia: "Jose Maria Bidarrue",
      quienRecibe: "Andrea 0998086695",
      dedicatoriaTarjeta: "Feliz cumpleaños",
      firmaTarjeta: "Kevin",
      estadoCobro: "PAGADO",
      precioProducto: 20,
      costoEnvio: 4,
      sectorReparto: "Norte",
    });
    expect(datosVentaTienenPedido(dv)).toBe(true);
    expect(datosVentaTienenPedido({ nombreCliente: "Kevin" })).toBe(false);
  });
});

describe("pedidos parecidos", () => {
  const existente = {
    ordenId: "o1",
    codigo: "PED-261223-E2BD",
    fechaEntrega: "2026-12-23",
    franjaHoraria: "C) 17:00 - 20:00",
    ubicacion: "Entrega 5km · Jose Maria Bidarrue",
    enlaceMapa: "https://www.google.com/maps?q=-0.181234,-78.481234",
    dedicatoria: "Feliz cumpleaños mi amor, te quiero mucho\n— Kevin",
    telefono: "+593 99 111 2222",
    producto: "Bouquet Mix Floral",
  };

  it("misma fecha, hora, ubicación y tarjeta: avisa", () => {
    const r = evaluarSimilitudPedido(
      {
        fechaEntrega: "2026-12-23",
        franjaHoraria: "C) 17:00 - 20:00",
        ubicacion: "Entrega 5km · Jose Maria Bidarrue",
        dedicatoria: "Feliz cumpleaños mi amor, te quiero mucho\n— Kevin",
        telefono: "0991112222",
        producto: "Bouquet Mix Floral (Rosas rosadas)",
      },
      existente
    );
    expect(r.similar).toBe(true);
    expect(r.coincidencias).toEqual(["horario", "ubicacion", "tarjeta", "cliente", "producto"]);
    expect(describirCoincidenciasPedido(["horario", "ubicacion"])).toBe("misma fecha, hora y ubicación");
  });

  it("misma ubicación por coordenadas cercanas y misma hora: avisa", () => {
    const r = evaluarSimilitudPedido(
      {
        fechaEntrega: "2026-12-23",
        franjaHoraria: "C) 17:00 - 20:00",
        enlaceMapa: "https://maps.google.com/?q=-0.18125,-78.48127",
        producto: "Caja de rosas",
      },
      existente
    );
    expect(r.similar).toBe(true);
    expect(r.coincidencias).toContain("ubicacion");
  });

  it("otra fecha u otra hora y otro lugar: no avisa", () => {
    expect(evaluarSimilitudPedido({ ...existente, ordenId: null, fechaEntrega: "2026-12-24" }, existente).similar).toBe(false);
    expect(
      evaluarSimilitudPedido(
        { fechaEntrega: "2026-12-23", franjaHoraria: "A) 09:00 - 13:00", ubicacion: "Cumbayá, calle Pampite", producto: "Caja de rosas" },
        existente
      ).similar
    ).toBe(false);
  });

  it("el mismo cliente, a la misma hora y con el mismo arreglo: avisa", () => {
    const r = evaluarSimilitudPedido(
      { fechaEntrega: "2026-12-23", franjaHoraria: "C) 17:00 - 20:00", telefono: "0991112222", producto: "Bouquet Mix Floral" },
      existente
    );
    expect(r.similar).toBe(true);
  });

  it("no se compara consigo mismo ni con anulados", () => {
    expect(buscarPedidosSimilaresEnLista({ ...existente }, [existente])).toHaveLength(0);
    expect(
      buscarPedidosSimilaresEnLista({ ...existente, ordenId: "nuevo" }, [{ ...existente, estadoTaller: "ANULADO" }])
    ).toHaveLength(0);
    expect(buscarPedidosSimilaresEnLista({ ...existente, ordenId: "nuevo" }, [existente])[0]?.resumen).toBe(
      "PED-261223-E2BD: misma fecha, hora, ubicación, tarjeta, cliente y arreglo"
    );
  });
});
