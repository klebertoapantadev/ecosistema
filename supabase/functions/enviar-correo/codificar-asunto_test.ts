import { assert, assertEquals } from "jsr:@std/assert@1";
import { codificarAsunto } from "./codificar-asunto.ts";

// Decodificador minimo de palabras RFC 2047 en base64, solo para las pruebas.
function decodificar(cabecera: string): string {
  const palabras = cabecera.trim().split(/\r\n /);
  const bytes: number[] = [];
  for (const p of palabras) {
    const m = /^=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=$/.exec(p);
    assert(m, `palabra mal formada: ${p}`);
    assert(p.length <= 75, `palabra de ${p.length} caracteres`);
    // Cada palabra decodifica sola: si partiera un caracter, fatal lanzaria.
    new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)),
    );
    bytes.push(...Array.from(atob(m[1]), (c) => c.charCodeAt(0)));
  }
  return new TextDecoder().decode(Uint8Array.from(bytes));
}

Deno.test("un asunto ASCII sale intacto", () => {
  assertEquals(codificarAsunto("Nueva venta TNK-ORD-0009"), "Nueva venta TNK-ORD-0009");
});

Deno.test("el asunto largo de venta con emoji y tilde vuelve igual", () => {
  const asunto = "🌸 ¡Venta Realizada! (Tranqi): TRQ-PLX-10E54606C061 - $230.00 [PLUX]";
  const cabecera = codificarAsunto(asunto);
  assert(cabecera.startsWith(" =?UTF-8?B?"), "debe empezar por espacio para que denomailer no lo recodifique");
  assert(!cabecera.includes("=\r\n"), "sin saltos blandos de quoted-printable");
  assertEquals(decodificar(cabecera), asunto);
});

Deno.test("no parte caracteres multibyte entre palabras", () => {
  const asunto = "ñ".repeat(40) + "😀".repeat(30) + " notificación";
  assertEquals(decodificar(codificarAsunto(asunto)), asunto);
});

Deno.test("un salto de linea en el asunto no inyecta cabeceras", () => {
  const cabecera = codificarAsunto("Hola\r\nBcc: otro@ejemplo.com ñ");
  assertEquals(decodificar(cabecera), "Hola Bcc: otro@ejemplo.com ñ");
});
