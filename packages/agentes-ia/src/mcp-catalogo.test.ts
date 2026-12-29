import { afterEach, describe, expect, it, vi } from "vitest";
import {
  crearServidorMcpCatalogo,
  esProductoDestacadoMcp,
  esVarianteDestacadaMcp,
  filtrarPorTermino,
  normalizarTextoBusqueda,
  ordenarDestacadosPrimeroMcp,
  palabrasSignificativas,
  type ContextoMcpCatalogo,
} from "./mcp-catalogo";
import type { Herramienta } from "./mcp-servidor";

// Forma de com_fn_obtener_catalogo_productos, recortada a lo que usa la búsqueda.
const PRODUCTOS = [
  {
    pro_id: "p-sas",
    pro_slug: "constitucion-sas",
    pro_nombre: "Constitución de Compañía SAS Express",
    pro_descripcion: "Creación de tu empresa en línea.",
    pro_detalle_producto: { etiquetas: [] },
    variantes: [{ var_nombre: "Constitución de Compañía SAS", var_precio: 300 }],
  },
  {
    pro_id: "p-notaria",
    pro_slug: "notarizacion",
    pro_nombre: "Notarización de Documentos & Poderes",
    pro_descripcion: "Gestión notarial completa.",
    pro_detalle_producto: { etiquetas: ["notaria", "poder especial"] },
    variantes: [
      {
        var_nombre: "Otorgamiento de Poder Especial Notarial",
        var_precio: 60,
        var_detalle_variante: { descripcion_corta: "Para venta de vehículo, cobro de pensión, trámites bancarios o IESS." },
      },
    ],
  },
  {
    pro_id: "p-salida",
    pro_slug: "permiso-salida",
    pro_nombre: "Autorización de Salida del País de Menores",
    pro_descripcion: "Trámite notarial integral de autorización de salida del país para menores.",
    pro_detalle_producto: {},
    variantes: [{ var_nombre: "Trámite Integral de Salida de Menores", var_precio: 80 }],
  },
  {
    pro_id: "p-divorcio",
    pro_slug: "divorcio-mutuo-acuerdo",
    pro_nombre: "Patrocinio de Divorcio por Mutuo Acuerdo",
    pro_descripcion: "Divorcio notarial cuando ambas partes están de acuerdo.",
    pro_detalle_producto: { usos: ["divorcio"] },
    variantes: [{ var_nombre: "Divorcio por Mutuo Acuerdo", var_precio: 450 }],
  },
];

const slugs = (productos: { pro_slug: string }[]) => productos.map((p) => p.pro_slug);

describe("normalizarTextoBusqueda", () => {
  it("quita tildes, pasa a minúsculas y convierte guiones en espacios", () => {
    expect(normalizarTextoBusqueda("Salida del PAÍS")).toBe("salida del pais");
    expect(normalizarTextoBusqueda("permiso-salida_menor")).toBe("permiso salida menor");
    expect(normalizarTextoBusqueda("Compañía")).toBe("compania");
  });

  it("tolera valores que no son texto", () => {
    expect(normalizarTextoBusqueda(undefined)).toBe("");
    expect(normalizarTextoBusqueda(null)).toBe("");
  });
});

describe("palabrasSignificativas", () => {
  it("descarta palabras vacías, letras sueltas, puntuación y repetidas", () => {
    expect(palabrasSignificativas("¿Sacar a mi hijo del país?")).toEqual(["sacar", "hijo", "pais"]);
    expect(palabrasSignificativas("permiso de salida, permiso")).toEqual(["permiso", "salida"]);
  });

  it("un término hecho solo de palabras vacías no deja palabras", () => {
    expect(palabrasSignificativas("de la para el")).toEqual([]);
  });
});

