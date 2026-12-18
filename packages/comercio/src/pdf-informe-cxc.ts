import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ItemPendienteCxC, ResumenDeudorCxC } from "./cuentas-por-cobrar";

export interface OpcionesGenerarPdfInformeCxC {
  negocioNombre: string;
  fechaEmision: string;
  tituloFiltro?: string;
  items: ItemPendienteCxC[];
  deudores: ResumenDeudorCxC[];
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

function recortarTextoPdf(texto: string, maxChars: number): string {
  const limpio = limpiarWinAnsi(texto);
  if (limpio.length <= maxChars) return limpio;
  return `${limpio.slice(0, Math.max(3, maxChars - 3))}...`;
}

/**
 * Genera el informe PDF consolidado o individual de valores pendientes en Cuentas por Cobrar.
 */
export async function generarPdfInformeCuentasPorCobrar(
  opciones: OpcionesGenerarPdfInformeCxC
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ancho = 595.28;
  const alto = 841.89;
  const margen = 36;
  const anchoUtil = ancho - margen * 2;

  const colorVerde = rgb(0.184, 0.278, 0.216); // #2F4737
  const colorOscuro = rgb(0.133, 0.118, 0.106); // #221E1B
  const colorGris = rgb(0.341, 0.322, 0.298); // #57524C
  const colorBorde = rgb(0.84, 0.81, 0.77);
  const colorFondoSuave = rgb(0.98, 0.97, 0.96);
  const colorRojo = rgb(0.725, 0.11, 0.11); // #B91C1C
  const colorBlanco = rgb(1, 1, 1);

  const totalPendiente = opciones.items.reduce((acc, it) => acc + (Number(it.saldoPendiente) || 0), 0);
  const totalOriginal = opciones.items.reduce((acc, it) => acc + (Number(it.montoTotal) || 0), 0);
  const totalAbonado = opciones.items.reduce((acc, it) => acc + (Number(it.montoPagado) || 0), 0);

  let page: PDFPage = pdfDoc.addPage([ancho, alto]);
  let y = alto - margen;

  const dibujarEncabezadoPagina = (esPortada: boolean) => {
    const altoBanner = esPortada ? 58 : 34;
    page.drawRectangle({
      x: margen,
      y: y - altoBanner,
      width: anchoUtil,
      height: altoBanner,
      color: colorVerde,
    });
    page.drawText(
      limpiarWinAnsi(
        esPortada
          ? "INFORME DE CUENTAS POR COBRAR - VALORES PENDIENTES"
          : "INFORME DE CUENTAS POR COBRAR (CONTINUACIÓN)"
      ),
      {
        x: margen + 12,
        y: y - (esPortada ? 22 : 21),
        size: esPortada ? 11.5 : 9.5,
        font: fontBold,
        color: colorBlanco,
      }
    );
    if (esPortada) {
      page.drawText(
        limpiarWinAnsi(
          `${opciones.negocioNombre} · Emitido: ${opciones.fechaEmision}${opciones.tituloFiltro ? ` · Filtro: ${opciones.tituloFiltro}` : ""}`
        ),
        {
          x: margen + 12,
          y: y - 41,
          size: 8.5,
          font: fontRegular,
          color: rgb(0.88, 0.94, 0.89),
        }
      );
    }
    y -= altoBanner + 12;
  };

  const asegurarEspacio = (necesario: number) => {
    if (y - necesario < margen + 24) {
      page = pdfDoc.addPage([ancho, alto]);
      y = alto - margen;
      dibujarEncabezadoPagina(false);
    }
  };

  dibujarEncabezadoPagina(true);

  // Tarjetas resumen en portada
  const anchoCaja = (anchoUtil - 18) / 4;
  const kpis = [
    { label: "SALDO PENDIENTE", valor: `$${totalPendiente.toFixed(2)}`, color: colorRojo },
    { label: "VALOR ORIGINAL", valor: `$${totalOriginal.toFixed(2)}`, color: colorOscuro },
    { label: "ABONADO", valor: `$${totalAbonado.toFixed(2)}`, color: colorVerde },
    { label: "ÍTEMS PENDIENTES", valor: String(opciones.items.length), color: colorOscuro },
  ];
  kpis.forEach((k, idx) => {
    const xBox = margen + idx * (anchoCaja + 6);
    page.drawRectangle({
      x: xBox,
      y: y - 44,
      width: anchoCaja,
      height: 44,
      color: colorFondoSuave,
      borderColor: colorBorde,
      borderWidth: 0.75,
    });
    page.drawText(limpiarWinAnsi(k.label), {
      x: xBox + 8,
      y: y - 15,
      size: 6.8,
      font: fontBold,
      color: colorGris,
    });
    page.drawText(limpiarWinAnsi(k.valor), {
      x: xBox + 8,
      y: y - 34,
      size: 12,
      font: fontBold,
      color: k.color,
    });
  });
  y -= 58;

  // Agrupar ítems por deudor
  const mapaGrupos = new Map<
    string,
    { nombre: string; telefono?: string | null; etiqueta?: string | null; items: ItemPendienteCxC[] }
  >();
  for (const d of opciones.deudores) {
    mapaGrupos.set(d.deudorClave, {
      nombre: d.nombre,
      telefono: d.telefono,
      etiqueta: d.etiquetaCredito,
      items: [],
    });
  }
  for (const it of opciones.items) {
    const g = mapaGrupos.get(it.deudorClave) ?? {
      nombre: it.deudorNombre,
      telefono: it.deudorTelefono,
      etiqueta: it.etiquetaCredito,
      items: [],
    };
    g.items.push(it);
    mapaGrupos.set(it.deudorClave, g);
  }

  const gruposConItems = Array.from(mapaGrupos.values()).filter((g) => g.items.length > 0);

  const cols = [
    { label: "Entrega", x: margen + 4, alignRight: false },
    { label: "Código", x: margen + 62, alignRight: false },
    { label: "Detalle / Arreglo", x: margen + 144, alignRight: false },
    { label: "Últ. Pago", x: margen + 318, alignRight: false },
    { label: "Total", x: margen + 408, alignRight: true },
    { label: "Abonado", x: margen + 462, alignRight: true },
    { label: "Saldo", x: margen + anchoUtil - 6, alignRight: true },
  ];

  const dibujarTextoCelda = (
    texto: string,
    x: number,
    yPos: number,
    size: number,
    font: PDFFont,
    color: ReturnType<typeof rgb>,
    alignRight: boolean
  ) => {
    const limpio = limpiarWinAnsi(texto);
    const w = font.widthOfTextAtSize(limpio, size);
    page.drawText(limpio, {
      x: alignRight ? x - w : x,
      y: yPos,
      size,
      font,
      color,
    });
  };

  for (const grupo of gruposConItems) {
    asegurarEspacio(64);
    const subtotalGrupo = grupo.items.reduce((acc, it) => acc + (Number(it.saldoPendiente) || 0), 0);

    // Cabecera de grupo (cliente/convenio)
    page.drawRectangle({
      x: margen,
      y: y - 22,
      width: anchoUtil,
      height: 22,
      color: rgb(0.92, 0.95, 0.92),
      borderColor: colorBorde,
      borderWidth: 0.6,
    });
    const tituloGrupo = `${grupo.nombre}${grupo.etiqueta ? ` (${grupo.etiqueta})` : ""}${grupo.telefono ? ` · ${grupo.telefono}` : ""}`;
    dibujarTextoCelda(recortarTextoPdf(tituloGrupo, 66), margen + 8, y - 14.5, 8.8, fontBold, colorOscuro, false);
    dibujarTextoCelda(
      `Pendiente: $${subtotalGrupo.toFixed(2)}`,
      margen + anchoUtil - 8,
      y - 14.5,
      8.8,
      fontBold,
      colorRojo,
      true
    );
    y -= 24;

    // Cabecera tabla
    page.drawRectangle({
      x: margen,
      y: y - 17,
      width: anchoUtil,
      height: 17,
      color: colorFondoSuave,
      borderColor: colorBorde,
      borderWidth: 0.5,
    });
    for (const c of cols) {
      dibujarTextoCelda(c.label, c.x, y - 11.5, 7.2, fontBold, colorGris, c.alignRight);
    }
    y -= 17;

    const ordenados = [...grupo.items].sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));
    for (const it of ordenados) {
      asegurarEspacio(20);
      page.drawRectangle({
        x: margen,
        y: y - 18,
        width: anchoUtil,
        height: 18,
        borderColor: rgb(0.91, 0.89, 0.86),
        borderWidth: 0.4,
      });
      dibujarTextoCelda(it.fechaEntrega, cols[0]!.x, y - 12, 7.4, fontRegular, colorOscuro, false);
      dibujarTextoCelda(recortarTextoPdf(it.codigo, 16), cols[1]!.x, y - 12, 7.2, fontBold, colorOscuro, false);
      dibujarTextoCelda(recortarTextoPdf(it.descripcion, 34), cols[2]!.x, y - 12, 7.3, fontRegular, colorOscuro, false);
      dibujarTextoCelda(it.ultimaFechaPago || "-", cols[3]!.x, y - 12, 7.2, fontRegular, colorGris, false);
      dibujarTextoCelda(`$${it.montoTotal.toFixed(2)}`, cols[4]!.x, y - 12, 7.4, fontRegular, colorOscuro, true);
      dibujarTextoCelda(`$${it.montoPagado.toFixed(2)}`, cols[5]!.x, y - 12, 7.4, fontRegular, colorVerde, true);
      dibujarTextoCelda(`$${it.saldoPendiente.toFixed(2)}`, cols[6]!.x, y - 12, 7.5, fontBold, colorRojo, true);
      y -= 18;
    }

