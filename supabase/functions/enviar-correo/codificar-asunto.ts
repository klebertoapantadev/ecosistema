// Codifica el asunto como palabras codificadas RFC 2047 en base64.
//
// Por que no se deja a denomailer: su `quotedPrintableEncodeInline` mete el
// asunto entero en un solo `=?utf-8?Q?...?=`, deja los espacios sin codificar
// y lo corta cada 74 caracteres con el salto blando del CUERPO (`=\r\n`). Con
// un asunto largo y con tildes o emojis ("🌸 ¡Venta Realizada! (Tranqi): ...")
// la palabra codificada queda rota y el cliente de correo muestra el texto
// crudo: "=c2=a1Venta Realizada! ... $230.=".
//
// Cada palabra lleva como mucho 45 bytes de UTF-8 (60 caracteres en base64,
// 72 con el envoltorio; el tope de la norma es 75) y nunca parte un caracter
// multibyte, porque cada palabra debe decodificar por si sola.
//
// El espacio inicial es deliberado: denomailer vuelve a codificar todo asunto
// que empiece por "=?", y un espacio tras "Subject:" no cambia lo que se ve.

const BYTES_POR_PALABRA = 45;

function base64(bytes: Uint8Array): string {
  let binario = "";
  for (const b of bytes) binario += String.fromCharCode(b);
  return btoa(binario);
}

export function codificarAsunto(asunto: string): string {
  // Solo ASCII imprimible: se manda tal cual, como hasta ahora.
  if (/^[\x20-\x7e]*$/.test(asunto)) return asunto;

  const codificador = new TextEncoder();
  const palabras: string[] = [];
  let trozo: number[] = [];

  // Array.from recorre por punto de codigo: un emoji no se parte en dos.
  for (const caracter of Array.from(asunto.replace(/[\r\n]+/g, " "))) {
    const bytes = codificador.encode(caracter);
    if (trozo.length + bytes.length > BYTES_POR_PALABRA) {
      palabras.push(`=?UTF-8?B?${base64(Uint8Array.from(trozo))}?=`);
      trozo = [];
    }
    trozo.push(...bytes);
  }
  if (trozo.length > 0) {
    palabras.push(`=?UTF-8?B?${base64(Uint8Array.from(trozo))}?=`);
  }

  // Plegado de cabecera (CRLF + espacio): el espacio entre dos palabras
  // codificadas no forma parte del texto al decodificar.
  return " " + palabras.join("\r\n ");
}
