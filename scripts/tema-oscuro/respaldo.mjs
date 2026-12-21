// Respaldo del tema para navegadores sin light-dark() (Safari < 17.5,
// Chrome < 123, Firefox < 120).
//
//   node scripts/tema-oscuro/respaldo.mjs
//
// Las variables de color de tranqi valen light-dark(claro, oscuro). En un
// navegador que no conoce light-dark() la variable existe pero su valor es
// inválido: var(--cf-ffffff, #FFFFFF) no usa el respaldo y el fondo queda
// transparente, así que asoma el violeta del <body> en todas las pantallas.
// Este script copia cada declaración con light-dark() de globals.css y de
// tema-oscuro.generado.css, con el mismo selector y dentro de las mismas
// @media, pero con el valor claro, bajo @supports not (light-dark). Volver a
// pasarlo tras el codemod o al tocar tokens con light-dark() en globals.css.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "../..");
const require = createRequire(path.join(RAIZ, "apps/tranqi-web/package.json"));
const postcss = createRequire(require.resolve("next/package.json"))("postcss");

const APP = path.join(RAIZ, "apps/tranqi-web/app");
const ENTRADAS = ["globals.css", "tema-oscuro.generado.css"];
const SALIDA = "tema-respaldo.generado.css";

/** Sustituye cada light-dark(a, b) por a, respetando paréntesis anidados. */
function valorClaro(valor) {
  let out = "";
  let i = 0;
  while (i < valor.length) {
    const k = valor.indexOf("light-dark(", i);
    if (k < 0) return out + valor.slice(i);
    out += valor.slice(i, k);
    let j = k + "light-dark(".length;
    let prof = 0;
    let coma = -1;
    for (; j < valor.length; j++) {
      const c = valor[j];
      if (c === "(") prof++;
      else if (c === ")") {
        if (prof === 0) break;
        prof--;
      } else if (c === "," && prof === 0 && coma < 0) coma = j;
    }
    if (coma < 0) throw new Error(`light-dark() sin dos argumentos: ${valor}`);
    out += valorClaro(valor.slice(k + "light-dark(".length, coma).trim());
    i = j + 1;
  }
  return out;
}

const bloques = [];
let total = 0;
for (const nombre of ENTRADAS) {
  const raiz = postcss.parse(readFileSync(path.join(APP, nombre), "utf8"));
  raiz.walkRules((regla) => {
    const decls = [];
    regla.each((n) => {
      if (n.type === "decl" && n.value.includes("light-dark(")) {
        decls.push(`${n.prop}: ${valorClaro(n.value)}${n.important ? " !important" : ""};`);
      }
    });
    if (!decls.length) return;
    total += decls.length;
    const envoltorios = [];
    for (let p = regla.parent; p && p.type !== "root"; p = p.parent) {
      if (p.type === "atrule") envoltorios.unshift(`@${p.name} ${p.params}`);
    }
    let css = `${regla.selector} {\n${decls.map((d) => `  ${d}`).join("\n")}\n}`;
    for (const e of envoltorios.reverse()) css = `${e} {\n${css}\n}`;
    bloques.push(css);
  });
}

const css = `/* GENERADO por scripts/tema-oscuro/respaldo.mjs — no editar a mano.
   Solo actúa en navegadores sin light-dark(): ahí cada color vuelve a su
   valor claro (sin esto el fondo queda transparente y todo se ve violeta).
   ${total} declaraciones. */
@supports not (color: light-dark(#000, #fff)) {
${bloques.join("\n")}
}
`;
writeFileSync(path.join(APP, SALIDA), css);
console.log(`${SALIDA}: ${total} declaraciones en ${bloques.length} reglas`);
