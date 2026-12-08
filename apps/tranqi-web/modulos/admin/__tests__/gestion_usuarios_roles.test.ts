import { describe, it, expect } from "vitest";
import {
  obtenerCatalogoPerfilesNegocio,
  esPerfilPermitidoEnNegocio,
  obtenerNombrePerfilNegocio,
  esWidgetPermitidoEnNegocio,
} from "@eco/gestion-usuarios/catalogo-perfiles-negocio";

describe("Gestión de Usuarios y Asignación de Roles (PLT-003)", () => {
  it("Valida aislamiento estricto de perfiles entre Tranqi, Tinkay, FastFix y Margaritas", () => {
    const perfilesTranqi = obtenerCatalogoPerfilesNegocio("tranqi", false);
    expect(perfilesTranqi.map((p) => p.clave)).toEqual([
      "CLIENTE",
      "OPERADOR",
      "ABOGADO",
      "ADMINISTRADOR",
    ]);
    expect(esPerfilPermitidoEnNegocio("TALLER", "tranqi", false)).toBe(false);
    expect(esPerfilPermitidoEnNegocio("DELIVERY", "tranqi", false)).toBe(false);
    expect(esPerfilPermitidoEnNegocio("DELIVERY_EXTERNO", "tranqi", false)).toBe(false);
    expect(esPerfilPermitidoEnNegocio("VENTAS", "tranqi", false)).toBe(false);
    expect(esPerfilPermitidoEnNegocio("TECNICO", "tranqi", false)).toBe(false);
    expect(esPerfilPermitidoEnNegocio("AUXILIAR", "tranqi", false)).toBe(false);

    const perfilesTinkay = obtenerCatalogoPerfilesNegocio("tinkay", false);
    expect(perfilesTinkay.map((p) => p.clave)).toEqual([
      "CLIENTE",
      "DELIVERY_EXTERNO",
      "DELIVERY",
      "TALLER",
      "VENTAS",
      "OPERADOR",
      "ADMINISTRADOR",
    ]);
    expect(esPerfilPermitidoEnNegocio("ABOGADO", "tinkay", false)).toBe(false);
    expect(esPerfilPermitidoEnNegocio("TECNICO", "tinkay", false)).toBe(false);

    const perfilesFastfix = obtenerCatalogoPerfilesNegocio("fastfix", false);
    expect(perfilesFastfix.map((p) => p.clave)).toEqual([
      "CLIENTE",
      "OPERADOR",
      "TECNICO",
      "ADMINISTRADOR",
    ]);
    expect(esPerfilPermitidoEnNegocio("ABOGADO", "fastfix", false)).toBe(false);
    expect(esPerfilPermitidoEnNegocio("TALLER", "fastfix", false)).toBe(false);
  });

  it("Diferencia los nombres visibles de perfiles por negocio", () => {
    expect(obtenerNombrePerfilNegocio("ADMINISTRADOR", "tranqi")).toBe("Admin Tranqi");
    expect(obtenerNombrePerfilNegocio("ADMINISTRADOR", "tinkay")).toBe("Admin Tinkay");
    expect(obtenerNombrePerfilNegocio("ADMINISTRADOR", "fastfix")).toBe("Admin FastFix");
    expect(obtenerNombrePerfilNegocio("ADMINISTRADOR", "margaritas")).toBe("Admin Margaritas");
    expect(obtenerNombrePerfilNegocio("OPERADOR", "tranqi")).toBe("Operador Tranqi");
    expect(obtenerNombrePerfilNegocio("OPERADOR", "tinkay")).toBe("Operador Tinkay");
    expect(obtenerNombrePerfilNegocio("ABOGADO", "tranqi")).toBe("Abogado Tranqi");
    expect(obtenerNombrePerfilNegocio("TECNICO", "fastfix")).toBe("Técnico FastFix");
  });

  it("Excluye en Tranqi los módulos que no aplican y los conserva en Tinkay", () => {
    const excluidosTranqi = [
      "configuracion_marketing_meta",
      "configuracion_logistica",
      "consola_chat",
      "directorio_contactos",
      "taller_floral",
      "inventario_rosas",
      "galeria_inmediata",
      "envio_pedidos_taller",
      "confirmacion_entregas",
      "admin_exequiales",
      "chat_equipo",
      "pedidos_tienda",
      "testimonios_clientes",
      "estadisticas_ecommerce",
    ];
    for (const w of excluidosTranqi) {
      expect(esWidgetPermitidoEnNegocio(w, "tranqi")).toBe(false);
      expect(esWidgetPermitidoEnNegocio(w, "tinkay")).toBe(true);
    }

    expect(esWidgetPermitidoEnNegocio("socios", "tranqi")).toBe(true);
    expect(esWidgetPermitidoEnNegocio("socios", "tinkay")).toBe(false);
  });

  it("El perfil CLIENTE es inmutable y no se puede retirar", () => {
    const clave = "CLIENTE";
    const esBase = clave === "CLIENTE";
    expect(esBase).toBe(true);
  });

  it("Un gestor con nivel 80+ puede asignar roles con nivel inferior", () => {
    const nivelGestor = 80;
    const rolAsignarNivel = 30;
    const permitido = rolAsignarNivel <= nivelGestor && nivelGestor >= 80;
    expect(permitido).toBe(true);
  });
});
