// Partes puras del envío SMTP: sin red.
import { assertEquals, assertInstanceOf } from "jsr:@std/assert@1.0.13";
import { aErrorSmtp, ErrorSmtp, limpiarAsunto, opcionesCorreo, remitente } from "./smtp.ts";

const credenciales = {
  host: "smtp.ejemplo.com",
  puerto: 465,
  seguro: true,
  usuario: "info@ejemplo.com",
  contrasena: "secreta",
  remitente_nombre: "Info Tranqi",
};

Deno.test("remitente: nombre entre comillas, sin caracteres que rompan la cabecera", () => {
  assertEquals(remitente(credenciales), '"Info Tranqi" <info@ejemplo.com>');
  assertEquals(remitente({ ...credenciales, remitente_nombre: 'Mal"o\r\nBcc: x' }), '"Mal o  Bcc: x" <info@ejemplo.com>');
  assertEquals(remitente({ ...credenciales, remitente_nombre: "Nombre\\" }), '"Nombre" <info@ejemplo.com>');
  assertEquals(remitente({ ...credenciales, remitente_nombre: null }), "info@ejemplo.com");
});

Deno.test("limpiarAsunto: una sola línea (sin inyección de cabeceras)", () => {
  assertEquals(limpiarAsunto("Hola\r\nBcc: otro@ejemplo.com ñ"), "Hola Bcc: otro@ejemplo.com ñ");
});

Deno.test("opcionesCorreo: adjuntos en bytes y en base64, copia oculta opcional, sin contraseña", () => {
  const o = opcionesCorreo(credenciales, {
    para: "cliente@ejemplo.com",
    copiaOculta: "copia@ejemplo.com",
    asunto: "Factura electrónica 001-001-000000011",
    html: "<p>Hola</p>",
    adjuntos: [
      { nombre: "f.xml", contenido: new TextEncoder().encode("<a/>"), tipo: "application/xml" },
      { nombre: "f.pdf", contenido: "JVBERi0=", tipo: "application/pdf", base64: true },
    ],
  });
  assertEquals(o.to, "cliente@ejemplo.com");
  assertEquals(o.bcc, "copia@ejemplo.com");
  assertEquals(o.subject, "Factura electrónica 001-001-000000011");
  assertEquals(o.attachments[0].filename, "f.xml");
  assertEquals(new TextDecoder().decode(o.attachments[0].content as Uint8Array), "<a/>");
  assertEquals(o.attachments[1], { filename: "f.pdf", content: "JVBERi0=", contentType: "application/pdf", encoding: "base64" });
  assertEquals(JSON.stringify(o).includes("secreta"), false);
  assertEquals("bcc" in opcionesCorreo(credenciales, { para: "a@b.c", asunto: "x", html: "" }), false);
});

Deno.test("aErrorSmtp: conserva código, orden y respuesta del servidor", () => {
  const e = aErrorSmtp(
    Object.assign(new Error("Can't send mail"), {
      code: "EENVELOPE",
      responseCode: 554,
      command: "RCPT TO",
      response: "554 5.7.1 Relay access denied",
    }),
  );
  assertInstanceOf(e, ErrorSmtp);
  assertEquals(e.message, "EENVELOPE 554 RCPT TO: 554 5.7.1 Relay access denied");
  assertEquals(e.codigo, 554);
  assertEquals(e.orden, "RCPT TO");
  assertEquals(aErrorSmtp(new Error("timeout")).message, "timeout");
});
