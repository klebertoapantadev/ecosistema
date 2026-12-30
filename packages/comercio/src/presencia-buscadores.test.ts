import { describe, expect, it } from "vitest";
import { crearConfiguracionLogisticaPorDefecto } from "./logistica";
import { generarXmlCatalogoMeta } from "./marketing-meta";
import {
  SECTORES_ENTREGA_QUITO,
  construirFilasFeedOpenAi,
  construirJsonLdNegocio,
  construirJsonLdPreguntas,
  construirJsonLdProducto,
  construirLlmsTxt,
  describirZonaGratis,
  recortarEnPalabra,
  estimarCostoEnvioSector,
  preguntasFrecuentesPublicas,
  rangoCostoEnvioZonas,
  serializarJsonLd,
  textoCostoEnvio,
  type DatosNegocioPublico,
  type ProductoPublico,
} from "./presencia-buscadores";

const negocio: DatosNegocioPublico = {
  nombre: "Tinkay Flores y Eventos",
  url: "https://www.tinkay.net",
  descripcion: "Floristería en Quito.",
  telefono: "+593992922343",
  direccion: { calle: "Av. De los Granados E14-619, frente a Medicity", ciudad: "Quito", region: "Pichincha", pais: "EC", codigoPostal: "170503" },
  geo: { lat: -0.1648075, lng: -78.466175 },
  mapaUrl: "https://maps.app.goo.gl/D56gQohzuwha4sLf8",
  horarios: [
    { dias: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], abre: "09:00", cierra: "18:00" },
  ],
  zonasServicio: ["Quito", "Cumbayá"],
  logoUrl: "https://www.tinkay.net/img/logo/tinkay-logo.png",
  imagenUrl: "https://www.tinkay.net/img/logo/tinkay-tienda-neon.jpg",
  formasPago: ["Transferencia bancaria", "DeUna", "Tarjeta de crédito"],
};

const coreano: ProductoPublico = {
  id: "bouquet-coreano",
  nombre: "Bouquet Coreano",
  descripcion: "Rosas seleccionadas con follaje natural.",
  url: "https://www.tinkay.net/producto/bouquet-coreano",
  imagenes: ["https://cdn.tinkay.net/coreano.jpg", "https://cdn.tinkay.net/coreano-2.jpg"],
  categoria: "Bouquets Estilo Coreano",
  marca: "Tinkay",
  variantes: [
    { sku: "COR-M", nombre: "Mediano (M)", precio: 26, precioAntes: 35, url: "https://www.tinkay.net/producto/bouquet-coreano?variante=COR-M" },
    { sku: "COR-L", nombre: "Grande (L)", precio: 30, url: "https://www.tinkay.net/producto/bouquet-coreano?variante=COR-L" },
  ],
};

describe("datos estructurados", () => {
  it("la florería lleva dirección, horario y ubicación", () => {
    const j = construirJsonLdNegocio(negocio) as any;
    expect(j["@type"]).toBe("Florist");
    expect(j["@id"]).toBe("https://www.tinkay.net/#floristeria");
    expect(j.address.streetAddress).toContain("Granados");
    expect(j.address.postalCode).toBe("170503");
    expect(j.openingHoursSpecification).toHaveLength(1);
    expect(j.openingHoursSpecification[0]).toMatchObject({ opens: "09:00", closes: "18:00" });
    expect(j.openingHoursSpecification[0].dayOfWeek).toHaveLength(7);
    expect(j).not.toHaveProperty("sameAs");
  });

  it("producto con varias presentaciones: una oferta por cada una; con presentación elegida, solo esa", () => {
    const todas = construirJsonLdProducto({ producto: coreano, negocio, envio: { minUsd: 0, maxUsd: 15 } }) as any;
    expect(todas.offers).toHaveLength(2);
    expect(todas.offers[0]).toMatchObject({ price: "26.00", priceCurrency: "USD", availability: "https://schema.org/InStock" });
    expect(todas.offers[0].seller).toEqual({ "@id": "https://www.tinkay.net/#floristeria" });
    expect(todas.offers[0].priceValidUntil).toMatch(/^\d{4}-12-31$/);
    expect(todas.offers[0].hasMerchantReturnPolicy).toMatchObject({
      "@type": "MerchantReturnPolicy",
      applicableCountry: "EC",
    });
    expect(todas.offers[0].shippingDetails.shippingRate).toMatchObject({ value: 0, minValue: 0, maxValue: 15 });
    const una = construirJsonLdProducto({ producto: coreano, negocio, skuActivo: "cor-l" }) as any;
    expect(una.name).toBe("Bouquet Coreano — Grande (L)");
    expect(una.offers.price).toBe("30.00");
    expect(una.sku).toBe("COR-L");
  });

  it("el JSON no puede cerrar la etiqueta <script>", () => {
    const s = serializarJsonLd(construirJsonLdPreguntas([{ pregunta: "¿</script>?", respuesta: "a & b" }]));
    expect(s).not.toContain("</script>");
    expect(s).toContain("\\u003c/script\\u003e");
    expect(JSON.parse(s).mainEntity[0].name).toBe("¿</script>?");
  });
});