describe("filtrarPorTermino", () => {
  it.each([
    ["permiso de salida"],
    ["permiso salida menor"],
    ["sacar a mi hijo del país"],
    ["salida"],
    ["permiso"],
    ["PERMISO-SALIDA"],
  ])("'%s' encuentra la autorización de salida del país", (termino) => {
    expect(slugs(filtrarPorTermino(PRODUCTOS, termino))).toContain("permiso-salida");
  });

  it("'sacar a mi hijo del país' no arrastra productos sin ninguna palabra en común", () => {
    expect(slugs(filtrarPorTermino(PRODUCTOS, "sacar a mi hijo del país"))).toEqual(["permiso-salida"]);
  });

  it("busca sin tildes en ambos sentidos: 'pension' y 'pensión' encuentran la variante de poder especial", () => {
    expect(slugs(filtrarPorTermino(PRODUCTOS, "pension"))).toEqual(["notarizacion"]);
    expect(slugs(filtrarPorTermino(PRODUCTOS, "pensión"))).toEqual(["notarizacion"]);
  });

  it("ordena por número de palabras coincidentes, con las de mayor puntuación primero", () => {
    // "notarial" está en la notaría (variante), en la salida y en el divorcio (descripción);
    // "salida" y "menores" solo en la autorización de salida.
    const resultado = slugs(filtrarPorTermino(PRODUCTOS, "salida notarial menores"));
    expect(resultado[0]).toBe("permiso-salida");
    expect(resultado).toHaveLength(3);
    expect(resultado).not.toContain("constitucion-sas");
  });

  it("en caso de empate conserva el orden recibido (destacados primero)", () => {
    expect(slugs(filtrarPorTermino(PRODUCTOS, "notarial"))).toEqual(["notarizacion", "permiso-salida", "divorcio-mutuo-acuerdo"]);
  });

  it("sin coincidencias devuelve una lista vacía", () => {
    expect(filtrarPorTermino(PRODUCTOS, "plomería")).toEqual([]);
  });

  it("término vacío o solo palabras vacías: no filtra", () => {
    expect(filtrarPorTermino(PRODUCTOS, "")).toEqual(PRODUCTOS);
    expect(filtrarPorTermino(PRODUCTOS, "   ")).toEqual(PRODUCTOS);
    expect(filtrarPorTermino(PRODUCTOS, "de la")).toEqual(PRODUCTOS);
  });
});

describe("consultar_catalogo por MCP", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Solo se simula la RPC de validación del token; los productos llegan por consultarProductos.
  function crearManejador() {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ valido: true, negocio_id: "tranqi", alcances: ["catalogo:leer"] }),
      }),
    );
    return crearServidorMcpCatalogo({
      negocioPorDefecto: "tranqi",
      supabaseUrl: "https://prueba.supabase.co",
      supabaseAnonKey: "clave",
      consultarProductos: async () => PRODUCTOS,
    });
  }

  async function consultar(argumentos: Record<string, unknown>) {
    const respuesta = await crearManejador()(
      new Request("https://tranqi.test/api/mcp/catalogo", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer eco_live_prueba" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: { name: "consultar_catalogo", arguments: argumentos },
        }),
      }),
    );
    const cuerpo = await respuesta.json();
    return JSON.parse(cuerpo.result.content[0].text);
  }

  it("una frase natural devuelve el producto con más coincidencias primero", async () => {
    const resultado = await consultar({ termino: "permiso de salida del país para mi hijo menor" });
    expect(resultado.total_encontrados).toBeGreaterThan(0);
    expect(resultado.productos[0].slug).toBe("permiso-salida");
  });

  it("sin término devuelve todo el catálogo, en el orden original", async () => {
    const resultado = await consultar({});
    expect(resultado.productos.map((p: { slug: string }) => p.slug)).toEqual(slugs(PRODUCTOS));
  });

  it("no incluye URL individual por producto y entrega url_tienda_filtro_sugerido con ?buscar=", async () => {
    const resultado = await consultar({ termino: "notaria poder" });
    expect(resultado.url_tienda_filtro_sugerido).toContain("/?buscar=notaria");
    expect(resultado.url_tienda_filtro_sugerido).not.toContain("+");
    expect(resultado.productos[0].url_tienda_producto).toBeUndefined();
    expect(resultado.productos[0].variantes[0].url_tienda_variante).toBeUndefined();
  });

  it("enlace de tienda con un solo filtro: prioriza la ocasión y descarta palabras genéricas", async () => {
    const resultado = await consultar({ termino: "rosas aniversario box florales" });
    expect(resultado.url_tienda_filtro_sugerido).toMatch(/\/\?buscar=aniversario$/);
    const soloGenericas = await consultar({ termino: "arreglos florales" });
    expect(soloGenericas.url_tienda_filtro_sugerido).toMatch(/#catalogo$/);
  });
});