    y -= 10;
  }

  if (gruposConItems.length === 0) {
    asegurarEspacio(36);
    dibujarTextoCelda(
      "No existen valores pendientes para el filtro seleccionado.",
      margen + 8,
      y - 16,
      9,
      fontRegular,
      colorGris,
      false
    );
    y -= 28;
  } else {
    asegurarEspacio(30);
    page.drawRectangle({
      x: margen,
      y: y - 24,
      width: anchoUtil,
      height: 24,
      color: colorVerde,
    });
    dibujarTextoCelda(
      `GRAN TOTAL PENDIENTE DE COBRO (${opciones.items.length} ítems)`,
      margen + 10,
      y - 15.5,
      9,
      fontBold,
      colorBlanco,
      false
    );
    dibujarTextoCelda(
      `$${totalPendiente.toFixed(2)} USD`,
      margen + anchoUtil - 10,
      y - 15.5,
      10,
      fontBold,
      colorBlanco,
      true
    );
  }

  // Pie de página con numeración
  const paginas = pdfDoc.getPages();
  paginas.forEach((pag, idx) => {
    pag.drawText(
      limpiarWinAnsi(
        `${opciones.negocioNombre} · Informe de Cuentas por Cobrar · Página ${idx + 1} de ${paginas.length}`
      ),
      {
        x: margen,
        y: 16,
        size: 7.5,
        font: fontRegular,
        color: colorGris,
      }
    );
  });

  return pdfDoc.save();
}
