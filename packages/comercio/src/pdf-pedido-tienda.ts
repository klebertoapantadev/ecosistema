// Generador isomórfico de PDF A4 para Comprobante de Pedido de Tienda (funciona
// tanto en navegador como en Route Handlers de Next.js). Usa `pdf-lib` puro con
// anotaciones URI clicables reales (/Subtype /Link) para consultar el estado del
// pedido en la tienda y editar la tarjeta personalizada.

import {
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";

export interface ItemComprobantePedidoPdf {
  nombre: string;
  variante?: string | null;
  cantidad: number;
  subtotal: number;
  personalizacionResumen?: string | null;
  dedicatoriaResumen?: string | null;
}

export interface DatosComprobantePedidoPdf {
  negocio?: string;
  codigoOrden: string;
  estadoEtiqueta: string;
  esTransferencia?: boolean;
  creadoEn?: string;
  metodoPagoEtiqueta: string;
  autorizacionPlux?: string | null;
  comprobanteAdjuntoNombre?: string | null;
  nombreCliente?: string | null;
  whatsappCliente?: string | null;
  correoCliente?: string | null;
  modalidadEntregaEtiqueta: string;
  entregaTexto?: string | null;
  destinatarioNombre?: string | null;
  destinatarioTelefono?: string | null;
  direccionEntrega?: string | null;
  referenciaEntrega?: string | null;
  instruccionesEntrega?: string | null;
  envioAnonimo?: boolean;
  fechaEntrega?: string | null;
  horarioEntrega?: string | null;
  items: ItemComprobantePedidoPdf[];
  incluyoObsequio?: boolean;
  nombreObsequio?: string | null;
  subtotalProductos: number;
  costoEnvio?: number;
  recargoHorarioExacto?: number;
  descuento?: number;
  ivaIncluido?: number;
  totalPagado: number;
  urlEstadoPedido?: string | null;
  urlEditarTarjeta?: string | null;
  whatsappTienda?: string | null;
}

/**
 * Normaliza texto para codificación WinAnsi de fuentes estándar de `pdf-lib`,
 * conservando tildes y eñes del español y limpiando emojis fuera de rango.
 */
export function textoSeguroPedidoPdf(entrada: string | number | null | undefined): string {
  const base = String(entrada ?? "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  let salida = "";
  for (let i = 0; i < base.length; i++) {
    const code = base.charCodeAt(i);
    if ((code >= 32 && code <= 126) || (code >= 160 && code <= 255)) {
      salida += base[i];
    }
  }
  return salida.replace(/\s+/g, " ").trim();
}

/**
 * Evita etiquetas duplicadas como `Box (XXXL) (Box (XXXL))` cuando el nombre del
 * producto ya incluye el nombre de la variante o ambos coinciden.
 */
export function formatearNombreProductoConVariante(
  nombre: string | null | undefined,
  variante?: string | null
): string {
  const nom = String(nombre ?? "").trim();
  const vari = String(variante ?? "").trim();
  if (!vari) return nom || "Arreglo floral";
  if (!nom) return vari;
  const normNom = nom.toLowerCase().replace(/\s+/g, " ");
  const normVar = vari.toLowerCase().replace(/\s+/g, " ");
  if (
    normNom === normVar ||
    normNom.includes(normVar) ||
    normVar === "estándar" ||
    normVar === "estandar" ||
    normVar === "única" ||
    normVar === "unica" ||
    normVar === "default"
  ) {
    return nom;
  }
  if (normVar.includes(normNom)) {
    return vari;
  }
  return `${nom} · ${vari}`;
}

function envolverLineas(
  texto: string,
  fuente: PDFFont,
  tamano: number,
  anchoMax: number
): string[] {
  const limpio = textoSeguroPedidoPdf(texto);
  if (!limpio) return [];
  const palabras = limpio.split(" ");
  const lineas: string[] = [];
  let actual = "";

  for (const palabra of palabras) {
    const candidato = actual ? `${actual} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(candidato, tamano) <= anchoMax) {
      actual = candidato;
    } else {
      if (actual) lineas.push(actual);
      // Cortar URLs o tokens muy largos que superen anchoMax
      if (fuente.widthOfTextAtSize(palabra, tamano) > anchoMax) {
        let resto = palabra;
        while (resto.length > 0) {
          let corte = resto.length;
          while (corte > 1 && fuente.widthOfTextAtSize(resto.slice(0, corte), tamano) > anchoMax) {
            corte -= 1;
          }
          lineas.push(resto.slice(0, corte));
          resto = resto.slice(corte);
        }
        actual = "";
      } else {
        actual = palabra;
      }
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

function ajustarTamanoUnaLinea(
  texto: string,
  fuente: PDFFont,
  tamanoInicial: number,
  tamanoMinimo: number,
  anchoMax: number
): number {
  let tam = tamanoInicial;
  while (tam > tamanoMinimo && fuente.widthOfTextAtSize(texto, tam) > anchoMax) {
    tam = Math.round((tam - 0.3) * 10) / 10;
  }
  return Math.max(tamanoMinimo, tam);
}

/**
 * Dibuja un ícono vectorial nítido (54x54 pt) de una tarjeta dedicatoria con
 * corazón, líneas de escritura y un lápiz inclinado escribiendo sobre ella.
 */
function dibujarIconoTarjetaEscribir(
  pagina: PDFPage,
  x0: number,
  y0: number,
  colores: {
    bosque: ReturnType<typeof rgb>;
    rosa: ReturnType<typeof rgb>;
    tinta: ReturnType<typeof rgb>;
  }
): void {
  const tam = 54;
  // Fondo de emblema blanco con borde rosa suave
  pagina.drawRectangle({
    x: x0,
    y: y0,
    width: tam,
    height: tam,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.91, 0.77, 0.82),
    borderWidth: 1,
  });

  // Hoja trasera de la tarjeta (efecto díptico doblado)
  pagina.drawRectangle({
    x: x0 + 7,
    y: y0 + 13,
    width: 28,
    height: 31,
    color: rgb(0.985, 0.925, 0.948),
    borderColor: rgb(0.86, 0.67, 0.74),
    borderWidth: 0.9,
  });

  // Hoja frontal de la tarjeta dedicatoria
  pagina.drawRectangle({
    x: x0 + 10,
    y: y0 + 10,
    width: 28,
    height: 31,
    color: rgb(1, 1, 1),
    borderColor: colores.rosa,
    borderWidth: 1.25,
  });

  // Franja decorativa superior dentro de la tarjeta
  pagina.drawRectangle({
    x: x0 + 10.7,
    y: y0 + 35,
    width: 26.6,
    height: 5.3,
    color: rgb(0.992, 0.937, 0.957),
  });

  // Pequeño corazón centrado en la parte superior de la tarjeta (SVG top-down desde y0 + tam)
  pagina.drawSvgPath(
    "M 24 22.6 C 24 21.1, 21.8 20.6, 21 22 C 20.2 23.3, 21.5 24.9, 24 26.6 C 26.5 24.9, 27.8 23.3, 27 22 C 26.2 20.6, 24 21.1, 24 22.6 Z",
    {
      x: x0,
      y: y0 + tam,
      color: colores.rosa,
    }
  );

  // Tres líneas de texto simulando mensaje dedicatoria
  pagina.drawLine({
    start: { x: x0 + 14.5, y: y0 + 23 },
    end: { x: x0 + 33.5, y: y0 + 23 },
    thickness: 1,
    color: rgb(0.76, 0.71, 0.73),
  });
  pagina.drawLine({
    start: { x: x0 + 14.5, y: y0 + 18.5 },
    end: { x: x0 + 31.5, y: y0 + 18.5 },
    thickness: 1,
    color: rgb(0.76, 0.71, 0.73),
  });
  pagina.drawLine({
    start: { x: x0 + 14.5, y: y0 + 14 },
    end: { x: x0 + 25.5, y: y0 + 14 },
    thickness: 1.15,
    color: colores.rosa,
  });

  // Lápiz inclinado a 45° escribiendo en la última línea (coordenadas SVG top-down desde y0 + tam)
  // Cuerpo principal del lápiz (verde bosque)
  pagina.drawSvgPath("M 29.2 35.2 L 41.9 22.5 L 45.5 26.1 L 32.8 38.8 Z", {
    x: x0,
    y: y0 + tam,
    color: colores.bosque,
  });
  // Virola metálica clara
  pagina.drawSvgPath("M 41.9 22.5 L 43.7 20.7 L 47.3 24.3 L 45.5 26.1 Z", {
    x: x0,
    y: y0 + tam,
    color: rgb(0.84, 0.85, 0.84),
  });
  // Borrador rosa
  pagina.drawSvgPath("M 43.7 20.7 L 46.0 18.4 L 49.6 22.0 L 47.3 24.3 Z", {
    x: x0,
    y: y0 + tam,
    color: colores.rosa,
  });
  // Punta de madera
  pagina.drawSvgPath("M 27.5 40.5 L 29.2 35.2 L 32.8 38.8 Z", {
    x: x0,
    y: y0 + tam,
    color: rgb(0.92, 0.76, 0.5),
  });
  // Mina de grafito tocando la línea de escritura
  pagina.drawSvgPath("M 27.5 40.5 L 28.2 38.2 L 29.8 39.8 Z", {
    x: x0,
    y: y0 + tam,
    color: colores.tinta,
  });
}

/**
 * Dibuja un ícono vectorial nítido (54x54 pt) de seguimiento de pedido en tienda
 * (caja de pedido con listón e insignia de estado verificado).
 */
function dibujarIconoEstadoPedido(
  pagina: PDFPage,
  x0: number,
  y0: number,
  colores: {
    bosque: ReturnType<typeof rgb>;
    fondoVerde: ReturnType<typeof rgb>;
  }
): void {
  const tam = 54;
  pagina.drawRectangle({
    x: x0,
    y: y0,
    width: tam,
    height: tam,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.74, 0.85, 0.77),
    borderWidth: 1,
  });

  // Caja del arreglo / pedido
  pagina.drawRectangle({
    x: x0 + 11,
    y: y0 + 12,
    width: 28,
    height: 22,
    color: colores.fondoVerde,
    borderColor: colores.bosque,
    borderWidth: 1.25,
  });

  // Tapa superior de la caja
  pagina.drawRectangle({
    x: x0 + 9,
    y: y0 + 34,
    width: 32,
    height: 6.5,
    color: colores.bosque,
  });

  // Cinta vertical decorativa
  pagina.drawRectangle({
    x: x0 + 23,
    y: y0 + 12,
    width: 4,
    height: 28.5,
    color: colores.bosque,
  });

  // Insignia circular de verificación en esquina inferior derecha
  pagina.drawCircle({
    x: x0 + 39,
    y: y0 + 15.5,
    size: 8.8,
    color: colores.bosque,
    borderColor: rgb(1, 1, 1),
    borderWidth: 1.6,
  });

  // Check blanco dentro del círculo (SVG top-down desde y0 + tam)
  pagina.drawSvgPath("M 35.3 38.6 L 37.8 41.1 L 42.9 35.8", {
    x: x0,
    y: y0 + tam,
    borderColor: rgb(1, 1, 1),
    borderWidth: 1.8,
  });
}

function agregarAnotacionEnlacePdf(
  doc: PDFDocument,
  pagina: PDFPage,
  rect: [number, number, number, number],
  url: string
): void {
  const urlLimpia = url.trim();
  if (!/^https?:\/\//i.test(urlLimpia)) return;

  // Anotación estándar ISO 32000-1 (/Type /Annot, /Subtype /Link, /F 4, /H /I, /P)
  // para máxima compatibilidad en visores móviles (Android, Xiaomi, Drive, iOS) y escritorio.
  const linkAnnot = doc.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Link"),
    Rect: rect,
    Border: [0, 0, 0],
    F: 4,
    H: PDFName.of("I"),
    P: pagina.ref,
    A: doc.context.obj({
      Type: PDFName.of("Action"),
      S: PDFName.of("URI"),
      URI: PDFString.of(urlLimpia),
    }),
  });
  const linkRef = doc.context.register(linkAnnot);
  const annotsKey = PDFName.of("Annots");
  const existentes = pagina.node.lookup(annotsKey);
  if (existentes && "push" in existentes && typeof (existentes as { push: unknown }).push === "function") {
    (existentes as { push: (v: unknown) => void }).push(linkRef);
  } else {
    pagina.node.set(annotsKey, doc.context.obj([linkRef]));
  }
}

function formatearFechaEmision(iso?: string): string {
  const fecha = iso ? new Date(iso) : new Date();
  if (Number.isNaN(fecha.getTime())) return textoSeguroPedidoPdf(iso || "");
  return fecha.toLocaleString("es-EC", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizarWhatsappUrl(whatsapp?: string | null): string | null {
  const digitos = String(whatsapp ?? "").replace(/\D+/g, "");
  if (digitos.length < 9) return null;
  return `https://wa.me/${digitos}`;
}

export async function generarPdfPedidoTiendaBytes(
  datos: DatosComprobantePedidoPdf
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const anchoPagina = 595.28; // A4
  const altoPagina = 841.89;
  const margenX = 40;
  const anchoUtil = anchoPagina - margenX * 2;

  const colorBosque = rgb(0.176, 0.278, 0.204); // #2D4734
  const colorRosa = rgb(0.761, 0.369, 0.522); // #C25E85
  const colorTinta = rgb(0.122, 0.11, 0.098); // #1F1C19
  const colorGris = rgb(0.341, 0.322, 0.298); // #57524C
  const colorGrisSuave = rgb(0.518, 0.49, 0.455); // #847D74
  const colorBorde = rgb(0.882, 0.863, 0.831); // #E1DCD4
  const colorFondoCrema = rgb(0.98, 0.973, 0.961); // #FAF8F5
  const colorFondoVerde = rgb(0.925, 0.969, 0.941); // #ECF7F0
  const colorFondoAmbar = rgb(0.996, 0.969, 0.89); // #FEF7E3
  const colorTextoAmbar = rgb(0.659, 0.325, 0.035); // #A85309
  const colorFondoRosa = rgb(0.992, 0.957, 0.969); // #FDF4F7

  const neg = (datos.negocio || "tinkay").trim().toLowerCase();
  const nombreMarca =
    neg === "margaritas"
      ? "MARGARITAS FLORISTERÍA"
      : neg === "tinkay"
      ? "TINKAY FLORISTERÍA & EVENTOS"
      : `${neg.toUpperCase()} TIENDA`;

  doc.setTitle(`Comprobante de Pedido ${textoSeguroPedidoPdf(datos.codigoOrden)}`);
  doc.setAuthor(nombreMarca);

  let pagina: PDFPage = doc.addPage([anchoPagina, altoPagina]);
  let y = altoPagina - 40;

  const asegurarEspacio = (necesario: number) => {
    if (y - necesario < 72) {
      pagina = doc.addPage([anchoPagina, altoPagina]);
      y = altoPagina - 46;
    }
  };

  // --- 1. ENCABEZADO BOTÁNICO ---
  pagina.drawRectangle({
    x: 0,
    y: altoPagina - 92,
    width: anchoPagina,
    height: 92,
    color: colorBosque,
  });

  pagina.drawText(textoSeguroPedidoPdf(nombreMarca), {
    x: margenX,
    y: altoPagina - 38,
    size: 15.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  pagina.drawText("COMPROBANTE DE PEDIDO EN LÍNEA", {
    x: margenX,
    y: altoPagina - 56,
    size: 9.2,
    font: fontReg,
    color: rgb(0.88, 0.93, 0.89),
  });

  const emisionTxt = textoSeguroPedidoPdf(`Emitido: ${formatearFechaEmision(datos.creadoEn)}`);
  pagina.drawText(emisionTxt, {
    x: margenX,
    y: altoPagina - 72,
    size: 8.2,
    font: fontReg,
    color: rgb(0.79, 0.86, 0.81),
  });

  const codigoSeguro = textoSeguroPedidoPdf(datos.codigoOrden);
  const anchoCod = fontBold.widthOfTextAtSize(codigoSeguro, 14.5);
  pagina.drawText(codigoSeguro, {
    x: anchoPagina - margenX - anchoCod,
    y: altoPagina - 39,
    size: 14.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // Insignia de estado en el encabezado
  const estadoTxt = textoSeguroPedidoPdf(datos.estadoEtiqueta || (datos.esTransferencia ? "En verificación" : "Confirmado"));
  const anchoBadge = Math.min(200, fontBold.widthOfTextAtSize(estadoTxt, 8.5) + 18);
  const xBadge = anchoPagina - margenX - anchoBadge;
  const yBadge = altoPagina - 70;
  pagina.drawRectangle({
    x: xBadge,
    y: yBadge,
    width: anchoBadge,
    height: 19,
    color: datos.esTransferencia ? colorFondoAmbar : colorFondoVerde,
  });
  pagina.drawText(estadoTxt, {
    x: xBadge + 9,
    y: yBadge + 6,
    size: 8.5,
    font: fontBold,
    color: datos.esTransferencia ? colorTextoAmbar : colorBosque,
  });

  y = altoPagina - 110;

  // --- 2. TARJETA 2 COLUMNAS: CLIENTE/PAGO + ENTREGA ---
  const anchoCol = (anchoUtil - 32) / 2;
  const lineasIzq: Array<{ etiqueta?: string; texto: string; bold?: boolean }> = [];
  if (datos.nombreCliente) {
    lineasIzq.push({ texto: textoSeguroPedidoPdf(datos.nombreCliente), bold: true });
  }
  if (datos.whatsappCliente) {
    lineasIzq.push({ etiqueta: "WhatsApp: ", texto: textoSeguroPedidoPdf(datos.whatsappCliente) });
  }
  if (datos.correoCliente) {
    lineasIzq.push({ etiqueta: "Correo: ", texto: textoSeguroPedidoPdf(datos.correoCliente) });
  }
  lineasIzq.push({ etiqueta: "Pago: ", texto: textoSeguroPedidoPdf(datos.metodoPagoEtiqueta) });
  if (datos.autorizacionPlux) {
    lineasIzq.push({
      etiqueta: "Autorización: ",
      texto: textoSeguroPedidoPdf(datos.autorizacionPlux),
      bold: true,
    });
  }
  if (datos.comprobanteAdjuntoNombre) {
    lineasIzq.push({
      etiqueta: "Recibo: ",
      texto: textoSeguroPedidoPdf(datos.comprobanteAdjuntoNombre),
    });
  }

  const lineasDer: Array<{ etiqueta?: string; texto: string; bold?: boolean }> = [];
  lineasDer.push({
    texto: textoSeguroPedidoPdf(datos.modalidadEntregaEtiqueta || "Entrega programada"),
    bold: true,
  });
  if (datos.fechaEntrega || datos.horarioEntrega) {
    const fechaHor = [datos.fechaEntrega, datos.horarioEntrega].filter(Boolean).join(" · ");
    lineasDer.push({ etiqueta: "Fecha: ", texto: textoSeguroPedidoPdf(fechaHor) });
  } else if (datos.entregaTexto) {
    lineasDer.push({ texto: textoSeguroPedidoPdf(datos.entregaTexto) });
  }
  if (datos.destinatarioNombre) {
    const dest = [datos.destinatarioNombre, datos.destinatarioTelefono].filter(Boolean).join(" · ");
    lineasDer.push({ etiqueta: "Recibe: ", texto: textoSeguroPedidoPdf(dest) });
  }
  if (datos.direccionEntrega) {
    lineasDer.push({ etiqueta: "Dirección: ", texto: textoSeguroPedidoPdf(datos.direccionEntrega) });
  }
  const indicacionesTexto = (datos.instruccionesEntrega || datos.referenciaEntrega || "").trim();
  if (indicacionesTexto) {
    lineasDer.push({ etiqueta: "Indicaciones: ", texto: textoSeguroPedidoPdf(indicacionesTexto) });
  }
  if (typeof datos.envioAnonimo === "boolean") {
    lineasDer.push({
      etiqueta: "Privacidad: ",
      texto: datos.envioAnonimo
        ? "Envío anónimo (no revelar remitente)"
        : "Autoriza indicar remitente",
      bold: datos.envioAnonimo,
    });
  }

  const expandirCol = (lista: typeof lineasIzq): Array<{ texto: string; bold: boolean }> => {
    const out: Array<{ texto: string; bold: boolean }> = [];
    for (const item of lista) {
      const full = `${item.etiqueta || ""}${item.texto}`;
      const wrapped = envolverLineas(full, item.bold ? fontBold : fontReg, 8.6, anchoCol);
      wrapped.forEach((l) => out.push({ texto: l, bold: Boolean(item.bold) }));
    }
    return out;
  };

  const expIzq = expandirCol(lineasIzq);
  const expDer = expandirCol(lineasDer);
  const maxFilasInfo = Math.max(expIzq.length, expDer.length, 3);
  const altoCajaInfo = 32 + maxFilasInfo * 12.5 + 10;

  pagina.drawRectangle({
    x: margenX,
    y: y - altoCajaInfo,
    width: anchoUtil,
    height: altoCajaInfo,
    color: colorFondoCrema,
    borderColor: colorBorde,
    borderWidth: 0.8,
  });

  const colIzqX = margenX + 12;
  const colDerX = margenX + anchoUtil / 2 + 6;
  pagina.drawLine({
    start: { x: margenX + anchoUtil / 2 - 4, y: y - 10 },
    end: { x: margenX + anchoUtil / 2 - 4, y: y - altoCajaInfo + 10 },
    thickness: 0.6,
    color: colorBorde,
  });

  pagina.drawText("CLIENTE Y PAGO", {
    x: colIzqX,
    y: y - 18,
    size: 8.2,
    font: fontBold,
    color: colorBosque,
  });
  pagina.drawText("DATOS DE ENTREGA", {
    x: colDerX,
    y: y - 18,
    size: 8.2,
    font: fontBold,
    color: colorBosque,
  });

  let yColIzq = y - 33;
  for (const linea of expIzq) {
    pagina.drawText(linea.texto, {
      x: colIzqX,
      y: yColIzq,
      size: 8.6,
      font: linea.bold ? fontBold : fontReg,
      color: linea.bold ? colorTinta : colorGris,
    });
    yColIzq -= 12.5;
  }

  let yColDer = y - 33;
  for (const linea of expDer) {
    pagina.drawText(linea.texto, {
      x: colDerX,
      y: yColDer,
      size: 8.6,
      font: linea.bold ? fontBold : fontReg,
      color: linea.bold ? colorTinta : colorGris,
    });
    yColDer -= 12.5;
  }

  y -= altoCajaInfo + 18;

  // --- 3. TABLA DE ARTÍCULOS DEL PEDIDO ---
  pagina.drawText("DETALLE DEL PEDIDO", {
    x: margenX,
    y,
    size: 9,
    font: fontBold,
    color: colorBosque,
  });
  y -= 10;

  // Cabecera de tabla
  pagina.drawRectangle({
    x: margenX,
    y: y - 22,
    width: anchoUtil,
    height: 22,
    color: colorBosque,
  });
  pagina.drawText("CANT.", {
    x: margenX + 10,
    y: y - 14.5,
    size: 8,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  pagina.drawText("PRODUCTO / PERSONALIZACIÓN", {
    x: margenX + 54,
    y: y - 14.5,
    size: 8,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  const txtSub = "SUBTOTAL";
  pagina.drawText(txtSub, {
    x: margenX + anchoUtil - 10 - fontBold.widthOfTextAtSize(txtSub, 8),
    y: y - 14.5,
    size: 8,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  y -= 24;

  const anchoDesc = anchoUtil - 140;

  for (let i = 0; i < datos.items.length; i += 1) {
    const it = datos.items[i];
    if (!it) continue;
    const nombreLimpio = formatearNombreProductoConVariante(it.nombre, it.variante);
    const lineasTitulo = envolverLineas(nombreLimpio, fontBold, 9.2, anchoDesc);
    const lineasExtra: string[] = [];
    if (it.personalizacionResumen) {
      lineasExtra.push(
        ...envolverLineas(`Personalización: ${it.personalizacionResumen}`, fontReg, 8, anchoDesc)
      );
    }
    if (it.dedicatoriaResumen) {
      lineasExtra.push(
        ...envolverLineas(`Tarjeta: ${it.dedicatoriaResumen}`, fontReg, 8, anchoDesc)
      );
    }

    const altoFila = Math.max(24, 12 + lineasTitulo.length * 12 + lineasExtra.length * 10.5);
    asegurarEspacio(altoFila + 8);

    if (i % 2 === 1) {
      pagina.drawRectangle({
        x: margenX,
        y: y - altoFila,
        width: anchoUtil,
        height: altoFila,
        color: colorFondoCrema,
      });
    }

    pagina.drawText(String(it.cantidad), {
      x: margenX + 14,
      y: y - 15,
      size: 9.2,
      font: fontBold,
      color: colorTinta,
    });

    let yLinea = y - 15;
    for (const lt of lineasTitulo) {
      pagina.drawText(lt, {
        x: margenX + 54,
        y: yLinea,
        size: 9.2,
        font: fontBold,
        color: colorTinta,
      });
      yLinea -= 12;
    }
    for (const le of lineasExtra) {
      pagina.drawText(le, {
        x: margenX + 54,
        y: yLinea,
        size: 8,
        font: fontReg,
        color: colorGris,
      });
      yLinea -= 10.5;
    }

    const montoStr = `$${Number(it.subtotal || 0).toFixed(2)}`;
    pagina.drawText(montoStr, {
      x: margenX + anchoUtil - 10 - fontBold.widthOfTextAtSize(montoStr, 9.2),
      y: y - 15,
      size: 9.2,
      font: fontBold,
      color: colorTinta,
    });

    pagina.drawLine({
      start: { x: margenX, y: y - altoFila },
      end: { x: margenX + anchoUtil, y: y - altoFila },
      thickness: 0.5,
      color: colorBorde,
    });

    y -= altoFila;
  }

  if (datos.incluyoObsequio && datos.nombreObsequio) {
    asegurarEspacio(26);
    pagina.drawRectangle({
      x: margenX,
      y: y - 24,
      width: anchoUtil,
      height: 24,
      color: colorFondoVerde,
    });
    pagina.drawText("1", {
      x: margenX + 14,
      y: y - 15,
      size: 8.8,
      font: fontBold,
      color: colorBosque,
    });
    pagina.drawText(
      textoSeguroPedidoPdf(`Obsequio de bienvenida: ${datos.nombreObsequio}`),
      {
        x: margenX + 54,
        y: y - 15,
        size: 8.8,
        font: fontBold,
        color: colorBosque,
      }
    );
    const gratisTxt = "$0.00";
    pagina.drawText(gratisTxt, {
      x: margenX + anchoUtil - 10 - fontBold.widthOfTextAtSize(gratisTxt, 8.8),
      y: y - 15,
      size: 8.8,
      font: fontBold,
      color: colorBosque,
    });
    y -= 24;
  }

  y -= 14;

  // --- 4. DESGLOSE TRANSPARENTE DE TOTALES ---
  const filasTotales: Array<{ etiqueta: string; valor: string; tenue?: boolean }> = [
    { etiqueta: "Subtotal productos:", valor: `$${Number(datos.subtotalProductos || 0).toFixed(2)}` },
  ];

  const envio = Number(datos.costoEnvio || 0);
  if (envio > 0) {
    filasTotales.push({ etiqueta: "Envío / Delivery:", valor: `$${envio.toFixed(2)}` });
  } else if (
    datos.modalidadEntregaEtiqueta &&
    !datos.modalidadEntregaEtiqueta.toLowerCase().includes("retiro")
  ) {
    filasTotales.push({ etiqueta: "Envío / Delivery:", valor: "Gratis ($0.00)", tenue: true });
  }

  const recargoHora = Number(datos.recargoHorarioExacto || 0);
  if (recargoHora > 0) {
    filasTotales.push({ etiqueta: "Horario exacto:", valor: `$${recargoHora.toFixed(2)}` });
  }

  const desc = Number(datos.descuento || 0);
  if (desc > 0) {
    filasTotales.push({ etiqueta: "Descuento:", valor: `-$${desc.toFixed(2)}` });
  }

  const ivaInc = Number(datos.ivaIncluido || 0);
  if (ivaInc > 0) {
    filasTotales.push({
      etiqueta: "IVA incluido (referencial):",
      valor: `$${ivaInc.toFixed(2)}`,
      tenue: true,
    });
  }

  const anchoTot = 248;
  const xTot = margenX + anchoUtil - anchoTot;
  const altoTot = 18 + filasTotales.length * 15 + 32;
  asegurarEspacio(altoTot + 16);

  pagina.drawRectangle({
    x: xTot,
    y: y - altoTot,
    width: anchoTot,
    height: altoTot,
    color: colorFondoCrema,
    borderColor: colorBorde,
    borderWidth: 0.8,
  });

  let yTot = y - 17;
  for (const fila of filasTotales) {
    pagina.drawText(textoSeguroPedidoPdf(fila.etiqueta), {
      x: xTot + 12,
      y: yTot,
      size: fila.tenue ? 8.1 : 8.8,
      font: fontReg,
      color: fila.tenue ? colorGrisSuave : colorGris,
    });
    const wVal = fontReg.widthOfTextAtSize(fila.valor, fila.tenue ? 8.1 : 8.8);
    pagina.drawText(fila.valor, {
      x: xTot + anchoTot - 12 - wVal,
      y: yTot,
      size: fila.tenue ? 8.1 : 8.8,
      font: fila.tenue ? fontReg : fontBold,
      color: fila.tenue ? colorGrisSuave : colorTinta,
    });
    yTot -= 15;
  }

  pagina.drawLine({
    start: { x: xTot + 10, y: yTot + 5 },
    end: { x: xTot + anchoTot - 10, y: yTot + 5 },
    thickness: 0.9,
    color: colorBosque,
  });

  const etiquetaFinal = datos.esTransferencia ? "TOTAL DEL PEDIDO:" : "TOTAL PAGADO:";
  const totalTxt = `$${Number(datos.totalPagado || 0).toFixed(2)} USD`;
  pagina.drawText(etiquetaFinal, {
    x: xTot + 12,
    y: yTot - 12,
    size: 10,
    font: fontBold,
    color: colorBosque,
  });
  pagina.drawText(totalTxt, {
    x: xTot + anchoTot - 12 - fontBold.widthOfTextAtSize(totalTxt, 11),
    y: yTot - 12,
    size: 11,
    font: fontBold,
    color: colorTinta,
  });

  y -= altoTot + 20;

  // --- 5. ACCESOS DIRECTOS CLICABLES (EDITAR TARJETA CON DIBUJO + ESTADO EN TIENDA) ---
  const tieneUrlEstado = Boolean(datos.urlEstadoPedido && /^https?:\/\//i.test(datos.urlEstadoPedido));
  const tieneUrlTarjeta = Boolean(datos.urlEditarTarjeta && /^https?:\/\//i.test(datos.urlEditarTarjeta));

  if (tieneUrlEstado || tieneUrlTarjeta) {
    const tamIcono = 54;
    const xIcono = margenX + 12;
    const xTextoBloque = xIcono + tamIcono + 12;
    const anchoTextoBloque = margenX + anchoUtil - 14 - xTextoBloque;

    const bloques: Array<{
      tipoIcono: "tarjeta" | "estado";
      titulo: string;
      descripcion: string;
      etiquetaBoton: string;
      url: string;
      colorBg: ReturnType<typeof rgb>;
      colorBordeCaja: ReturnType<typeof rgb>;
      colorBoton: ReturnType<typeof rgb>;
      tamUrl: number;
      lineasUrl: string[];
    }> = [];

    if (tieneUrlTarjeta && datos.urlEditarTarjeta) {
      const urlLimpia = textoSeguroPedidoPdf(datos.urlEditarTarjeta);
      const tamUrl = ajustarTamanoUnaLinea(urlLimpia, fontReg, 7.6, 5.8, anchoTextoBloque);
      const lineasUrl =
        fontReg.widthOfTextAtSize(urlLimpia, tamUrl) <= anchoTextoBloque
          ? [urlLimpia]
          : envolverLineas(urlLimpia, fontReg, tamUrl, anchoTextoBloque);
      bloques.push({
        tipoIcono: "tarjeta",
        titulo: "EDITA TU TARJETA DEDICATORIA (GRATIS)",
        descripcion:
          "Toca esta tarjeta o el enlace para escribir tu mensaje y personalizar el diseño:",
        etiquetaBoton: "Escribir o editar tarjeta  ->",
        url: datos.urlEditarTarjeta,
        colorBg: colorFondoRosa,
        colorBordeCaja: rgb(0.91, 0.77, 0.82),
        colorBoton: colorRosa,
        tamUrl,
        lineasUrl,
      });
    }

    if (tieneUrlEstado && datos.urlEstadoPedido) {
      const urlLimpia = textoSeguroPedidoPdf(datos.urlEstadoPedido);
      const tamUrl = ajustarTamanoUnaLinea(urlLimpia, fontReg, 7.6, 5.8, anchoTextoBloque);
      const lineasUrl =
        fontReg.widthOfTextAtSize(urlLimpia, tamUrl) <= anchoTextoBloque
          ? [urlLimpia]
          : envolverLineas(urlLimpia, fontReg, tamUrl, anchoTextoBloque);
      bloques.push({
        tipoIcono: "estado",
        titulo: "CONSULTA EL ESTADO DE TU PEDIDO EN LA TIENDA",
        descripcion:
          "Toca este recuadro o el enlace para ver el avance de preparación y entrega en vivo:",
        etiquetaBoton: "Consultar estado del pedido  ->",
        url: datos.urlEstadoPedido,
        colorBg: colorFondoVerde,
        colorBordeCaja: rgb(0.74, 0.85, 0.77),
        colorBoton: colorBosque,
        tamUrl,
        lineasUrl,
      });
    }

    for (const b of bloques) {
      const altoContenidoTexto = 58 + b.lineasUrl.length * 10 + 12;
      const altoBloque = Math.max(tamIcono + 22, altoContenidoTexto);
      asegurarEspacio(altoBloque + 12);

      const yFondo = y - altoBloque;
      pagina.drawRectangle({
        x: margenX,
        y: yFondo,
        width: anchoUtil,
        height: altoBloque,
        color: b.colorBg,
        borderColor: b.colorBordeCaja,
        borderWidth: 1,
      });

      // Dibujo vectorial centrado verticalmente a la izquierda
      const yIcono = yFondo + (altoBloque - tamIcono) / 2;
      if (b.tipoIcono === "tarjeta") {
        dibujarIconoTarjetaEscribir(pagina, xIcono, yIcono, {
          bosque: colorBosque,
          rosa: colorRosa,
          tinta: colorTinta,
        });
      } else {
        dibujarIconoEstadoPedido(pagina, xIcono, yIcono, {
          bosque: colorBosque,
          fondoVerde: colorFondoVerde,
        });
      }

      pagina.drawText(b.titulo, {
        x: xTextoBloque,
        y: y - 17,
        size: 8.6,
        font: fontBold,
        color: b.colorBoton,
      });

      pagina.drawText(textoSeguroPedidoPdf(b.descripcion), {
        x: xTextoBloque,
        y: y - 30,
        size: 7.9,
        font: fontReg,
        color: colorGris,
      });

      // Botón visual clicable
      const wBtn = Math.max(168, fontBold.widthOfTextAtSize(b.etiquetaBoton, 8.6) + 26);
      const hBtn = 21;
      const yBtn = y - 56;
      pagina.drawRectangle({
        x: xTextoBloque,
        y: yBtn,
        width: wBtn,
        height: hBtn,
        color: b.colorBoton,
      });
      pagina.drawText(b.etiquetaBoton, {
        x: xTextoBloque + 13,
        y: yBtn + 7,
        size: 8.6,
        font: fontBold,
        color: rgb(1, 1, 1),
      });

      // URL visible subrayada (clicable en 1 línea siempre que quepa)
      let yUrl = yBtn - 12;
      for (const lu of b.lineasUrl) {
        const wLinea = fontReg.widthOfTextAtSize(lu, b.tamUrl);
        pagina.drawText(lu, {
          x: xTextoBloque,
          y: yUrl,
          size: b.tamUrl,
          font: fontReg,
          color: b.colorBoton,
        });
        pagina.drawLine({
          start: { x: xTextoBloque, y: yUrl - 1.6 },
          end: { x: xTextoBloque + wLinea, y: yUrl - 1.6 },
          thickness: 0.55,
          color: b.colorBoton,
        });
        yUrl -= 10;
      }

      // Hacer clicable TODO el recuadro (icono + botón + URL) para máxima facilidad en móvil
      agregarAnotacionEnlacePdf(
        doc,
        pagina,
        [margenX, yFondo, margenX + anchoUtil, y],
        b.url
      );

      y -= altoBloque + 10;
    }
  }

  // --- 6. PIE DE PÁGINA ---
  const yPie = 36;
  pagina.drawLine({
    start: { x: margenX, y: yPie + 16 },
    end: { x: margenX + anchoUtil, y: yPie + 16 },
    thickness: 0.6,
    color: colorBorde,
  });

  const waUrl = normalizarWhatsappUrl(datos.whatsappTienda);
  const textoPie = datos.whatsappTienda
    ? `${nombreMarca} · Atención WhatsApp: ${textoSeguroPedidoPdf(datos.whatsappTienda)} · Gracias por tu compra`
    : `${nombreMarca} · Gracias por confiar en nosotros`;
  pagina.drawText(textoSeguroPedidoPdf(textoPie), {
    x: margenX,
    y: yPie + 2,
    size: 7.8,
    font: fontReg,
    color: colorGrisSuave,
  });
  if (waUrl) {
    agregarAnotacionEnlacePdf(
      doc,
      pagina,
      [margenX, yPie - 2, margenX + anchoUtil, yPie + 12],
      waUrl
    );
  }

  // useObjectStreams: false garantiza que las anotaciones /Subtype /Link queden como
  // objetos PDF estándar descomprimidos, legibles por todos los visores móviles (Android/iOS).
  return await doc.save({ useObjectStreams: false });
}