describe("crearServidorMcpCatalogo con herramientas adicionales", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  function configurarMockRpc(alcances: string[] = ["catalogo:leer", "prospectos:crear"]) {
    globalThis.fetch = vi.fn(async (url: RequestInfo | URL) => {
      const urlStr = String(url);
      if (urlStr.includes("seg_fn_validar_token_mcp")) {
        return new Response(
          JSON.stringify({
            valido: true,
            token_id: "tkn-123",
            negocio_id: "tranqi",
            nombre: "Test Token",
            alcances,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;
  }

  function crearManejador(alcanceRequerido?: string) {
    let ultimoContexto: ContextoMcpCatalogo | null = null;

    const herramientaExtra: Herramienta<ContextoMcpCatalogo> & { alcanceRequerido?: string } = {
      descripcion: "Herramienta de prueba adicional",
      esquema: {
        type: "object",
        properties: {
          nombre: { type: "string" },
        },
      },
      alcanceRequerido,
      async ejecutar(args, ctx) {
        ultimoContexto = ctx;
        return { registrado: true, recibido: args.nombre, tokenUsado: ctx.token };
      },
    };

    const manejar = crearServidorMcpCatalogo({
      negocioPorDefecto: "tranqi",
      herramientasAdicionales: {
        registrar_contacto: herramientaExtra,
      },
    });

    return { manejar, obtenerUltimoContexto: () => ultimoContexto };
  }

  function peticion(cuerpo: unknown, token = "eco_live_1234567890abcdef1234567890abcdef") {
    return new Request("https://tranqi.test/api/mcp/catalogo", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(cuerpo),
    });
  }

  it("(a) tools/list incluye la herramienta adicional además de las de catálogo", async () => {
    configurarMockRpc(["catalogo:leer", "prospectos:crear"]);
    const { manejar } = crearManejador("prospectos:crear");

    const respuesta = await manejar(peticion({ jsonrpc: "2.0", id: 1, method: "tools/list" }));
    expect(respuesta.status).toBe(200);

    const datos = await respuesta.json();
    const nombres = datos.result.tools.map((t: { name: string }) => t.name);
    expect(nombres).toContain("consultar_catalogo");
    expect(nombres).toContain("detalle_producto");
    expect(nombres).toContain("registrar_contacto");
  });

  it("(b) se ejecuta con el alcance requerido", async () => {
    configurarMockRpc(["catalogo:leer", "prospectos:crear"]);
    const { manejar } = crearManejador("prospectos:crear");

    const respuesta = await manejar(
      peticion({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "registrar_contacto",
          arguments: { nombre: "Carlos" },
        },
      })
    );

    expect(respuesta.status).toBe(200);
    const datos = await respuesta.json();
    expect(datos.error).toBeUndefined();
    expect(datos.result.isError).toBeFalsy();
    const contenido = JSON.parse(datos.result.content[0].text);
    expect(contenido.registrado).toBe(true);
    expect(contenido.recibido).toBe("Carlos");
  });

  it("(c) devuelve el error de alcance sin él", async () => {
    configurarMockRpc(["catalogo:leer"]); // Sin prospectos:crear
    const { manejar } = crearManejador("prospectos:crear");

    const respuesta = await manejar(
      peticion({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "registrar_contacto",
          arguments: { nombre: "Carlos" },
        },
      })
    );

    expect(respuesta.status).toBe(200);
    const datos = await respuesta.json();
    const contenido = JSON.parse(datos.result.content[0].text);
    expect(contenido.error).toContain("El token no tiene el alcance prospectos:crear");
  });

  it("(d) ctx.token llega a la herramienta con el token en claro", async () => {
    const tokenPrueba = "eco_live_abcdef1234567890abcdef1234567890";
    configurarMockRpc(["catalogo:leer", "prospectos:crear"]);
    const { manejar, obtenerUltimoContexto } = crearManejador("prospectos:crear");

    const respuesta = await manejar(
      peticion(
        {
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: {
            name: "registrar_contacto",
            arguments: { nombre: "Diana" },
          },
        },
        tokenPrueba
      )
    );

    expect(respuesta.status).toBe(200);
    const ctx = obtenerUltimoContexto();
    expect(ctx).not.toBeNull();
    expect(ctx?.token).toBe(tokenPrueba);

    const datos = await respuesta.json();
    const contenido = JSON.parse(datos.result.content[0].text);
    expect(contenido.tokenUsado).toBe(tokenPrueba);
  });

  it("(e) registra y ejecuta cotizar_envio_domicilio cuando se provee cotizarEnvio", async () => {
    configurarMockRpc(["catalogo:leer"]);
    const manejar = crearServidorMcpCatalogo({
      negocioPorDefecto: "tinkay",
      supabaseUrl: "https://oaybbpdxhlxjbpwnoymy.supabase.co",
      supabaseAnonKey: "anon-key-test",
      consultarProductos: async () => [],
      cotizarEnvio: async (negocioId, params) => ({
        ok: true,
        negocio: negocioId,
        enlace_recibido: params.enlace_o_direccion,
        zona_detectada: "Centro-Norte de Quito",
        costo_envio_usd: 0,
      }),
    });

    const listaRes = await manejar(peticion({ jsonrpc: "2.0", id: 10, method: "tools/list" }));
    const listaJson = await listaRes.json();
    const nombres = listaJson.result.tools.map((t: { name: string }) => t.name);
    expect(nombres).toContain("cotizar_envio_domicilio");

    const callRes = await manejar(
      peticion({
        jsonrpc: "2.0",
        id: 11,
        method: "tools/call",
        params: {
          name: "cotizar_envio_domicilio",
          arguments: { enlace_o_direccion: "https://maps.google.com/?q=-0.18065,-78.46783" },
        },
      })
    );
    const callJson = await callRes.json();
    const payload = JSON.parse(callJson.result.content[0].text);
    expect(payload.ok).toBe(true);
    expect(payload.costo_envio_usd).toBe(0);
    expect(payload.zona_detectada).toBe("Centro-Norte de Quito");
  });
});

describe("Recomendaciones: destacados primero (29-dic-2026)", () => {
  const FLORES = [
    { pro_id: "a", pro_slug: "box-rosas", pro_nombre: "Box de Rosas", pro_destacado: false, variantes: [{ var_nombre: "M", var_precio: 30 }] },
    {
      pro_id: "b",
      pro_slug: "coreano",
      pro_nombre: "Bouquet Coreano",
      pro_destacado: false,
      variantes: [
        { var_nombre: "M", var_precio: 26 },
        { var_nombre: "XXL", var_precio: 60, var_detalle_variante: { destacado: true } },
      ],
    },
    { pro_id: "c", pro_slug: "girasoles", pro_nombre: "Bouquet de Girasoles", pro_destacado: true, variantes: [{ var_nombre: "Único", var_precio: 25 }] },
    { pro_id: "d", pro_slug: "rosas-rojas", pro_nombre: "Rosas Rojas Clásicas", pro_destacado: false, variantes: [{ var_nombre: "Único", var_precio: 35 }] },
  ];

  it("sin búsqueda, los destacados (del producto o de una variante) van primero y el resto conserva su orden", () => {
    expect(ordenarDestacadosPrimeroMcp(FLORES).map((p) => p.pro_id)).toEqual(["b", "c", "a", "d"]);
  });

  it("con búsqueda, primero lo que más coincide; entre iguales, el destacado", () => {
    // "rosas rojas": d coincide con 2 palabras; a con 1. Ninguno destacado.
    expect(ordenarDestacadosPrimeroMcp(FLORES, "rosas rojas").map((p) => p.pro_id).slice(0, 2)).toEqual(["d", "a"]);
    // "bouquet": b y c coinciden igual; ambos destacados → orden original.
    expect(ordenarDestacadosPrimeroMcp(FLORES, "bouquet").map((p) => p.pro_id).slice(0, 2)).toEqual(["b", "c"]);
  });

  it("la variante destacada hereda o reemplaza el destacado del producto", () => {
    expect(esVarianteDestacadaMcp({ pro_destacado: true }, { var_detalle_variante: {} })).toBe(true);
    expect(esVarianteDestacadaMcp({ pro_destacado: true }, { var_detalle_variante: { destacado: false } })).toBe(false);
    expect(esProductoDestacadoMcp(FLORES[1])).toBe(true);
    expect(esProductoDestacadoMcp(FLORES[0])).toBe(false);
  });
});