describe("listado de productos para ChatGPT", () => {
  it("una fila por presentación con los campos obligatorios", () => {
    const filas = construirFilasFeedOpenAi({
      productos: [coreano],
      negocio,
      paisDestino: "EC",
      urlPoliticaDevoluciones: "https://www.tinkay.net/terminos",
      urlPrivacidad: "https://www.tinkay.net/terminos",
      urlTerminos: "https://www.tinkay.net/terminos",
    });
    expect(filas).toHaveLength(2);
    for (const f of filas) {
      for (const campo of ["item_id", "title", "description", "url", "brand", "seller_name", "image_url", "availability", "price", "target_countries"]) {
        expect(f, campo).toHaveProperty(campo);
      }
      expect(f.group_id).toBe("bouquet-coreano");
      expect(f.listing_has_variations).toBe(true);
      expect(f.is_eligible_checkout).toBe(false);
    }
    expect(filas[0]).toMatchObject({ price: "35.00 USD", sale_price: "26.00 USD", target_countries: ["EC"], availability: "in_stock" });
    expect(filas[1]).not.toHaveProperty("sale_price");
  });

  it("Google: productos sin código de barras", () => {
    const xml = generarXmlCatalogoMeta({
      tituloTienda: "T",
      descripcionTienda: "D",
      urlBaseTienda: "https://www.tinkay.net",
      items: [{ idVarianteSku: "COR-M", idGrupoProducto: "c", titulo: "Coreano", descripcion: "x", enlaceProducto: "https://www.tinkay.net/p", imagenPrincipalUrl: "https://cdn/x.jpg", precioRegularUsd: 26, marca: "Tinkay" }],
      extrasGoogle: true,
    });
    expect(xml).toContain("<g:identifier_exists>no</g:identifier_exists>");
    expect(xml).toContain("<g:google_product_category>Home &amp; Garden &gt; Plants &gt; Flowers</g:google_product_category>");
    expect(generarXmlCatalogoMeta({ tituloTienda: "T", descripcionTienda: "D", urlBaseTienda: "https://x", items: [] })).not.toContain("identifier_exists");
  });
});

describe("costos de envío por sector", () => {
  const config = crearConfiguracionLogisticaPorDefecto("tinkay");

  it("los sectores tienen enlaces únicos y puntos en Quito", () => {
    const slugs = SECTORES_ENTREGA_QUITO.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of SECTORES_ENTREGA_QUITO) {
      expect(s.punto.lat).toBeGreaterThan(-0.5);
      expect(s.punto.lat).toBeLessThan(0.1);
      expect(s.punto.lng).toBeGreaterThan(-78.7);
      expect(s.punto.lng).toBeLessThan(-78.2);
    }
  });

  it("el norte cercano cuesta menos que los valles lejanos", () => {
    const norte = estimarCostoEnvioSector(config, SECTORES_ENTREGA_QUITO.find((s) => s.slug === "norte-de-quito")!);
    const chillos = estimarCostoEnvioSector(config, SECTORES_ENTREGA_QUITO.find((s) => s.slug === "valle-de-los-chillos")!);
    expect(norte.costoUsd).toBeLessThanOrEqual(chillos.costoUsd);
    expect(chillos.distanciaKm).toBeGreaterThan(norte.distanciaKm);
    expect(textoCostoEnvio(norte)).toMatch(/Gratis|\$/);
    const rango = rangoCostoEnvioZonas(config);
    expect(rango.minUsd).toBeLessThanOrEqual(rango.maxUsd);
  });

  it("texto del costo", () => {
    expect(textoCostoEnvio({ dentroCobertura: true, costoUsd: 0, costoSinCuentaUsd: 3.5, distanciaKm: 3 })).toBe(
      "Gratis (pedido por WhatsApp o con cuenta en la web) · $3.50 comprando en la web sin cuenta"
    );
    expect(textoCostoEnvio({ dentroCobertura: true, costoUsd: 6, costoSinCuentaUsd: null, distanciaKm: 12 })).toBe("$6.00");
    expect(textoCostoEnvio({ dentroCobertura: false, costoUsd: 0, costoSinCuentaUsd: null, distanciaKm: 40 })).toContain("se cotiza");
  });
});

