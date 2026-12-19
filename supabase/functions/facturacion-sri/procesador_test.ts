// Máquina de estados del worker con dobles: sin red, sin base y sin Storage.
// El XML se genera y se firma de verdad con un .p12 de prueba.
import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1.0.13";
import { encodeBase64 } from "jsr:@std/encoding@1.0.10/base64";
import { generarClaveAcceso } from "../_compartido/sri/clave-acceso.ts";
import type { RespuestaAutorizacion, RespuestaRecepcion } from "../_compartido/sri/comprobante.ts";
import { crearP12 } from "../_compartido/sri/pruebas/certificado-prueba.ts";
import { SriNoDisponible } from "../_compartido/sri/soap.ts";
import {
  type Dependencias,
  type FilaAutorizada,
  type ItemCola,
  MENSAJE_SIMULACION,
  mensajeCorreo,
  Procesador,
} from "./procesador.ts";

const AHORA = new Date("2026-11-08T15:00:00Z");
const p12 = crearP12({ desde: AHORA });
const RUC = "0993381762001";

function item(parcial: Partial<ItemCola["comprobante"]> = {}, total = 10): ItemCola {
  const numero = parcial.cmp_numero ?? 7;
  const ambiente = parcial.cmp_ambiente ?? 1;
  return {
    comprobante: {
      cmp_id: "c-1",
      cmp_negocio: "tranqi",
      cmp_tipo: "01",
      cmp_estado: "PENDIENTE",
      cmp_ambiente: ambiente,
      cmp_establecimiento: "001",
      cmp_punto_emision: "001",
      cmp_numero: numero,
      cmp_clave_acceso: generarClaveAcceso({
        fechaEmision: "2026-11-08", tipo: "01", ruc: RUC, ambiente,
        establecimiento: "001", puntoEmision: "001", numero, codigoNumerico: "12345678",
      }),
      cmp_fecha_emision: "2026-11-08",
      cmp_comprador: {
        tipo_identificacion: "05", identificacion: "1710034065", razon_social: "Maria Perez",
        direccion: null, correo: "maria@ejemplo.com", telefono: null,
      },
      cmp_formas_pago: [{ forma_pago: "19", total: null }],
      cmp_info_adicional: [],
      cmp_motivo: null,
      cmp_intentos: 0,
      cmp_emitido_en: "2026-11-08T14:59:00Z",
      ...parcial,
    },
    lineas: [{
      lin_orden: 1, lin_codigo: "PLAN", lin_codigo_auxiliar: null, lin_descripcion: "Plan mensual",
      lin_cantidad: "1", lin_precio_unitario: String(total), lin_descuento: "0", lin_codigo_iva: "4", lin_detalle_linea: [],
    }],
    emisor: {
      emi_ruc: RUC, emi_razon_social: "TRANQI S.A.S.", emi_nombre_comercial: "Tranqi",
      emi_direccion_matriz: "Quito", emi_direccion_establecimiento: null, emi_obligado_contabilidad: true,
      emi_contribuyente_especial: null, emi_agente_retencion: null, emi_regimen: "GENERAL",
      emi_certificado_id: "cert-1", emi_correo_copia: null,
    },
    modifica: null,
  };
}

const recibida: RespuestaRecepcion = { estado: "RECIBIDA", mensajes: [] };
const autorizado = (clave: string): RespuestaAutorizacion => ({
  autorizaciones: [{
    estado: "AUTORIZADO", numeroAutorizacion: clave, fechaAutorizacion: "2026-11-08T10:00:05-05:00",
    ambiente: "PRUEBAS", comprobanteXml: '<?xml version="1.0" encoding="UTF-8"?><factura id="comprobante"/>', mensajes: [],
  }],
});

interface Registro {
  resultados: { id: string; cambios: Record<string, unknown>; evento?: string }[];
  correos: { enviado: boolean; detalle: Record<string, unknown> }[];
  mensajes: { para: string; asunto: string; adjuntos: string[] }[];
  subidas: string[];
  enviados: string[];
  consultas: number;
}

