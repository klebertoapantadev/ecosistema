import { describe, expect, it } from "vitest";
import {
  construirMensajeWhatsappProformaEvento,
  describirProformaEventoWhatsapp,
  extraerReferenciaProformaEventoDeTexto,
} from "./omnicanal";

const TOKEN = "3f2b8c1a-9d4e-4b7a-8c21-5e6f7a8b9c0d";

describe("proforma de evento enviada por WhatsApp", () => {
  it("el mensaje del cliente lleva código y enlace, y se reconoce al llegar", () => {
    const msg = construirMensajeWhatsappProformaEvento({
      codigoProforma: "TNK-PRF-0012",
      tipoEvento: "Boda / Ceremonia",
      fechaEvento: "2027-02-14",
      urlProforma: `https://www.tinkay.net/proforma/${TOKEN}`,
    });
    expect(msg).toBe(
      `Hola Tinkay, quiero confirmar mi proforma de evento TNK-PRF-0012 (Boda / Ceremonia para el 14/02/2027). ` +
        `Aquí está: https://www.tinkay.net/proforma/${TOKEN}`
    );
    expect(extraerReferenciaProformaEventoDeTexto(msg)).toEqual({ token: TOKEN, codigo: "TNK-PRF-0012" });
  });

  it("reconoce solo el código o solo el enlace, e ignora mensajes normales", () => {
    expect(extraerReferenciaProformaEventoDeTexto("hola, mi proforma es tnk-prf-0031")).toEqual({
      token: null,
      codigo: "TNK-PRF-0031",
    });
    expect(
      extraerReferenciaProformaEventoDeTexto(`https://tinkay.net/proforma/${TOKEN.toUpperCase()}`)
    ).toEqual({ token: TOKEN, codigo: null });
    expect(extraerReferenciaProformaEventoDeTexto("Hola, quiero un ramo de rosas para mañana")).toBeNull();
    expect(extraerReferenciaProformaEventoDeTexto("pedido TNK-ORD-0045")).toBeNull();
  });

  it("arma alerta, nota y aviso para Carolina con logística por cotizar", () => {
    const r = describirProformaEventoWhatsapp(
      {
        codigo: "TNK-PRF-0012",
        token: TOKEN,
        clienteNombre: "Martin Toapanta",
        tipoEvento: "Boda / Ceremonia",
        fechaEvento: "2027-02-14",
        horaEvento: "16:00",
        lugar: "Hacienda La María, Cumbayá",
        distanciaKm: 18.4,
        logisticaPorCotizar: true,
        flete: 0,
        total: 350,
        cantidadItems: 3,
        resumenItems: "2x Arco floral, 1x Cartel de bienvenida",
      },
      "tinkay"
    );
    expect(r.fechaEvento).toBe("2027-02-14");
    expect(r.motivoAlerta).toContain("TNK-PRF-0012");
    expect(r.motivoAlerta).toContain("14/02/2027 16:00");
    expect(r.motivoAlerta).toContain("cotizar la logística");
    expect(r.nota).toContain("• Lugar: Hacienda La María, Cumbayá (18.4 km)");
    expect(r.nota).toContain("• Total: $350.00 + logística por cotizar");
    expect(r.nota).toContain(`• Ver proforma: https://www.tinkay.net/proforma/${TOKEN}`);
    expect(r.bloqueAria).toContain("No cambies precios ni cotices el transporte");
  });

  it("si el asesor ya cotizó el transporte, lo muestra incluido", () => {
    const r = describirProformaEventoWhatsapp(
      { codigo: "TNK-PRF-0013", token: TOKEN, fechaEvento: null, flete: 25, total: 400, cantidadItems: 1 },
      "tinkay"
    );
    expect(r.fechaEvento).toBeNull();
    expect(r.nota).toContain("fecha por confirmar");
    expect(r.nota).toContain("(incluye logística $25.00)");
    expect(r.motivoAlerta).not.toContain("cotizar la logística");
  });
});
