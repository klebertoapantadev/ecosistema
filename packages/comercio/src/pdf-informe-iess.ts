import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import {
  UBICACION_FIJA_EXEQUIALES,
  esResponsableEntregaPendiente,
  normalizarImagenesEvidenciaEntrega,
  ordenarEntregasPorFechaHoraAsc,
  type DatosProveedorInformeIess,
  type RegistroEntregaEvidencia,
} from "./operaciones-taller";

export interface OpcionesGenerarPdfInformeIess {
  numeroInforme: string;
  fechaInforme: string;
  fechaInicio: string;
  fechaFin: string;
  datosProveedor: DatosProveedorInformeIess;
  entregas: RegistroEntregaEvidencia[];
  facturaGlobal?: string | null;
  fechaFacturaGlobal?: string | null;
  documentosAdjuntosGlobal?: string | null;
  incluirPortadaResumen?: boolean;
}

function limpiarWinAnsi(texto?: string | null): string {
  if (!texto) return "";
  return String(texto)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "")
    .trim();
}

function formatearFechaCortaEc(isoODate?: string | null, incluirHora = false): string {
  if (!isoODate) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoODate)) {
    const [y, m, d] = isoODate.split("-");
    return `${Number(d)}/${Number(m)}/${y}`;
  }
  const f = new Date(isoODate);
  if (Number.isNaN(f.getTime())) return limpiarWinAnsi(isoODate);
  const base = f.toLocaleDateString("es-EC", {
    timeZone: "America/Guayaquil",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
  if (!incluirHora) return limpiarWinAnsi(base);
  const hora = f.toLocaleTimeString("es-EC", {
    timeZone: "America/Guayaquil",
    hour: "2-digit",
    minute: "2-digit",
  });
  return limpiarWinAnsi(`${base} (${hora})`);
}

interface ImagenCargadaPdf {
  image: PDFImage;
  bytes: Uint8Array;
  urlNorm: string;
}

function normalizarUrlImagen(fuente?: string | null): string {
  if (!fuente) return "";
  const limpia = fuente.trim();
  if (!limpia) return "";
  if (limpia.startsWith("data:")) return limpia.slice(0, 128) + ":" + limpia.length;
  return limpia.split(/[?#]/)[0]!.toLowerCase();
}

function bytesIguales(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Compara visualmente dos imágenes en el navegador usando una miniatura 16×16
 * sobre el 70% superior (ignora la franja inferior donde la app GPS Map Camera
 * puede superponer una marca de agua diferente sobre la misma fotografía).
 */
async function sonImagenesVisualmenteSimilares(
  imgA: ImagenCargadaPdf,
  imgB: ImagenCargadaPdf
): Promise<boolean> {
  if (imgA.urlNorm && imgB.urlNorm && imgA.urlNorm === imgB.urlNorm) return true;
  if (bytesIguales(imgA.bytes, imgB.bytes)) return true;

  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }

  try {
    const cargarHtmlImg = (bytes: Uint8Array): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const ab = bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ) as ArrayBuffer;
        const tipo =
          bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : "image/jpeg";
        const blobUrl = URL.createObjectURL(new Blob([ab], { type: tipo }));
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(blobUrl);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(blobUrl);
          resolve(null);
        };
        img.src = blobUrl;
      });

    const [elA, elB] = await Promise.all([
      cargarHtmlImg(imgA.bytes),
      cargarHtmlImg(imgB.bytes),
    ]);
    if (!elA || !elB || !elA.naturalWidth || !elB.naturalWidth) return false;

    const ratioA = elA.naturalWidth / elA.naturalHeight;
    const ratioB = elB.naturalWidth / elB.naturalHeight;
    if (Math.abs(ratioA - ratioB) / Math.max(ratioA, ratioB) > 0.12) {
      return false;
    }

    const size = 16;
    const extraerFirma = (el: HTMLImageElement): number[] | null => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      // Solo el 70% superior para ignorar marcas de agua GPS al pie.
      const altoRecorte = Math.max(1, Math.floor(el.naturalHeight * 0.7));
      ctx.drawImage(el, 0, 0, el.naturalWidth, altoRecorte, 0, 0, size, size);
      const data = ctx.getImageData(0, 0, size, size).data;
      const grises: number[] = [];
      for (let i = 0; i < data.length; i += 4) {
        grises.push(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!);
      }
      return grises;
    };

    const sigA = extraerFirma(elA);
    const sigB = extraerFirma(elB);
    if (!sigA || !sigB || sigA.length !== sigB.length) return false;

    let diffTotal = 0;
    for (let i = 0; i < sigA.length; i++) {
      diffTotal += Math.abs(sigA[i]! - sigB[i]!);
    }
    const diffPromedio = diffTotal / sigA.length;
    return diffPromedio < 14;
  } catch {
    return false;
  }
}