function dobles(opciones: {
  recepcion?: () => Promise<RespuestaRecepcion>;
  autorizacion?: (clave: string) => Promise<RespuestaAutorizacion>;
  subir?: () => Promise<void>;
  smtp?: boolean;
  smtpFalla?: string;
  autorizado?: FilaAutorizada | null;
  permitirProduccion?: boolean;
  simulacion?: boolean;
} = {}): { dep: Dependencias; r: Registro } {
  const r: Registro = { resultados: [], correos: [], mensajes: [], subidas: [], enviados: [], consultas: 0 };
  const dep: Dependencias = {
    tomarLote: () => Promise.resolve([]),
    registrarResultado: (id, cambios, evento) => {
      r.resultados.push({ id, cambios, evento });
      return Promise.resolve();
    },
    registrarCorreo: (_id, enviado, detalle) => {
      r.correos.push({ enviado, detalle });
      return Promise.resolve();
    },
    obtenerCertificado: () => Promise.resolve({ p12Base64: encodeBase64(p12.bytes), clave: "clave secreta" }),
    subir: async (ruta) => {
      await (opciones.subir?.() ?? Promise.resolve());
      r.subidas.push(ruta);
    },
    enviarCorreo: (_negocio, correo) => {
      r.mensajes.push({ para: correo.para, asunto: correo.asunto, adjuntos: correo.adjuntos.map((a) => a.nombre) });
      if (opciones.smtpFalla) return Promise.reject(new Error(opciones.smtpFalla));
      return Promise.resolve(opciones.smtp === false ? "sin_smtp" : "enviado");
    },
    leerAutorizado: () => Promise.resolve(opciones.autorizado ?? null),
    descargar: (ruta) => Promise.resolve(new TextEncoder().encode(ruta)),
    recepcion: (_ambiente, xml) => {
      r.enviados.push(xml);
      return opciones.recepcion?.() ?? Promise.resolve(recibida);
    },
    autorizacion: (_ambiente, clave) => {
      r.consultas++;
      return opciones.autorizacion?.(clave) ?? Promise.resolve(autorizado(clave));
    },
    ahora: () => AHORA,
    esperar: () => Promise.resolve(),
    permitirProduccion: opciones.permitirProduccion ?? false,
    simulacion: opciones.simulacion ?? false,
  };
  return { dep, r };
}

const estados = (r: Registro) => r.resultados.map((x) => x.cambios.estado ?? "(igual)");

Deno.test("procesador: PENDIENTE → RECIBIDO → AUTORIZADO con XML, RIDE y correo", async () => {
  const { dep, r } = dobles();
  const it = item();
  await new Procesador(dep).procesar(it);
  assertEquals(estados(r), ["RECIBIDO", "AUTORIZADO"]);
  assertEquals(r.resultados[0].cambios.importe_total, "11.50");
  assertEquals(r.resultados[0].cambios.formas_pago, [{ forma_pago: "19", total: "11.50", plazo: null, unidad_tiempo: null }]);
  assertStringIncludes(r.enviados[0], "</ds:Signature></factura>");
  assertStringIncludes(r.enviados[0], `<claveAcceso>${it.comprobante.cmp_clave_acceso}</claveAcceso>`);
  assertEquals(r.subidas, [
    `tranqi/1/2026/${it.comprobante.cmp_clave_acceso}.xml`,
    `tranqi/1/2026/${it.comprobante.cmp_clave_acceso}.pdf`,
  ]);
  assertEquals(r.resultados[1].cambios.xml_ruta, r.subidas[0]);
  assertEquals(r.correos, [{ enviado: true, detalle: { para: "maria@ejemplo.com", resultado: "enviado" } }]);
});

Deno.test("procesador: DEVUELTA del SRI → DEVUELTO con sus mensajes", async () => {
  const mensajes = [{ identificador: "35", mensaje: "ARCHIVO NO CUMPLE ESTRUCTURA XML", informacionAdicional: null, tipo: "ERROR" }];
  const { dep, r } = dobles({ recepcion: () => Promise.resolve({ estado: "DEVUELTA", mensajes }) });
  await new Procesador(dep).procesar(item());
  assertEquals(estados(r), ["DEVUELTO"]);
  assertEquals(r.resultados[0].cambios.mensajes_sri, mensajes);
  assertEquals(r.consultas, 0);
});

Deno.test("procesador: DEVUELTA 43 (clave ya registrada) pasa a consultar la autorización", async () => {
  const { dep, r } = dobles({
    recepcion: () =>
      Promise.resolve({
        estado: "DEVUELTA",
        mensajes: [{ identificador: "43", mensaje: "CLAVE ACCESO REGISTRADA", informacionAdicional: null, tipo: "ERROR" }],
      }),
  });
  await new Procesador(dep).procesar(item());
  assertEquals(estados(r), ["RECIBIDO", "AUTORIZADO"]);
});

