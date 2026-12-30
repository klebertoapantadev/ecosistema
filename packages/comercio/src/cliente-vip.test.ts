import { describe, expect, it } from "vitest";
import {
  construirBloqueClienteVipParaAria,
  contarEntregasPedidas,
  equipoRespondioReciente,
  esConfirmacionEntregaTexto,
  esFueraDeHorarioAtencionVip,
  motivoAlertaClienteVip,
  nombrePilaCliente,
  textoAcuseVipFueraDeHorario,
} from "./cliente-vip";

describe("cliente VIP: horario y acuse", () => {
  it("fuera de horario es antes de las 8:00 o desde las 20:00 de Quito", () => {
    expect(esFueraDeHorarioAtencionVip(new Date("2026-12-29T09:08:00Z"))).toBe(true); // 04:08
    expect(esFueraDeHorarioAtencionVip(new Date("2026-12-29T13:00:00Z"))).toBe(false); // 08:00
    expect(esFueraDeHorarioAtencionVip(new Date("2026-12-29T22:30:00Z"))).toBe(false); // 17:30
    expect(esFueraDeHorarioAtencionVip(new Date("2026-12-30T01:30:00Z"))).toBe(true); // 20:30
  });

  it("saluda por su nombre sin prometer una hora exacta", () => {
    expect(nombrePilaCliente("Cliente Nicolas Custode")).toBe("Nicolas");
    expect(nombrePilaCliente("WhatsApp +593998994193")).toBeNull();
    const madrugada = textoAcuseVipFueraDeHorario("Cliente Nicolas Custode", new Date("2026-12-29T09:08:00Z"));
    expect(madrugada).toBe("Buenos días Nicolas 😊 Recibido, muchas gracias. En cuanto abramos le confirmamos su pedido.");
    const noche = textoAcuseVipFueraDeHorario("Cliente Nicolas Custode", new Date("2026-12-30T02:00:00Z"));
    expect(noche).toContain("Buenas noches Nicolas");
    expect(noche).toContain("Mañana a primera hora");
  });

  it("el acuse sale solo si el equipo no respondió en las últimas horas", () => {
    const ahora = new Date("2026-12-29T09:10:00Z");
    expect(equipoRespondioReciente([{ origen: "ASESORA_HUMANA", creadoEn: "2026-12-23T14:10:00Z" }], ahora)).toBe(false);
    expect(equipoRespondioReciente([{ origen: "BOT_ARIA", creadoEn: "2026-12-29T09:09:00Z" }], ahora)).toBe(true);
    expect(equipoRespondioReciente([{ origen: "CLIENTE", creadoEn: "2026-12-29T09:09:00Z" }], ahora)).toBe(false);
  });
});

describe("cliente VIP: entregas y alerta", () => {
  it("cuenta cuántas entregas pide", () => {
    expect(contarEntregasPedidas("Cómo está, sí, eh los tres puntos de entrega, por favor.")).toBe(3);
    expect(contarEntregasPedidas("serían 2 pedidos")).toBe(2);
    expect(contarEntregasPedidas("Kelly porfavor ramo de rosas")).toBe(1);
  });

  it("la alerta dice cuántas entregas y para quién", () => {
    expect(
      motivoAlertaClienteVip({
        nombre: "Cliente Nicolas Custode",
        entregas: 3,
        destinatarios: ["Kelly Rivera", "Emi"],
        fueraDeHorario: true,
      })
    ).toBe("⭐ Nicolas (VIP) escribió fuera de horario: 3 entregas por confirmar (Kelly Rivera, Emi). Atiéndalo personalmente.");
    expect(motivoAlertaClienteVip({ nombre: "", entregas: 1, fueraDeHorario: false })).toContain("pedido por confirmar");
  });

  it("Carolina no muestra catálogo y, con crédito, nunca pide pago", () => {
    const bloque = construirBloqueClienteVipParaAria({ nombre: "Cliente Nicolas Custode", conCredito: true, entregas: 3 });
    expect(bloque).toContain("NO le muestres catálogo");
    expect(bloque).toContain("NUNCA le pidas pago");
    expect(bloque).toContain("3 entregas");
    expect(construirBloqueClienteVipParaAria({ nombre: "", conCredito: false, entregas: 1 })).not.toContain("NUNCA le pidas pago");
  });
});

describe("confirmación de entrega escrita por la asesora", () => {
  it("reconoce cómo confirma Nan las entregas", () => {
    for (const t of [
      "Nicolas la entrega  de la señorita Emi fue realizada con éxito",
      "Nicolás la entrega fue realizada con éxito. Recibe en adaministración  por dispocición de la Doctora",
      "Nicolás \n\nYa realizamos la entrega #1 \n\nEn breve le confirmamos",
      "Su pedido ya fue entregado",
    ]) {
      expect(esConfirmacionEntregaTexto(t), t).toBe(true);
    }
  });

  it("no confunde otras frases sobre la entrega", () => {
    for (const t of ["Me ayuda con la ubicación de la González Suárez 🙏🏻", "¿A qué hora es la entrega?", "La entrega es gratuita"]) {
      expect(esConfirmacionEntregaTexto(t), t).toBe(false);
    }
  });
});
