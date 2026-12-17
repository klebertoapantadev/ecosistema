import forge from "node-forge";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Respuestas de las RPC por nombre y registro de lo que escribe la clave de servicio
const rpc = vi.fn();
const actualizarConServicio = vi.fn();

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@eco/supabase/servidor", () => ({
  crearClienteServidor: async () => ({ schema: () => ({ rpc }) }),
  crearClienteAdmin: () => ({
    schema: () => ({
      from: () => ({
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
        update: (valores: unknown) => {
          actualizarConServicio(valores);
          return { eq: async () => ({ error: null }) };
        },
      }),
    }),
  }),
}));

import {
  cambiarAmbienteFacturacionSriAction,
  fijarSecuencialFacturacionSriAction,
  guardarConfiguracionFacturacionSriAction,
  habilitarProduccionFacturacionSriAction,
  obtenerConfiguracionFacturacionSriAction,
  subirCertificadoFirmaSriAction,
} from "./acciones-facturacion-sri";
import { esRucEjemploSri } from "./ride-sri";

const RUC = "1712345678001";
const EMISOR = { emi_ruc: RUC, emi_razon_social: "EMPRESA DE PRUEBA", emi_ambiente: 1 };
const DATOS_EMISOR = {
  ruc: RUC,
  razonSocial: "EMPRESA DE PRUEBA",
  direccionMatriz: "Quito, Ecuador",
  establecimiento: "001",
  puntoEmision: "001",
  obligadoContabilidad: false,
  regimen: "GENERAL" as const,
  emisionAutomatica: false,
  activo: true,
};

function responder(respuestas: Record<string, unknown>) {
  rpc.mockImplementation(async (nombre: string) => ({
    data: respuestas[nombre] ?? { ok: false, error: "No autorizado" },
    error: null,
  }));
}

const par = forge.pki.rsa.generateKeyPair(1024);
const otroPar = forge.pki.rsa.generateKeyPair(1024);

function crearP12(opciones: { cedula: string; claveAjena?: boolean; soloCifrado?: boolean }): File {
  const cert = forge.pki.createCertificate();
  cert.publicKey = par.publicKey;
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 86_400_000);
  cert.validity.notAfter = new Date(Date.now() + 86_400_000 * 365);
  const sujeto = [
    { name: "commonName", value: "PERSONA DE PRUEBA" },
    { type: "2.5.4.5", value: opciones.cedula } as forge.pki.CertificateField,
  ];
  cert.setSubject(sujeto);
  cert.setIssuer(sujeto);
  cert.setExtensions([
    opciones.soloCifrado
      ? { name: "keyUsage", keyEncipherment: true }
      : { name: "keyUsage", digitalSignature: true, nonRepudiation: true },
  ]);
  cert.sign(par.privateKey, forge.md.sha256.create());
  const asn1 = forge.pkcs12.toPkcs12Asn1(
    opciones.claveAjena ? otroPar.privateKey : par.privateKey,
    [cert],
    "clave-de-prueba",
    { algorithm: "3des" },
  );
  const bytes = Buffer.from(forge.asn1.toDer(asn1).getBytes(), "binary");
  return new File([new Uint8Array(bytes)], "firma.p12");
}

function formulario(archivo: File, clave = "clave-de-prueba") {
  const fd = new FormData();
  fd.set("negocio", "tranqi");
  fd.set("clave", clave);
  fd.set("archivo", archivo);
  return fd;
}

beforeEach(() => {
  rpc.mockReset();
  actualizarConServicio.mockReset();
});