Deno.test("procesador: SRI caído → mismo estado, reintento con backoff y un solo evento", async () => {
  const { dep, r } = dobles({ recepcion: () => Promise.reject(new SriNoDisponible("timeout")) });
  await new Procesador(dep).procesar(item());
  assertEquals(r.resultados.length, 1);
  assertEquals(r.resultados[0].cambios.estado, undefined);
  assertEquals(r.resultados[0].cambios.intentos, 1);
  assertEquals(r.resultados[0].cambios.proximo_intento, "2026-11-08T15:00:05.000Z");
  assertEquals(r.resultados[0].evento, "sri_no_disponible");

  const segundo = dobles({ recepcion: () => Promise.reject(new SriNoDisponible("timeout")) });
  await new Procesador(segundo.dep).procesar(item({ cmp_intentos: 3 }));
  assertEquals(segundo.r.resultados[0].cambios.proximo_intento, "2026-11-08T15:05:00.000Z");
  assertEquals(segundo.r.resultados[0].evento, undefined);
});

Deno.test("procesador: sin autorización todavía sigue RECIBIDO; pasadas 48 h, ERROR", async () => {
  const vacio = () => Promise.resolve({ autorizaciones: [] });
  const a = dobles({ autorizacion: vacio });
  await new Procesador(a.dep).procesar(item({ cmp_estado: "RECIBIDO", cmp_intentos: 1 }));
  assertEquals(a.r.resultados[0].cambios.estado, undefined);
  assertEquals(a.r.resultados[0].cambios.intentos, 2);

  const b = dobles({ autorizacion: vacio });
  await new Procesador(b.dep).procesar(item({ cmp_estado: "RECIBIDO", cmp_emitido_en: "2026-11-06T14:00:00Z" }));
  assertEquals(estados(b.r), ["ERROR"]);
});

Deno.test("procesador: NO AUTORIZADO → NO_AUTORIZADO", async () => {
  const mensajes = [{ identificador: "39", mensaje: "FIRMA INVALIDA", informacionAdicional: null, tipo: "ERROR" }];
  const { dep, r } = dobles({
    autorizacion: () =>
      Promise.resolve({
        autorizaciones: [{
          estado: "NO AUTORIZADO", numeroAutorizacion: null, fechaAutorizacion: null, ambiente: "PRUEBAS",
          comprobanteXml: null, mensajes,
        }],
      }),
  });
  await new Procesador(dep).procesar(item({ cmp_estado: "RECIBIDO" }));
  assertEquals(estados(r), ["NO_AUTORIZADO"]);
  assertEquals(r.subidas, []);
});

Deno.test("procesador: consumidor final por encima de 50 USD no se envía", async () => {
  const { dep, r } = dobles();
  await new Procesador(dep).procesar(item({
    cmp_comprador: {
      tipo_identificacion: "07", identificacion: "9999999999999", razon_social: "CONSUMIDOR FINAL",
      direccion: null, correo: null, telefono: null,
    },
  }, 60));
  assertEquals(estados(r), ["ERROR"]);
  assertEquals(r.enviados, []);
});

Deno.test("procesador: ambiente 2 sin permiso del despliegue no llega al SRI", async () => {
  const { dep, r } = dobles({ permitirProduccion: false });
  await new Procesador(dep).procesar(item({ cmp_ambiente: 2 }));
  assertEquals(estados(r), ["ERROR"]);
  assertStringIncludes(String((r.resultados[0].cambios.mensajes_sri as { mensaje: string }[])[0].mensaje), "producción");
  assertEquals(r.enviados, []);
});

Deno.test("procesador: formas de pago que no suman el total → ERROR", async () => {
  const { dep, r } = dobles();
  await new Procesador(dep).procesar(item({ cmp_formas_pago: [{ forma_pago: "19", total: "5.00" }] }));
  assertEquals(estados(r), ["ERROR"]);
  assertEquals(r.enviados, []);
});

