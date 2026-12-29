import { describe, expect, it } from "vitest";
import {
  detectarSolicitudFacturaCliente,
  detectarTipoIdentificacion,
  esMensajeSoloFactura,
  facturaEmitidaVigente,
  facturaPendienteAlCerrarPedido,
  facturacionParaPedido,
  limpiarDatosFacturacionCliente,
  normalizarDatosFacturacionCliente,
  textoFacturaYaEmitida,
  textoMensajeEnlaceFacturacion,
  urlFormularioFacturacion,
  validarDatosFacturacionCliente,
} from "./facturacion-cliente";
import { generarTokenFacturacionServidor, verificarTokenFacturacionServidor } from "./token-orden-firmada";

describe("detectarSolicitudFacturaCliente", () => {
  it("reconoce cómo pidió la factura el cliente del chat 3b173a1f", () => {
    for (const t of [
      "Me ayuda con una factura",
      "Me ayudas con la factura por este medio",
      "Y la factura por favor",
      "No olvide la factura por favor que no me ha llegado aún",
      "Necesito facturar a nombre de mi empresa",
      "¿Emiten factura?",
      "Facturación electrónica porfa",
    ]) {
      expect(detectarSolicitudFacturaCliente(t), t).toBe(true);
    }
  });

  it("no se activa si no la pide o dice que no la necesita", () => {
    for (const t of [
      "Hola, quiero un ramo de rosas",
      "Gracias, ya hice la transferencia",
      "No necesito factura",
      "Sin factura por favor",
      "La factura no hace falta",
      "no quiero la factura, gracias",
      "",
      null,
    ]) {
      expect(detectarSolicitudFacturaCliente(t), String(t)).toBe(false);
    }
  });
});

describe("esMensajeSoloFactura", () => {
  it("responde directo cuando el mensaje solo pide la factura", () => {
    expect(esMensajeSoloFactura("Y la factura por favor")).toBe(true);
    expect(esMensajeSoloFactura("Me ayuda con una factura")).toBe(true);
  });

  it("deja a Carolina si el mensaje trae otra consulta", () => {
    expect(esMensajeSoloFactura("¿Cuánto cuesta el ramo con factura?")).toBe(false);
    expect(esMensajeSoloFactura("Necesito factura y que la entrega sea a las 3")).toBe(false);
    expect(esMensajeSoloFactura("Hola, quiero un arreglo")).toBe(false);
  });
});

describe("datos de facturación", () => {
  const validos = {
    razonSocial: "  Cityfast   S.A. ",
    identificacion: "1792001730001",
    telefono: "0991234567",
    correo: " Compras@Cityfast.EC ",
    direccion: "Av. Amazonas N24 y Colón, Quito",
  };

  it("deduce el tipo de identificación por el número", () => {
    expect(detectarTipoIdentificacion("1792001730001")).toBe("ruc");
    expect(detectarTipoIdentificacion("1710034065")).toBe("cedula");
    expect(detectarTipoIdentificacion("AB123456")).toBe("pasaporte");
  });

  it("acepta un RUC de sociedad válido y limpia los datos", () => {
    expect(validarDatosFacturacionCliente(validos)).toEqual({});
    const limpio = limpiarDatosFacturacionCliente(validos);
    expect(limpio.razonSocial).toBe("Cityfast S.A.");
    expect(limpio.tipoIdentificacion).toBe("ruc");
    expect(limpio.correo).toBe("compras@cityfast.ec");
  });

  it("marca cédula inválida, correo y dirección faltantes", () => {
    const errores = validarDatosFacturacionCliente({
      ...validos,
      identificacion: "1234567890",
      correo: "sin-arroba",
      direccion: "",
    });
    expect(errores.identificacion).toBeTruthy();
    expect(errores.correo).toBeTruthy();
    expect(errores.direccion).toBe("Escriba la dirección para la factura.");
    expect(errores.identificacion).toBe("Revise su cédula: deben ser 10 dígitos válidos.");
  });

  it("lee lo guardado en el pedido (snake_case) igual que en el chat", () => {
    const limpio = { ...limpiarDatosFacturacionCliente(validos), enviadoEn: "2026-12-29T15:00:00.000Z" };
    const guardado = facturacionParaPedido(limpio);
    expect(guardado.origen).toBe("FORMULARIO_CLIENTE");
    expect(normalizarDatosFacturacionCliente(guardado)).toEqual(limpio);
    expect(normalizarDatosFacturacionCliente(limpio)).toEqual(limpio);
    expect(normalizarDatosFacturacionCliente({})).toBeNull();
  });
});