describe("Configuración SRI: las RPC son la única autoridad", () => {
  it.each([
    ["guardar emisor", () => guardarConfiguracionFacturacionSriAction("tranqi", DATOS_EMISOR)],
    [
      "fijar secuencial",
      () =>
        fijarSecuencialFacturacionSriAction({
          negocio: "tranqi",
          ambiente: 1,
          tipoComprobante: "01",
          ultimoNumero: 5,
        }),
    ],
    ["cambiar ambiente", () => cambiarAmbienteFacturacionSriAction("tranqi", 2)],
    ["habilitar producción", () => habilitarProduccionFacturacionSriAction("tranqi", true)],
  ])("%s: si la RPC lo rechaza, no escribe nada y devuelve el error", async (_nombre, accion) => {
    responder({});
    expect(await accion()).toMatchObject({ ok: false, error: "No autorizado" });
    expect(actualizarConServicio).not.toHaveBeenCalled();
  });

  it("no devuelve configuración a quien la RPC no autoriza", async () => {
    responder({});
    const estado = await obtenerConfiguracionFacturacionSriAction("tranqi");
    expect(estado).toMatchObject({ ok: false, error: "No autorizado", certificados: [] });
  });

  it("guarda el emisor cuando la RPC lo acepta", async () => {
    responder({
      com_fn_guardar_configuracion_facturacion_sri: { ok: true },
      com_fn_obtener_configuracion_facturacion_sri: { ok: true, emisor: EMISOR },
    });
    const res = await guardarConfiguracionFacturacionSriAction("tranqi", DATOS_EMISOR);
    expect(res).toMatchObject({ ok: true, emisor: { ruc: RUC } });
    expect(actualizarConServicio).toHaveBeenCalledOnce();
  });
});

describe("Carga de la firma .p12", () => {
  const conEmisor = {
    com_fn_obtener_configuracion_facturacion_sri: { ok: true, emisor: EMISOR },
    com_fn_registrar_certificado_sri: { ok: true, certificado_id: "cert-1" },
  };
  const seRegistro = () => rpc.mock.calls.some(([n]) => n === "com_fn_registrar_certificado_sri");

  it("registra una firma válida del titular del RUC", async () => {
    responder(conEmisor);
    const res = await subirCertificadoFirmaSriAction(formulario(crearP12({ cedula: "1712345678" })));
    expect(res).toMatchObject({ ok: true, certificado: { id: "cert-1", titular: "PERSONA DE PRUEBA" } });
  });

  it("exige guardar antes el emisor: sin él la firma quedaría sin asignar", async () => {
    responder({ ...conEmisor, com_fn_obtener_configuracion_facturacion_sri: { ok: true, emisor: null } });
    const res = await subirCertificadoFirmaSriAction(formulario(crearP12({ cedula: "1712345678" })));
    expect(res.ok).toBe(false);
    expect(res.error).toContain("Guarda primero los datos del emisor");
    expect(seRegistro()).toBe(false);
  });

  it.each([
    ["de otra persona", { cedula: "0999999999" }, "no coincide con el RUC"],
    ["sin su clave privada", { cedula: "1712345678", claveAjena: true }, "no incluye la clave privada"],
    ["que no sirve para firmar", { cedula: "1712345678", soloCifrado: true }, "no está habilitado para firma"],
  ])("rechaza un certificado %s", async (_nombre, opciones, mensaje) => {
    responder(conEmisor);
    const res = await subirCertificadoFirmaSriAction(formulario(crearP12(opciones)));
    expect(res.ok).toBe(false);
    expect(res.error).toContain(mensaje);
    expect(seRegistro()).toBe(false);
  });

  it("rechaza una contraseña incorrecta", async () => {
    responder(conEmisor);
    const res = await subirCertificadoFirmaSriAction(
      formulario(crearP12({ cedula: "1712345678" }), "otra"),
    );
    expect(res.error).toContain("contraseña");
    expect(seRegistro()).toBe(false);
  });
});

describe("esRucEjemploSri", () => {
  it("reconoce los RUC sembrados y deja pasar uno real", () => {
    expect(esRucEjemploSri("1790016919001")).toBe(true);
    expect(esRucEjemploSri("1790016935001")).toBe(true);
    expect(esRucEjemploSri(null)).toBe(true);
    expect(esRucEjemploSri(RUC)).toBe(false);
  });
});