Deno.test("procesador: una clave de acceso que no encaja con los datos → ERROR", async () => {
  const { dep, r } = dobles();
  const it = item();
  it.emisor.emi_ruc = "1790012345001";
  await new Procesador(dep).procesar(it);
  assertEquals(estados(r), ["ERROR"]);
});

Deno.test("procesador: si falla Storage tras autorizar, no pasa a ERROR y se reintenta", async () => {
  const { dep, r } = dobles({ subir: () => Promise.reject(new Error("Storage caído")) });
  await new Procesador(dep).procesar(item({ cmp_estado: "RECIBIDO" }));
  assertEquals(estados(r), ["(igual)"]);
  assertEquals(r.resultados[0].evento, "publicacion_pendiente");
  assert(r.resultados[0].cambios.proximo_intento);
});

Deno.test("procesador: sin SMTP el comprobante queda autorizado y se anota el correo pendiente", async () => {
  const { dep, r } = dobles({ smtp: false });
  await new Procesador(dep).procesar(item({ cmp_estado: "RECIBIDO" }));
  assertEquals(estados(r), ["AUTORIZADO"]);
  assertEquals(r.correos[0].enviado, false);
});

// ── Modo simulación (FACTURACION_SIMULACION) ─────────────────────────────────

function sinCertificado(it: ItemCola): ItemCola {
  return { ...it, emisor: { ...it.emisor, emi_certificado_id: null } };
}

Deno.test("simulación: ambiente 1 sin certificado → AUTORIZADO sin firmar ni tocar el SRI", async () => {
  const { dep, r } = dobles({ simulacion: true });
  const it = sinCertificado(item());
  await new Procesador(dep).procesar(it);
  assertEquals(estados(r), ["AUTORIZADO"]);
  assertEquals(r.enviados.length, 0);
  assertEquals(r.consultas, 0);
  const cambios = r.resultados[0].cambios;
  assertEquals(cambios.numero_autorizacion, it.comprobante.cmp_clave_acceso);
  assertEquals(cambios.importe_total, "11.50");
  const mensajes = cambios.mensajes_sri as { identificador: string }[];
  assertEquals(mensajes[0].identificador, MENSAJE_SIMULACION);
  assertEquals(r.subidas.length, 2);
  assert(r.subidas[0].endsWith(".xml") && r.subidas[1].endsWith(".pdf"));
  assertEquals(r.correos[0].enviado, true);
});

Deno.test("simulación: el XML publicado es el comprobante sin firma", async () => {
  let xmlSubido = "";
  const { dep } = dobles({ simulacion: true });
  dep.subir = (ruta, contenido) => {
    if (ruta.endsWith(".xml")) xmlSubido = new TextDecoder().decode(contenido);
    return Promise.resolve();
  };
  await new Procesador(dep).procesar(sinCertificado(item()));
  assertStringIncludes(xmlSubido, "<estado>AUTORIZADO</estado>");
  assertStringIncludes(xmlSubido, "factura");
  assert(!xmlSubido.includes("ds:Signature"), "no debe llevar firma");
});

Deno.test("simulación: nunca en ambiente 2", async () => {
  const { dep, r } = dobles({ simulacion: true, permitirProduccion: true });
  await new Procesador(dep).procesar(sinCertificado(item({ cmp_ambiente: 2 })));
  assertEquals(estados(r), ["ERROR"]);
  assertEquals(r.enviados.length, 0);
  assertEquals(r.subidas.length, 0);
});

Deno.test("simulación: si el emisor ya tiene certificado, firma y envía al SRI de verdad", async () => {
  const { dep, r } = dobles({ simulacion: true });
  await new Procesador(dep).procesar(item());
  assertEquals(estados(r), ["RECIBIDO", "AUTORIZADO"]);
  assertEquals(r.enviados.length, 1);
  const mensajes = r.resultados[1].cambios.mensajes_sri as { identificador: string }[];
  assert(!mensajes.some((m) => m.identificador === MENSAJE_SIMULACION));
});

Deno.test("simulación: apagada, ambiente 1 sin certificado sigue siendo ERROR", async () => {
  const { dep, r } = dobles();
  await new Procesador(dep).procesar(sinCertificado(item()));
  assertEquals(estados(r), ["ERROR"]);
  assertEquals(r.subidas.length, 0);
});

// ── Correo: fallo del SMTP y reenvío ─────────────────────────────────────────