describe("enlace del formulario", () => {
  it("el token firmado vuelve al mismo pedido y rechaza cambios", () => {
    const id = "3b173a1f-0000-4000-8000-000000000001";
    for (const destino of ["PRF", "OTA", "CNV"] as const) {
      const token = generarTokenFacturacionServidor(destino, id);
      expect(token).toBeTruthy();
      expect(verificarTokenFacturacionServidor(String(token))).toEqual({ destino, id });
    }
    const token = String(generarTokenFacturacionServidor("PRF", id));
    const alterado = token.replace(/^prf/, "ota");
    expect(verificarTokenFacturacionServidor(alterado)).toBeNull();
    expect(verificarTokenFacturacionServidor(token.slice(0, -1) + (token.endsWith("a") ? "b" : "a"))).toBeNull();
    expect(verificarTokenFacturacionServidor("basura")).toBeNull();
  });

  it("arma la URL y el mensaje para el cliente", () => {
    const url = urlFormularioFacturacion("https://www.tinkay.net/", "prfabc_123");
    expect(url).toBe("https://www.tinkay.net/factura/prfabc_123");
    const msg = textoMensajeEnlaceFacturacion(url);
    expect(msg).toContain(url);
    expect(msg).toContain("cédula o RUC");
    expect(textoMensajeEnlaceFacturacion(url, { condolencias: true })).not.toContain("😊");
  });
});

describe("factura al entregar y al emitir", () => {
  const datos = {
    razonSocial: "Cityfast S.A.",
    tipoIdentificacion: "ruc" as const,
    identificacion: "1792001730001",
    telefono: "0991234567",
    correo: "administracion@cityfastsa.com",
    direccion: "Tababela",
  };

  it("al confirmar la entrega conserva la factura pendiente con su alerta", () => {
    const r = facturaPendienteAlCerrarPedido({ facturaSolicitada: true, datosFacturacion: datos, producto: "Abanico L" });
    expect(r.pendiente).toBe(true);
    expect(r.conservar).toMatchObject({
      facturaSolicitada: true,
      alertaAtencionHumanaTipo: "FACTURA_PENDIENTE",
      alertaAtencionHumanaRevisada: false,
    });
    expect(String(r.conservar.alertaAtencionHumanaMotivo)).toContain("falta emitir");
    expect(r.conservar).not.toHaveProperty("producto");
  });

  it("si pidió factura y no llenó datos, la alerta recuerda enviarle el enlace", () => {
    const r = facturaPendienteAlCerrarPedido({ facturaSolicitada: true });
    expect(String(r.conservar.alertaAtencionHumanaMotivo)).toContain("/Factura");
  });

  it("sin factura pedida, o ya emitida, no conserva nada", () => {
    expect(facturaPendienteAlCerrarPedido({}).pendiente).toBe(false);
    expect(
      facturaPendienteAlCerrarPedido({
        facturaSolicitada: true,
        facturaEmitida: { numero: "001-001-000000123", emitidaEn: "2026-12-29T10:00:00Z" },
      }).pendiente
    ).toBe(false);
  });

  it("una factura emitida vale para este chat solo 15 días", () => {
    const ahora = new Date("2026-12-29T12:00:00Z");
    expect(facturaEmitidaVigente({ numero: "001-001-000000123", emitidaEn: "2026-12-28T12:00:00Z" }, ahora)).toEqual({
      numero: "001-001-000000123",
    });
    expect(facturaEmitidaVigente({ numero: "x", emitidaEn: "2026-11-01T12:00:00Z" }, ahora)).toBeNull();
    expect(facturaEmitidaVigente(null, ahora)).toBeNull();
    expect(textoFacturaYaEmitida("001-001-000000123")).toContain("N° 001-001-000000123");
  });
});
