import { describe, expect, it } from "vitest";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString } from "pdf-lib";
import {
  formatearNombreProductoConVariante,
  generarPdfPedidoTiendaBytes,
} from "./pdf-pedido-tienda";

describe("pdf-pedido-tienda", () => {
  it("evita duplicar nombre de producto y variante cuando coinciden", () => {
    expect(formatearNombreProductoConVariante("Box (XXXL)", "Box (XXXL)")).toBe("Box (XXXL)");
    expect(formatearNombreProductoConVariante("Box (XXXL)", "Estándar")).toBe("Box (XXXL)");
    expect(formatearNombreProductoConVariante("Ramo Clásico", "24 Rosas")).toBe(
      "Ramo Clásico · 24 Rosas"
    );
  });

  it("genera un PDF válido con desglose y enlaces URI clicables de estado y tarjeta", async () => {
    const urlEstado = "https://tinkay-web.vercel.app/pedido/tok_estado_1234567890";
    const urlTarjeta = "https://tinkay-web.vercel.app/tarjeta-editar/tok_tarjeta_9876543210";

    const bytes = await generarPdfPedidoTiendaBytes({
      negocio: "tinkay",
      codigoOrden: "TNK-ORD-0080",
      estadoEtiqueta: "Confirmado",
      esTransferencia: false,
      creadoEn: "2026-12-05T10:55:00.000Z",
      metodoPagoEtiqueta: "Tarjeta de Crédito / Débito (PLUX)",
      autorizacionPlux: "119277-261205-004882",
      nombreCliente: "Martin Toapanta",
      whatsappCliente: "+593999727244",
      correoCliente: "cliente@ejemplo.ec",
      modalidadEntregaEtiqueta: "Envío 19 km",
      destinatarioNombre: "Ana María",
      destinatarioTelefono: "+593991112233",
      direccionEntrega: "Av. Amazonas y Naciones Unidas, Quito",
      referenciaEntrega: "Edificio azul piso 3",
      fechaEntrega: "2026-11-19",
      horarioEntrega: "A) 09:00 - 13:00",
      items: [
        {
          nombre: "Box (XXXL)",
          variante: "Box (XXXL)",
          cantidad: 1,
          subtotal: 100,
          personalizacionResumen: "Mismos colores de la foto",
          dedicatoriaResumen: 'Para: Ana · "Feliz cumpleaños"',
        },
      ],
      subtotalProductos: 100,
      costoEnvio: 11.25,
      recargoHorarioExacto: 0,
      ivaIncluido: 13.04,
      totalPagado: 111.25,
      urlEstadoPedido: urlEstado,
      urlEditarTarjeta: urlTarjeta,
      whatsappTienda: "+593 99 292 2343",
    });

    expect(bytes.length).toBeGreaterThan(1500);
    const cabecera = new TextDecoder("latin1").decode(bytes.slice(0, 8));
    expect(cabecera.startsWith("%PDF-")).toBe(true);

    // Verificar anotaciones de enlace URI estándar (descomprimidas, sin ObjStm)
    const cargado = await PDFDocument.load(bytes);
    expect(cargado.getPageCount()).toBe(1);
    const pagina = cargado.getPage(0);
    const annots = pagina.node.lookup(PDFName.of("Annots"), PDFArray);
    expect(annots.size()).toBe(3);

    const uris: string[] = [];
    for (let i = 0; i < annots.size(); i += 1) {
      const annot = annots.lookup(i, PDFDict);
      expect(annot.get(PDFName.of("Subtype"))?.toString()).toBe("/Link");
      const action = annot.lookup(PDFName.of("A"), PDFDict);
      const uriObj = action.lookup(PDFName.of("URI"), PDFString);
      uris.push(uriObj.decodeText());
    }

    expect(uris).toContain(urlEstado);
    expect(uris).toContain(urlTarjeta);
    expect(uris).toContain("https://wa.me/593992922343");

    // Confirmar que useObjectStreams: false dejó /Subtype /Link y las URLs visibles
    // en la estructura raíz del PDF para máxima compatibilidad en visores móviles
    const textoPlano = new TextDecoder("latin1").decode(bytes);
    expect(textoPlano).toContain("/Subtype /Link");
    expect(textoPlano).toContain(`(${urlTarjeta})`);
    expect(textoPlano).toContain(`(${urlEstado})`);
  });
});