Deno.test("correo: si el SMTP rechaza, el comprobante queda autorizado y se anota el error del servidor", async () => {
  const { dep, r } = dobles({ smtpFalla: "EENVELOPE 554 RCPT TO: 5.7.1 rechazado" });
  await new Procesador(dep).procesar(item({ cmp_estado: "RECIBIDO" }));
  assertEquals(estados(r), ["AUTORIZADO"]);
  assertEquals(r.correos, [{
    enviado: false,
    detalle: { para: "maria@ejemplo.com", error: "EENVELOPE 554 RCPT TO: 5.7.1 rechazado" },
  }]);
});

function autorizada(parcial: Partial<FilaAutorizada> = {}): FilaAutorizada {
  return {
    cmp_id: "c-9",
    cmp_negocio: "tranqi",
    cmp_tipo: "01",
    cmp_estado: "AUTORIZADO",
    cmp_ambiente: 1,
    cmp_establecimiento: "001",
    cmp_punto_emision: "001",
    cmp_numero: 11,
    cmp_clave_acceso: "1812202601179324096500110010010000000114193377411",
    cmp_comprador: { razon_social: "galo <chiriboga>", correo: "galo@ejemplo.com" },
    cmp_mensajes_sri: [],
    cmp_xml_ruta: "tranqi/1/2026/x.xml",
    cmp_ride_ruta: "tranqi/1/2026/x.pdf",
    emisor: { emi_razon_social: "TRANQI S.A.S.", emi_nombre_comercial: "TRANQI", emi_correo_copia: null },
    ...parcial,
  };
}

Deno.test("reenvío: manda XML y RIDE de Storage al comprador y lo anota", async () => {
  const { dep, r } = dobles({ autorizado: autorizada() });
  const resultado = await new Procesador(dep).reenviarCorreo("c-9");
  assertEquals(resultado, "enviado");
  assertEquals(r.mensajes, [{
    para: "galo@ejemplo.com",
    asunto: "Factura electrónica 001-001-000000011 de TRANQI (PRUEBAS)",
    adjuntos: [
      "1812202601179324096500110010010000000114193377411.xml",
      "1812202601179324096500110010010000000114193377411.pdf",
    ],
  }]);
  assertEquals(r.correos, [{ enviado: true, detalle: { para: "galo@ejemplo.com", resultado: "enviado" } }]);
});

Deno.test("reenvío: solo comprobantes AUTORIZADO con XML y RIDE publicados", async () => {
  for (const fila of [null, autorizada({ cmp_estado: "RECIBIDO" }), autorizada({ cmp_ride_ruta: null })]) {
    const { dep, r } = dobles({ autorizado: fila });
    assertEquals(await new Procesador(dep).reenviarCorreo("c-9"), "no_disponible");
    assertEquals(r.mensajes.length, 0);
    assertEquals(r.correos.length, 0);
  }
});

Deno.test("reenvío: sin correo del comprador no envía y lo anota", async () => {
  const { dep, r } = dobles({ autorizado: autorizada({ cmp_comprador: { razon_social: "CONSUMIDOR FINAL", correo: null } }) });
  assertEquals(await new Procesador(dep).reenviarCorreo("c-9"), "sin_correo");
  assertEquals(r.mensajes.length, 0);
  assertEquals(r.correos, [{ enviado: false, detalle: { motivo: "sin_correo_del_comprador" } }]);
});

Deno.test("reenvío: un comprobante simulado se reenvía marcado como simulación", async () => {
  const { dep, r } = dobles({ autorizado: autorizada({ cmp_mensajes_sri: [{ identificador: MENSAJE_SIMULACION }] }) });
  await new Procesador(dep).reenviarCorreo("c-9");
  assertStringIncludes(r.mensajes[0].asunto, "(SIMULACIÓN)");
});

Deno.test("mensajeCorreo: escapa el HTML del comprador y del emisor; producción sin aviso de pruebas", () => {
  const m = mensajeCorreo({
    tipo: "04", numero: "001-001-000000002", emisor: "A&B", comprador: "<script>",
    claveAcceso: "123", ambiente: 2, simulado: false,
  });
  assertEquals(m.asunto, "Nota de crédito electrónica 001-001-000000002 de A&B");
  assertStringIncludes(m.html, "&lt;script&gt;");
  assertStringIncludes(m.html, "A&amp;B");
  assert(!m.html.includes("pruebas"));
});