describe("llms.txt y preguntas frecuentes", () => {
  it("resume la tienda con entregas y catálogo", () => {
    const txt = construirLlmsTxt({
      negocio,
      whatsappUrl: "https://wa.me/593992922343",
      horariosReparto: {
        permitirHoraExacta: true,
        antelacionMinimaMinutos: 90,
        horaCorteMismoDia: "17:30",
        franjasDefecto: [{ id: "a", codigo: "A", etiqueta: "A", horaInicio: "09:00", horaFin: "13:00", activo: true }],
        fechasEspeciales: [],
      },
      recargoHoraExactaUsd: 10,
      zonaGratisNombre: "Centro-Norte de Quito",
      envioGratisSoloRegistrados: true,
      categorias: [{ nombre: "Bouquets", url: "https://www.tinkay.net/categoria/cat-coreanos", productos: [{ nombre: "Bouquet Coreano", precio: 26, url: coreano.url, resumen: "Rosas" }] }],
      enlaces: [{ titulo: "Preguntas frecuentes", url: "https://www.tinkay.net/preguntas-frecuentes" }],
    });
    expect(txt.startsWith("# Tinkay Flores y Eventos\n")).toBe(true);
    expect(txt).toContain("Horario de atención: todos los días 09:00–18:00");
    expect(txt).toContain("Mismo día: pedidos hasta las 17:30");
    expect(txt).toContain("gratis en Centro-Norte de Quito (pedidos por WhatsApp o con cuenta en la web)");
    expect(describirZonaGratis("Cobertura Gratuita 4km")).toBe("hasta unos 4 km de la tienda");
    expect(recortarEnPalabra("Composición vertical de gran impacto con cinta de condolencias", 40)).toBe("Composición vertical de gran impacto…");
    expect(txt).toContain("- [Bouquet Coreano](https://www.tinkay.net/producto/bouquet-coreano): $26.00 — Rosas");
  });

  it("publica las respuestas del equipo pero nunca datos bancarios", () => {
    const q = preguntasFrecuentesPublicas(
      [
        { atajo: "/formasdepago", titulo: "¿Puedo pagar con tarjeta o transferencia?", contenido: "Sí, claro 😊 Puede pagar con transferencia o tarjeta.", preguntas: ["¿Puedo pagar con tarjeta?"] },
        { atajo: "/datospago", titulo: "Datos de pago", contenido: "Banco Pichincha Ahorros 2211739080", preguntas: ["¿A qué cuenta transfiero?"] },
        { atajo: "/cuentas", titulo: "Cuentas", contenido: "Cédula: 1714898226", preguntas: ["¿Datos?"] },
        { atajo: "/contacto", titulo: "Contacto", contenido: "Hola {{nombre}}, escríbanos al +593 99 292 2343", preguntas: ["¿Cuál es su número?"] },
      ],
      { negocio: "Tinkay", urlCatalogo: "https://www.tinkay.net" }
    );
    expect(q.map((x) => x.pregunta)).toEqual(["¿Puedo pagar con tarjeta o transferencia?", "¿Cuál es su número?"]);
    expect(q[1]!.respuesta).toBe("escríbanos al +593 99 292 2343");
  });
});