async function cargarImagenParaPdf(
  pdfDoc: PDFDocument,
  fuente?: string | null
): Promise<ImagenCargadaPdf | null> {
  if (!fuente || !fuente.trim()) return null;
  try {
    let bytes: Uint8Array;
    let mime = "";

    if (fuente.startsWith("data:image/")) {
      const coma = fuente.indexOf(",");
      if (coma < 0) return null;
      const meta = fuente.slice(5, coma).toLowerCase();
      mime = meta.split(";")[0] || "";
      const b64 = fuente.slice(coma + 1);
      if (typeof Buffer !== "undefined") {
        bytes = new Uint8Array(Buffer.from(b64, "base64"));
      } else {
        const bin = atob(b64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      }
    } else {
      let urlFinal = fuente.trim();
      if (urlFinal.startsWith("/") && typeof window === "undefined") {
        const baseSitio = (
          process.env.NEXT_PUBLIC_SITE_URL ||
          (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://tinkay-web.vercel.app")
        ).replace(/\/+$/, "");
        urlFinal = `${baseSitio}${urlFinal}`;
      }
      const res = await fetch(urlFinal);
      if (!res.ok) return null;
      mime = (res.headers.get("content-type") || "").toLowerCase();
      const ab = await res.arrayBuffer();
      bytes = new Uint8Array(ab);
    }

    const image =
      mime.includes("png") || (bytes[0] === 0x89 && bytes[1] === 0x50)
        ? await pdfDoc.embedPng(bytes)
        : await pdfDoc.embedJpg(bytes);
    return { image, bytes, urlNorm: normalizarUrlImagen(fuente) };
  } catch {
    return null;
  }
}

function dibujarFilaCampo(
  page: PDFPage,
  etiqueta: string,
  valor: string,
  y: number,
  fontRegular: PDFFont,
  fontBold: PDFFont,
  xLabel = 65,
  xValor = 230
): number {
  const tam = 10.5;
  page.drawText(limpiarWinAnsi(etiqueta), {
    x: xLabel,
    y,
    size: tam,
    font: fontRegular,
    color: rgb(0.08, 0.08, 0.08),
  });

  const textoValor = limpiarWinAnsi(valor) || "-";
  const maxWidth = 535 - xValor;
  const palabras = textoValor.split(/\s+/);
  const lineas: string[] = [];
  let actual = "";

  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (fontRegular.widthOfTextAtSize(prueba, tam) <= maxWidth) {
      actual = prueba;
    } else {
      if (actual) lineas.push(actual);
      actual = p;
    }
  }
  if (actual) lineas.push(actual);

  let cursorY = y;
  for (let i = 0; i < lineas.length; i++) {
    page.drawText(lineas[i] || "", {
      x: xValor,
      y: cursorY,
      size: tam,
      font: i === 0 ? fontRegular : fontRegular,
      color: rgb(0.05, 0.05, 0.05),
    });
    if (i < lineas.length - 1) {
      cursorY -= 14;
    }
  }

  // Evitar advertencia de parámetro sin uso si se desea resaltar en el futuro
  void fontBold;
  return cursorY - 20;
}

function dibujarEncabezadoTablaResumen(
  page: PDFPage,
  y: number,
  anchoPagina: number,
  fontBold: PDFFont
): number {
  page.drawRectangle({
    x: 55,
    y: y - 6,
    width: anchoPagina - 110,
    height: 20,
    color: rgb(0.18, 0.27, 0.21),
  });
  page.drawText("#", { x: 62, y, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText("Fecha / Hora", {
    x: 84,
    y,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText("Fallecido / Servicio", {
    x: 175,
    y,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText("Sala / Ubicacion", {
    x: 345,
    y,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText("Entregado por", {
    x: 465,
    y,
    size: 8.5,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  return y - 20;
}

/**
 * Genera en memoria (Uint8Array) el PDF oficial "INFORME DE SERVICIO PROVEEDORES"
 * replicando las 5 secciones del formato requerido por Exequiales del IESS,
 * con numeración del informe, carátula resumen paginada y 1 hoja oficial por entrega
 * ordenadas cronológicamente por fecha y hora de entrega.
 */
export async function generarPdfInformeQuincenalIess(
  opciones: OpcionesGenerarPdfInformeIess
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const anchoPagina = 595.28; // A4
  const altoPagina = 841.89;
  const prov = opciones.datosProveedor;
  const tituloDoc = limpiarWinAnsi(prov.tituloInforme || "INFORME DE SERVICIO PROVEEDORES");
  const entregasOrdenadas = ordenarEntregasPorFechaHoraAsc(opciones.entregas);

  // 1. Carátula Resumen (con continuación automática en nuevas páginas si supera 1 hoja)
  if (opciones.incluirPortadaResumen && entregasOrdenadas.length > 0) {
    let paginaResumen = pdfDoc.addPage([anchoPagina, altoPagina]);
    let py = altoPagina - 60;

    paginaResumen.drawText(tituloDoc, {
      x: (anchoPagina - fontBold.widthOfTextAtSize(tituloDoc, 13)) / 2,
      y: py,
      size: 13,
      font: fontBold,
      color: rgb(0.05, 0.05, 0.05),
    });
    py -= 20;

    const subResumen = limpiarWinAnsi(
      `RESUMEN CONSOLIDADO DE ENTREGAS GEORREFERENCIADAS - INFORME N. ${opciones.numeroInforme}`
    );
    paginaResumen.drawText(subResumen, {
      x: (anchoPagina - fontBold.widthOfTextAtSize(subResumen, 10)) / 2,
      y: py,
      size: 10,
      font: fontBold,
      color: rgb(0.25, 0.35, 0.28),
    });
    py -= 30;

    paginaResumen.drawRectangle({
      x: 55,
      y: py - 88,
      width: anchoPagina - 110,
      height: 96,
      color: rgb(0.97, 0.98, 0.97),
      borderColor: rgb(0.82, 0.85, 0.83),
      borderWidth: 1,
    });

    py -= 16;
    paginaResumen.drawText(
      limpiarWinAnsi(`Proveedor: ${prov.razonSocial} (${prov.nombreProveedor}) - RUC: ${prov.ruc}`),
      { x: 68, y: py, size: 9.5, font: fontBold, color: rgb(0.1, 0.1, 0.1) }
    );
    py -= 16;
    const textoFacturaPortada = [
      opciones.facturaGlobal ? `Factura N. ${opciones.facturaGlobal}` : null,
      opciones.fechaFacturaGlobal ? `Fecha: ${formatearFechaCortaEc(opciones.fechaFacturaGlobal)}` : null,
    ]
      .filter(Boolean)
      .join(" | ");
    paginaResumen.drawText(
      limpiarWinAnsi(
        `Periodo Evaluado: Del ${formatearFechaCortaEc(opciones.fechaInicio)} al ${formatearFechaCortaEc(opciones.fechaFin)}${textoFacturaPortada ? `   |   ${textoFacturaPortada}` : ""}`
      ),
      { x: 68, y: py, size: 9.5, font: fontRegular, color: rgb(0.15, 0.15, 0.15) }
    );
    py -= 16;
    paginaResumen.drawText(
      limpiarWinAnsi(
        `Fecha de Emision del Informe: ${formatearFechaCortaEc(opciones.fechaInforme)}   |   Total Servicios Entregados: ${entregasOrdenadas.length}`
      ),
      { x: 68, y: py, size: 9.5, font: fontRegular, color: rgb(0.15, 0.15, 0.15) }
    );
    py -= 16;
    paginaResumen.drawText(
      limpiarWinAnsi(
        `Contacto: ${prov.personaContacto} (${prov.telefono} / ${prov.correoElectronico})`
      ),
      { x: 68, y: py, size: 9, font: fontRegular, color: rgb(0.3, 0.3, 0.3) }
    );
    py -= 36;

    py = dibujarEncabezadoTablaResumen(paginaResumen, py, anchoPagina, fontBold);

    for (let idx = 0; idx < entregasOrdenadas.length; idx++) {
      if (py < 108) {
        paginaResumen = pdfDoc.addPage([anchoPagina, altoPagina]);
        py = altoPagina - 52;
        paginaResumen.drawText(
          limpiarWinAnsi(
            `${tituloDoc} - Continuacion Resumen (${opciones.numeroInforme})`
          ),
          { x: 55, y: py, size: 10, font: fontBold, color: rgb(0.25, 0.35, 0.28) }
        );
        py -= 24;
        py = dibujarEncabezadoTablaResumen(paginaResumen, py, anchoPagina, fontBold);
      }
      const e = entregasOrdenadas[idx]!;
      paginaResumen.drawText(String(idx + 1), { x: 62, y: py, size: 8, font: fontRegular });
      paginaResumen.drawText(formatearFechaCortaEc(e.fechaServicio, true).slice(0, 18), {
        x: 84,
        y: py,
        size: 8,
        font: fontRegular,
      });
      paginaResumen.drawText(limpiarWinAnsi(e.fallecidoDestinatario).slice(0, 32), {
        x: 175,
        y: py,
        size: 8,
        font: fontBold,
      });
      paginaResumen.drawText(limpiarWinAnsi(e.salaServicio || e.ubicacionNombre).slice(0, 22), {
        x: 345,
        y: py,
        size: 8,
        font: fontRegular,
      });
      const entregadorCorto = esResponsableEntregaPendiente(e.entregadorNombre)
        ? "-"
        : limpiarWinAnsi(e.entregadorNombre).slice(0, 15) || "-";
      paginaResumen.drawText(entregadorCorto, {
        x: 465,
        y: py,
        size: 8,
        font: fontRegular,
      });
      paginaResumen.drawLine({
        start: { x: 55, y: py - 4 },
        end: { x: anchoPagina - 55, y: py - 4 },
        thickness: 0.4,
        color: rgb(0.88, 0.9, 0.89),
      });
      py -= 15;
    }

    paginaResumen.drawLine({
      start: { x: 65, y: 78 },
      end: { x: 225, y: 78 },
      thickness: 0.8,
      color: rgb(0.2, 0.2, 0.2),
    });
    paginaResumen.drawText("Firma del Proveedor", { x: 65, y: 64, size: 10, font: fontRegular });

    paginaResumen.drawLine({
      start: { x: 355, y: 78 },
      end: { x: 515, y: 78 },
      thickness: 0.8,
      color: rgb(0.2, 0.2, 0.2),
    });
    paginaResumen.drawText("Firma del responsable", { x: 355, y: 64, size: 10, font: fontRegular });
  }

  // 2. Fichas Oficiales Individuales (1 página por entrega, ordenadas cronológicamente)
  for (let idx = 0; idx < entregasOrdenadas.length; idx++) {
    const entrega = entregasOrdenadas[idx]!;
    const page = pdfDoc.addPage([anchoPagina, altoPagina]);
    let y = altoPagina - 48;

    // Marca superior discreta de numeración de informe y folio
    const metaSup = limpiarWinAnsi(
      `Informe: ${opciones.numeroInforme}  |  Emision: ${formatearFechaCortaEc(opciones.fechaInforme)}  |  Servicio ${idx + 1} de ${entregasOrdenadas.length}`
    );
    page.drawText(metaSup, {
      x: anchoPagina - 65 - fontRegular.widthOfTextAtSize(metaSup, 7.8),
      y: altoPagina - 28,
      size: 7.8,
      font: fontRegular,
      color: rgb(0.45, 0.45, 0.45),
    });

    // Título principal centrado
    const wTitulo = fontBold.widthOfTextAtSize(tituloDoc, 11.5);
    page.drawText(tituloDoc, {
      x: (anchoPagina - wTitulo) / 2,
      y,
      size: 11.5,
      font: fontBold,
      color: rgb(0.03, 0.03, 0.03),
    });
    y -= 24;

    // 1. Información General del Proveedor
    page.drawText("1.    Informacion General del Proveedor", {
      x: 65,
      y,
      size: 10.5,
      font: fontBold,
    });
    y -= 20;

    y = dibujarFilaCampo(page, "Nombre del Proveedor:", prov.nombreProveedor, y, fontRegular, fontBold);
    y = dibujarFilaCampo(page, "Razon Social:", prov.razonSocial, y, fontRegular, fontBold);
    y = dibujarFilaCampo(page, "RUC:", prov.ruc, y, fontRegular, fontBold);
    y = dibujarFilaCampo(page, "Direccion:", prov.direccion, y, fontRegular, fontBold);
    y = dibujarFilaCampo(page, "Telefono:", prov.telefono, y, fontRegular, fontBold);
    y = dibujarFilaCampo(page, "Correo Electronico:", prov.correoElectronico, y, fontRegular, fontBold);
    y = dibujarFilaCampo(page, "Persona de Contacto:", prov.personaContacto, y, fontRegular, fontBold);

    y -= 4;

    // 2. Información del Servicio Brindado
    page.drawText("2.    Informacion del Servicio Brindado", {
      x: 65,
      y,
      size: 10.5,
      font: fontBold,
    });
    y -= 20;

    y = dibujarFilaCampo(
      page,
      "Nombre del Fallecido:",
      entrega.fallecidoDestinatario,
      y,
      fontRegular,
      fontBold
    );
    y = dibujarFilaCampo(
      page,
      "Fecha del Servicio:",
      formatearFechaCortaEc(entrega.fechaServicio, true),
      y,
      fontRegular,
      fontBold
    );
    y = dibujarFilaCampo(
      page,
      "Descripcion del Servicio:",
      entrega.descripcionServicio,
      y,
      fontRegular,
      fontBold
    );
    const ubicacionTexto =
      entrega.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
        ? UBICACION_FIJA_EXEQUIALES
        : entrega.ubicacionNombre || entrega.direccionGps || "";
    const ubicacionConSala = [entrega.salaServicio, ubicacionTexto]
      .map((s) => (s || "").trim())
      .filter(Boolean)
      .join(" - ");

    y = dibujarFilaCampo(
      page,
      "Ubicacion del Servicio:",
      ubicacionConSala || "-",
      y,
      fontRegular,
      fontBold
    );
    y = dibujarFilaCampo(
      page,
      "Coordinador del Servicio:",
      entrega.coordinadorNombre || "-",
      y,
      fontRegular,
      fontBold
    );
    y = dibujarFilaCampo(
      page,
      "Equipo y Recursos Utilizados:",
      entrega.recursosUtilizados || prov.recursosDefecto || "Flores, follaje, bases y oasis",
      y,
      fontRegular,
      fontBold
    );

    y -= 4;

    // 3. Documentación y Evidencia del Servicio
    page.drawText("3.    Documentacion y Evidencia del Servicio", {
      x: 65,
      y,
      size: 10.5,
      font: fontBold,
    });
    y -= 18;

    const refFactura =
      entrega.facturaReferencia || opciones.facturaGlobal || "";
    const fechaFacturaTxt = opciones.fechaFacturaGlobal
      ? ` (Fecha: ${formatearFechaCortaEc(opciones.fechaFacturaGlobal)})`
      : "";
    page.drawText(
      limpiarWinAnsi(
        `Factura o Comprobante de Pago:${refFactura ? `   ${refFactura}${fechaFacturaTxt}` : ""}`
      ),
      { x: 65, y, size: 10.5, font: fontRegular }
    );
    y -= 18;

    page.drawText("Fotografias:", { x: 65, y, size: 10.5, font: fontRegular });
    y -= 10;

    // Bloque de imágenes lado a lado (Foto del arreglo + Mapa GPS)
    const altoCajaFotos = 152;
    const baseFotosY = y - altoCajaFotos;

    const imgsNorm = normalizarImagenesEvidenciaEntrega(entrega);
    const primeraImagen = entrega.fotoUrl || imgsNorm[0]?.url || null;
    const primeraNorm = normalizarUrlImagen(primeraImagen);
    const candidataSegunda =
      entrega.mapaUrl && normalizarUrlImagen(entrega.mapaUrl) !== primeraNorm
        ? entrega.mapaUrl
        : imgsNorm.find((x) => x.url && normalizarUrlImagen(x.url) !== primeraNorm)?.url ||
          null;

    const [imgFotoCargada, imgMapaRaw] = await Promise.all([
      cargarImagenParaPdf(pdfDoc, primeraImagen),
      cargarImagenParaPdf(pdfDoc, candidataSegunda),
    ]);

    const esDuplicada =
      imgFotoCargada && imgMapaRaw
        ? await sonImagenesVisualmenteSimilares(imgFotoCargada, imgMapaRaw)
        : false;
    const imgFoto = imgFotoCargada?.image ?? null;
    const imgMapa = esDuplicada ? null : (imgMapaRaw?.image ?? null);

    const mostrarTarjetaGps =
      !imgMapa && entrega.latitud != null && entrega.longitud != null;

    if (imgFoto) {
      const soloUnaImagen = !imgMapa && !mostrarTarjetaGps;
      const anchoMaxFoto = soloUnaImagen ? 340 : 245;
      const xInicioFoto = soloUnaImagen ? (anchoPagina - anchoMaxFoto) / 2 : 115;
      const dims = imgFoto.scaleToFit(anchoMaxFoto, altoCajaFotos);
      page.drawImage(imgFoto, {
        x: xInicioFoto + (anchoMaxFoto - dims.width) / 2,
        y: baseFotosY + (altoCajaFotos - dims.height) / 2,
        width: dims.width,
        height: dims.height,
      });
    } else {
      page.drawRectangle({
        x: 115,
        y: baseFotosY,
        width: 245,
        height: altoCajaFotos,
        color: rgb(0.95, 0.96, 0.95),
        borderColor: rgb(0.8, 0.82, 0.8),
        borderWidth: 0.8,
      });
      page.drawText("Sin fotografia adjunta", {
        x: 185,
        y: baseFotosY + altoCajaFotos / 2,
        size: 9,
        font: fontRegular,
        color: rgb(0.5, 0.5, 0.5),
      });
    }

    if (imgMapa) {
      const dimsM = imgMapa.scaleToFit(120, altoCajaFotos);
      page.drawImage(imgMapa, {
        x: 368,
        y: baseFotosY + (altoCajaFotos - dimsM.height) / 2,
        width: dimsM.width,
        height: dimsM.height,
      });
    } else if (mostrarTarjetaGps) {
      // Tarjeta visual de respaldo GPS cuando se genera sin imagen estática de mapa
      page.drawRectangle({
        x: 368,
        y: baseFotosY,
        width: 125,
        height: altoCajaFotos,
        color: rgb(0.11, 0.2, 0.27),
        borderColor: rgb(0.2, 0.35, 0.45),
        borderWidth: 1,
      });
      page.drawText("GEORREFERENCIA GPS", {
        x: 378,
        y: baseFotosY + altoCajaFotos - 24,
        size: 8.2,
        font: fontBold,
        color: rgb(0.55, 0.92, 0.75),
      });
      page.drawText(`Lat: ${Number(entrega.latitud).toFixed(6)}`, {
        x: 378,
        y: baseFotosY + altoCajaFotos - 48,
        size: 8.5,
        font: fontRegular,
        color: rgb(1, 1, 1),
      });
      page.drawText(`Lng: ${Number(entrega.longitud).toFixed(6)}`, {
        x: 378,
        y: baseFotosY + altoCajaFotos - 64,
        size: 8.5,
        font: fontRegular,
        color: rgb(1, 1, 1),
      });
      if (entrega.precisionMetros) {
        page.drawText(`Precision: +/-${Math.round(Number(entrega.precisionMetros))} m`, {
          x: 378,
          y: baseFotosY + altoCajaFotos - 82,
          size: 7.8,
          font: fontRegular,
          color: rgb(0.8, 0.86, 0.92),
        });
      }
      if (!esResponsableEntregaPendiente(entrega.entregadorNombre)) {
        page.drawText(limpiarWinAnsi(`Entrega: ${entrega.entregadorNombre}`).slice(0, 22), {
          x: 378,
          y: baseFotosY + 24,
          size: 7.5,
          font: fontRegular,
          color: rgb(0.85, 0.9, 0.95),
        });
      }
    }

    y = baseFotosY - 18;

    const respGpsTxt = esResponsableEntregaPendiente(entrega.entregadorNombre)
      ? ""
      : ` - Entregado por: ${entrega.entregadorNombre}`;
    const textoGpsLinea =
      entrega.latitud != null && entrega.longitud != null
        ? `Lat ${Number(entrega.latitud).toFixed(6)}, Lng ${Number(entrega.longitud).toFixed(6)}${respGpsTxt} (maps.google.com/?q=${Number(entrega.latitud).toFixed(6)},${Number(entrega.longitud).toFixed(6)})`
        : entrega.direccionGps ||
          (esResponsableEntregaPendiente(entrega.entregadorNombre)
            ? UBICACION_FIJA_EXEQUIALES
            : `Registrado por: ${entrega.entregadorNombre}`);

    page.drawText("Ubicacion en tiempo real con GPS (en caso de transportistas):", {
      x: 65,
      y,
      size: 10,
      font: fontRegular,
    });
    y -= 14;
    page.drawText(limpiarWinAnsi(textoGpsLinea).slice(0, 96), {
      x: 65,
      y,
      size: 8.8,
      font: fontRegular,
      color: rgb(0.15, 0.28, 0.45),
    });
    y -= 20;

    // 4. Documentos Adjuntos
    const docsAdj = entrega.documentosAdjuntos || opciones.documentosAdjuntosGlobal || "";
    page.drawText(
      limpiarWinAnsi(`4.    Documentos Adjuntos:${docsAdj ? `   ${docsAdj}` : ""}`),
      {
        x: 65,
        y,
        size: 10.5,
        font: fontBold,
      }
    );
    y -= 20;

    // 5. Firmas de Recepción
    page.drawText("5.    Firmas de Recepcion", {
      x: 65,
      y,
      size: 10.5,
      font: fontBold,
    });

    const yFirma = Math.max(46, y - 56);
    page.drawLine({
      start: { x: 65, y: yFirma + 14 },
      end: { x: 215, y: yFirma + 14 },
      thickness: 0.7,
      color: rgb(0.25, 0.25, 0.25),
    });
    page.drawText("Firma del Proveedor", {
      x: 65,
      y: yFirma,
      size: 10,
      font: fontRegular,
    });

    page.drawLine({
      start: { x: 355, y: yFirma + 14 },
      end: { x: 505, y: yFirma + 14 },
      thickness: 0.7,
      color: rgb(0.25, 0.25, 0.25),
    });
    page.drawText("Firma del responsable", {
      x: 355,
      y: yFirma,
      size: 10,
      font: fontRegular,
    });
  }

  return await pdfDoc.save();
}
