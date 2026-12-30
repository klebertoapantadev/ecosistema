/**
 * Presencia en buscadores y asistentes de IA: datos estructurados (schema.org), listado de
 * productos para ChatGPT, llms.txt y costos de envío referenciales por sector.
 * Módulo puro (sin servidor): las páginas le pasan los datos ya cargados.
 */

import {
  cotizarEnvioDomicilio,
  type ConfiguracionHorariosReparto,
  type ConfiguracionLogisticaNegocio,
  type CoordenadaGeo,
} from "./logistica";
import { aplicarTarifaMinimaAdicionalEnvio, interpolarRespuestaRapida } from "./omnicanal";

// ---------------------------------------------------------------------------------------------
// Datos del negocio
// ---------------------------------------------------------------------------------------------

export type DiaSemanaSchema =
  | "Monday"
  | "Tuesday"
  | "Wednesday"
  | "Thursday"
  | "Friday"
  | "Saturday"
  | "Sunday";

export interface HorarioAtencionPublico {
  dias: DiaSemanaSchema[];
  abre: string; // "09:00"
  cierra: string; // "18:00"
}

export interface DatosNegocioPublico {
  nombre: string;
  url: string; // https://www.tinkay.net (sin "/" final)
  descripcion: string;
  telefono: string; // +593992922343
  direccion: { calle: string; ciudad: string; region: string; pais: string; codigoPostal?: string };
  geo: CoordenadaGeo;
  mapaUrl: string;
  horarios: HorarioAtencionPublico[];
  zonasServicio: string[];
  logoUrl: string;
  imagenUrl: string;
  formasPago: string[];
  redesSociales?: string[];
}

export function idNegocioJsonLd(negocio: Pick<DatosNegocioPublico, "url">): string {
  return `${negocio.url.replace(/\/+$/, "")}/#floristeria`;
}

/** Florería (LocalBusiness) con dirección, horario, zona de servicio y formas de pago. */
export function construirJsonLdNegocio(negocio: DatosNegocioPublico): Record<string, unknown> {
  const redes = (negocio.redesSociales ?? []).filter((u) => /^https?:\/\//i.test(u));
  return {
    "@context": "https://schema.org",
    "@type": "Florist",
    "@id": idNegocioJsonLd(negocio),
    name: negocio.nombre,
    url: negocio.url,
    description: negocio.descripcion,
    logo: negocio.logoUrl,
    image: negocio.imagenUrl,
    telephone: negocio.telefono,
    priceRange: "$$",
    currenciesAccepted: "USD",
    paymentAccepted: negocio.formasPago.join(", "),
    address: {
      "@type": "PostalAddress",
      streetAddress: negocio.direccion.calle,
      addressLocality: negocio.direccion.ciudad,
      addressRegion: negocio.direccion.region,
      ...(negocio.direccion.codigoPostal ? { postalCode: negocio.direccion.codigoPostal } : {}),
      addressCountry: negocio.direccion.pais,
    },
    geo: { "@type": "GeoCoordinates", latitude: negocio.geo.lat, longitude: negocio.geo.lng },
    hasMap: negocio.mapaUrl,
    openingHoursSpecification: negocio.horarios.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: h.dias,
      opens: h.abre,
      closes: h.cierra,
    })),
    areaServed: negocio.zonasServicio.map((nombre) => ({ "@type": "Place", name: nombre })),
    ...(redes.length ? { sameAs: redes } : {}),
  };
}

// ---------------------------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------------------------

export interface VariantePublica {
  sku: string;
  nombre: string;
  precio: number; // precio de venta actual (USD, IVA incluido)
  precioAntes?: number | null; // precio tachado, si hay descuento
  url: string;
  imagen?: string | null;
  disponible?: boolean;
}

export interface ProductoPublico {
  id: string; // slug
  nombre: string;
  descripcion: string;
  url: string;
  imagenes: string[];
  categoria?: string | null;
  marca: string;
  variantes: VariantePublica[];
}

function precioTexto(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

function ofertaJsonLd(
  v: VariantePublica,
  negocio: DatosNegocioPublico,
  envio?: { minUsd: number; maxUsd: number } | null
): Record<string, unknown> {
  const anioActual = new Date().getUTCFullYear();
  return {
    "@type": "Offer",
    sku: v.sku,
    name: v.nombre,
    url: v.url,
    priceCurrency: "USD",
    price: precioTexto(v.precio),
    priceValidUntil: `${anioActual}-12-31`,
    availability: v.disponible === false ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@id": idNegocioJsonLd(negocio) },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: negocio.direccion.pais,
      returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
      merchantReturnLink: `${negocio.url.replace(/\/+$/, "")}/politicas-entrega`,
    },
    ...(envio
      ? {
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingDestination: {
              "@type": "DefinedRegion",
              addressCountry: negocio.direccion.pais,
              addressRegion: negocio.direccion.region,
            },
            shippingRate: {
              "@type": "MonetaryAmount",
              value: envio.minUsd,
              minValue: envio.minUsd,
              maxValue: envio.maxUsd,
              currency: "USD",
            },
            deliveryTime: {
              "@type": "ShippingDeliveryTime",
              handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
              transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
            },
          },
        }
      : {}),
  };
}

/**
 * Producto con su(s) precio(s). Con una variante elegida (o una sola) es una oferta; con varias,
 * una oferta por presentación (M, L, XL…).
 */
export function construirJsonLdProducto(entrada: {
  producto: ProductoPublico;
  negocio: DatosNegocioPublico;
  skuActivo?: string | null;
  envio?: { minUsd: number; maxUsd: number } | null;
}): Record<string, unknown> | null {
  const { producto, negocio } = entrada;
  const variantes = producto.variantes.filter((v) => v.precio > 0);
  if (variantes.length === 0) return null;
  const activa = entrada.skuActivo
    ? variantes.find((v) => v.sku.toLowerCase() === String(entrada.skuActivo).toLowerCase())
    : variantes.length === 1
      ? variantes[0]
      : undefined;
  const imagenes = Array.from(
    new Set([activa?.imagen, ...producto.imagenes].filter((u): u is string => Boolean(u && /^https?:\/\//i.test(u))))
  ).slice(0, 6);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: activa && variantes.length > 1 ? `${producto.nombre} — ${activa.nombre}` : producto.nombre,
    description: producto.descripcion,
    url: activa?.url ?? producto.url,
    ...(imagenes.length ? { image: imagenes } : {}),
    ...(activa ? { sku: activa.sku } : {}),
    brand: { "@type": "Brand", name: producto.marca },
    ...(producto.categoria ? { category: producto.categoria } : {}),
    offers: activa
      ? ofertaJsonLd(activa, negocio, entrada.envio)
      : variantes.map((v) => ofertaJsonLd(v, negocio, entrada.envio)),
  };
}

export function construirJsonLdListaProductos(entrada: {
  nombre: string;
  url: string;
  productos: Array<{ nombre: string; url: string }>;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: entrada.nombre,
    url: entrada.url,
    numberOfItems: entrada.productos.length,
    itemListElement: entrada.productos.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.nombre,
      url: p.url,
    })),
  };
}

export function construirJsonLdMigas(pasos: Array<{ nombre: string; url: string }>): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: pasos.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.nombre,
      item: p.url,
    })),
  };
}

export function construirJsonLdPreguntas(preguntas: Array<{ pregunta: string; respuesta: string }>): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: preguntas.map((q) => ({
      "@type": "Question",
      name: q.pregunta,
      acceptedAnswer: { "@type": "Answer", text: q.respuesta },
    })),
  };
}

/** JSON para <script type="application/ld+json"> sin permitir cerrar la etiqueta. */
export function serializarJsonLd(datos: unknown): string {
  return JSON.stringify(datos)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

// ---------------------------------------------------------------------------------------------
// Listado de productos para ChatGPT (especificación de OpenAI, una fila JSON por variante)
// ---------------------------------------------------------------------------------------------

export function construirFilasFeedOpenAi(entrada: {
  productos: ProductoPublico[];
  negocio: DatosNegocioPublico;
  paisDestino: string; // "EC"
  urlPoliticaDevoluciones: string;
  urlPrivacidad: string;
  urlTerminos: string;
}): Array<Record<string, unknown>> {
  const filas: Array<Record<string, unknown>> = [];
  for (const p of entrada.productos) {
    const variantes = p.variantes.filter((v) => v.precio > 0);
    const conVariantes = variantes.length > 1;
    for (const v of variantes) {
      const imagen = [v.imagen, ...p.imagenes].find((u) => u && /^https?:\/\//i.test(u));
      if (!imagen) continue;
      const hayDescuento = typeof v.precioAntes === "number" && v.precioAntes > v.precio;
      const adicionales = Array.from(new Set(p.imagenes.filter((u) => u !== imagen && /^https?:\/\//i.test(u)))).slice(0, 8);
      filas.push({
        item_id: v.sku,
        title: (conVariantes ? `${p.nombre} — ${v.nombre}` : p.nombre).slice(0, 150),
        description: (p.descripcion || p.nombre).slice(0, 5000),
        url: v.url,
        brand: p.marca,
        seller_name: entrada.negocio.nombre,
        seller_url: entrada.negocio.url,
        image_url: imagen,
        ...(adicionales.length ? { additional_image_urls: adicionales } : {}),
        availability: v.disponible === false ? "out_of_stock" : "in_stock",
        price: `${precioTexto(hayDescuento ? Number(v.precioAntes) : v.precio)} USD`,
        ...(hayDescuento ? { sale_price: `${precioTexto(v.precio)} USD` } : {}),
        target_countries: [entrada.paisDestino],
        condition: "new",
        ...(p.categoria ? { product_category: p.categoria } : {}),
        ...(conVariantes
          ? { group_id: p.id, listing_has_variations: true, variant_dict: { presentacion: v.nombre } }
          : {}),
        is_eligible_search: true,
        is_eligible_checkout: false,
        return_policy: entrada.urlPoliticaDevoluciones,
        seller_privacy_policy: entrada.urlPrivacidad,
        seller_tos: entrada.urlTerminos,
      });
    }
  }
  return filas;
}

// ---------------------------------------------------------------------------------------------
// Costos de envío referenciales por sector
// ---------------------------------------------------------------------------------------------

export interface SectorEntregaPublico {
  slug: string;
  nombre: string;
  referencias: string; // barrios o lugares de referencia
  zona: "QUITO" | "VALLES" | "NORTE_EXTREMO";
  punto: CoordenadaGeo; // punto representativo del sector
}

/** Sectores de Quito y los valles con un punto representativo (para el costo referencial). */
export const SECTORES_ENTREGA_QUITO: SectorEntregaPublico[] = [
  { slug: "norte-de-quito", nombre: "Norte de Quito", referencias: "La Carolina, Iñaquito, El Batán, Quicentro, Jipijapa", zona: "QUITO", punto: { lat: -0.1815, lng: -78.4835 } },
  { slug: "centro-norte-quito", nombre: "Centro-Norte de Quito", referencias: "La Mariscal, La Floresta, La Vicentina, El Ejido", zona: "QUITO", punto: { lat: -0.2045, lng: -78.4935 } },
  { slug: "centro-historico-quito", nombre: "Centro Histórico de Quito", referencias: "San Francisco, San Blas, La Basílica, El Panecillo", zona: "QUITO", punto: { lat: -0.2200, lng: -78.5125 } },
  { slug: "sur-de-quito", nombre: "Sur de Quito", referencias: "El Recreo, Solanda, Chillogallo, Quitumbe", zona: "QUITO", punto: { lat: -0.2680, lng: -78.5300 } },
  { slug: "carcelen-el-condado", nombre: "Carcelén y El Condado", referencias: "Carcelén, El Condado, Ponceano, Kennedy", zona: "QUITO", punto: { lat: -0.1000, lng: -78.4850 } },
  { slug: "nayon-zambiza", nombre: "Nayón y Zámbiza", referencias: "Nayón, Zámbiza, Granados", zona: "QUITO", punto: { lat: -0.1640, lng: -78.4370 } },
  { slug: "calderon", nombre: "Calderón", referencias: "Calderón, Carapungo, Marianitas", zona: "NORTE_EXTREMO", punto: { lat: -0.0985, lng: -78.4225 } },
  { slug: "pomasqui-mitad-del-mundo", nombre: "Pomasqui y Mitad del Mundo", referencias: "Pomasqui, San Antonio, Mitad del Mundo", zona: "NORTE_EXTREMO", punto: { lat: -0.0530, lng: -78.4560 } },
  { slug: "cumbaya", nombre: "Cumbayá", referencias: "Cumbayá, USFQ, Scala Shopping, Lumbisí", zona: "VALLES", punto: { lat: -0.2006, lng: -78.4313 } },
  { slug: "tumbaco", nombre: "Tumbaco", referencias: "Tumbaco, La Morita, Ventura Mall", zona: "VALLES", punto: { lat: -0.2130, lng: -78.4000 } },
  { slug: "puembo", nombre: "Puembo", referencias: "Puembo, Pifo, vía al aeropuerto", zona: "VALLES", punto: { lat: -0.1767, lng: -78.3580 } },
  { slug: "conocoto", nombre: "Conocoto", referencias: "Conocoto, La Armenia, Autopista General Rumiñahui", zona: "VALLES", punto: { lat: -0.2920, lng: -78.4800 } },
  { slug: "valle-de-los-chillos", nombre: "Valle de los Chillos", referencias: "San Rafael, Sangolquí, Capelo, San Luis Shopping", zona: "VALLES", punto: { lat: -0.3050, lng: -78.4500 } },
];

export interface CostoEnvioSector {
  dentroCobertura: boolean;
  /** Pedido por WhatsApp o con cuenta en la web. */
  costoUsd: number;
  /** Compra en la web sin cuenta (solo si cuesta más). */
  costoSinCuentaUsd: number | null;
  distanciaKm: number;
}

/** Costo referencial de envío al punto representativo del sector (misma regla del sistema). */
export function estimarCostoEnvioSector(
  config: ConfiguracionLogisticaNegocio,
  sector: Pick<SectorEntregaPublico, "punto">
): CostoEnvioSector {
  const conCuenta = cotizarEnvioDomicilio({ config, destino: sector.punto, clienteRegistrado: true });
  const sinCuenta = cotizarEnvioDomicilio({ config, destino: sector.punto, clienteRegistrado: false });
  const costo = aplicarTarifaMinimaAdicionalEnvio(conCuenta.costoTotalEnvio);
  const costoSin = aplicarTarifaMinimaAdicionalEnvio(sinCuenta.costoTotalEnvio);
  return {
    dentroCobertura: conCuenta.dentroCobertura,
    costoUsd: costo,
    // Solo se muestra si comprar sin cuenta cuesta más (si no, confunde).
    costoSinCuentaUsd: sinCuenta.dentroCobertura && costoSin > costo ? costoSin : null,
    distanciaKm: Math.round(conCuenta.distanciaVialKm * 10) / 10,
  };
}

/** Rango de costos de envío de las zonas activas (para los datos estructurados de producto). */
export function rangoCostoEnvioZonas(config: ConfiguracionLogisticaNegocio): { minUsd: number; maxUsd: number } {
  const tarifas = (config.zonas ?? [])
    .filter((z) => z.activo !== false && !z.soloChat)
    .map((z) => (z.modoCobro === "GRATIS" ? 0 : Number(z.tarifaFija) || 0))
    .filter((n) => Number.isFinite(n) && n >= 0);
  if (tarifas.length === 0) return { minUsd: 0, maxUsd: 0 };
  return { minUsd: Math.min(...tarifas), maxUsd: Math.max(...tarifas) };
}

export function textoCostoEnvio(costo: CostoEnvioSector): string {
  if (!costo.dentroCobertura) return "Fuera de la zona habitual: se cotiza según la dirección.";
  const base = costo.costoUsd <= 0 ? "Gratis" : `$${precioTexto(costo.costoUsd)}`;
  return costo.costoSinCuentaUsd != null
    ? `${base} (pedido por WhatsApp o con cuenta en la web) · $${precioTexto(costo.costoSinCuentaUsd)} comprando en la web sin cuenta`
    : base;
}

/**
 * Zona de envío gratis en palabras: "Cobertura Gratuita 4km" → "hasta unos 4 km de la tienda";
 * un nombre de lugar ("Centro-Norte de Quito") → "en el Centro-Norte de Quito".
 */
export function describirZonaGratis(nombre: string | null | undefined): string {
  const n = String(nombre ?? "").trim();
  const km = n.match(/(\d+(?:[.,]\d+)?)\s*km/i);
  if (km?.[1]) return `hasta unos ${km[1].replace(",", ".")} km de la tienda`;
  if (!n) return "cerca de la tienda";
  return `en ${n}`;
}

/** Recorta en una palabra completa y agrega "…". */
export function recortarEnPalabra(texto: string, maximo: number): string {
  const t = String(texto ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= maximo) return t;
  const corte = t.slice(0, maximo);
  const ultimoEspacio = corte.lastIndexOf(" ");
  return `${(ultimoEspacio > maximo * 0.6 ? corte.slice(0, ultimoEspacio) : corte).replace(/[\s,;:.\-—]+$/, "")}…`;
}

// ---------------------------------------------------------------------------------------------
// llms.txt: resumen de la tienda para asistentes de IA
// ---------------------------------------------------------------------------------------------

export function construirLlmsTxt(entrada: {
  negocio: DatosNegocioPublico;
  whatsappUrl: string;
  horariosReparto: ConfiguracionHorariosReparto;
  recargoHoraExactaUsd: number | null;
  zonaGratisNombre: string;
  envioGratisSoloRegistrados?: boolean;
  categorias: Array<{ nombre: string; url: string; productos: Array<{ nombre: string; precio: number; url: string; resumen?: string }> }>;
  enlaces: Array<{ titulo: string; url: string; descripcion?: string }>;
}): string {
  const n = entrada.negocio;
  const nombresDia: Record<DiaSemanaSchema, string> = {
    Monday: "lunes", Tuesday: "martes", Wednesday: "miércoles", Thursday: "jueves", Friday: "viernes", Saturday: "sábado", Sunday: "domingo",
  };
  const horario = n.horarios
    .map((h) => {
      if (h.dias.length === 7) return `todos los días ${h.abre}–${h.cierra}`;
      const dias = h.dias.length > 2 ? `${nombresDia[h.dias[0]!]} a ${nombresDia[h.dias[h.dias.length - 1]!]}` : h.dias.map((d) => nombresDia[d]).join(" y ");
      return `${dias} ${h.abre}–${h.cierra}`;
    })
    .join("; ");
  const franjas = entrada.horariosReparto.franjasDefecto
    .filter((f) => f.activo !== false)
    .map((f) => `${f.codigo} ${f.horaInicio}–${f.horaFin}`)
    .join(", ");
  const lineas: string[] = [
    `# ${n.nombre}`,
    "",
    `> ${n.descripcion}`,
    "",
    "## Datos del negocio",
    `- Dirección: ${n.direccion.calle}, ${n.direccion.ciudad}, ${n.direccion.region}, Ecuador`,
    `- Teléfono y WhatsApp: ${n.telefono} (${entrada.whatsappUrl})`,
    `- Horario de atención: ${horario}`,
    `- Mapa: ${n.mapaUrl}`,
    `- Sitio web: ${n.url}`,
    `- Zonas de entrega: ${n.zonasServicio.join(", ")}`,
    `- Formas de pago: ${n.formasPago.join(", ")}. Precios en dólares (USD), IVA incluido.`,
    "",
    "## Cómo comprar",
    `- En la tienda en línea: ${n.url} (se elige el arreglo, la fecha y el rango de entrega, y se paga en línea).`,
    `- Por WhatsApp: ${entrada.whatsappUrl}`,
    "- Retiro en la tienda física sin costo de envío.",
    "",
    "## Entregas",
    `- Rangos de entrega: ${franjas}.`,
    `- Mismo día: pedidos hasta las ${entrada.horariosReparto.horaCorteMismoDia} (hora de Ecuador), según disponibilidad del rango.`,
    ...(entrada.horariosReparto.permitirHoraExacta && entrada.recargoHoraExactaUsd != null
      ? [`- Entrega a una hora exacta: recargo de $${precioTexto(entrada.recargoHoraExactaUsd)} (sujeto a confirmación; no aplica en fechas de alta demanda).`]
      : []),
    `- Costo de envío: gratis ${describirZonaGratis(entrada.zonaGratisNombre)}${entrada.envioGratisSoloRegistrados ? " (pedidos por WhatsApp o con cuenta en la web)" : ""}; fuera de esa zona, según la distancia. Costos referenciales por sector: ${n.url}/entregas`,
    "",
    "## Catálogo (precios en USD, IVA incluido)",
  ];
  for (const cat of entrada.categorias) {
    if (cat.productos.length === 0) continue;
    lineas.push("", `### [${cat.nombre}](${cat.url})`);
    for (const p of cat.productos) {
      lineas.push(`- [${p.nombre}](${p.url}): $${precioTexto(p.precio)}${p.resumen ? ` — ${recortarEnPalabra(p.resumen, 220)}` : ""}`);
    }
  }
  if (entrada.enlaces.length) {
    lineas.push("", "## Más información");
    for (const e of entrada.enlaces) lineas.push(`- [${e.titulo}](${e.url})${e.descripcion ? `: ${e.descripcion}` : ""}`);
  }
  return lineas.join("\n") + "\n";
}

// ---------------------------------------------------------------------------------------------
// Preguntas frecuentes públicas (desde las respuestas rápidas del equipo)
// ---------------------------------------------------------------------------------------------

/**
 * Respuestas rápidas con "preguntas del cliente" → preguntas frecuentes para la web. Nunca publica
 * datos bancarios (cuentas, cédulas): esos se envían solo por el chat.
 */
export function preguntasFrecuentesPublicas(
  respuestas: Array<{ atajo: string; titulo?: string | null; contenido: string; preguntas: string[] }>,
  opciones: { negocio: string; urlCatalogo: string }
): Array<{ pregunta: string; respuesta: string }> {
  const salida: Array<{ pregunta: string; respuesta: string }> = [];
  const vistas = new Set<string>();
  for (const r of respuestas) {
    const atajo = String(r.atajo || "").toLowerCase().replace(/^\//, "");
    if (/datos?pago|cuenta|transferencia$/.test(atajo)) continue;
    const texto = interpolarRespuestaRapida(String(r.contenido || ""), {
      negocio: opciones.negocio,
      linkCatalogo: opciones.urlCatalogo,
    })
      .replace(/\{\{[^}]*\}\}/g, "")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/^\s*(?:hola|buen(?:os|as)\s+\w+)\s*[,!.]*\s*/i, "")
      .trim();
    if (!texto) continue;
    // Datos bancarios o de identidad: no van en la web.
    // (números largos que no son celulares de Ecuador: cuentas o cédulas)
    const numerosLargos = (texto.match(/\d[\d -]{6,}\d/g) ?? [])
      .map((n) => n.replace(/\D/g, ""))
      .filter((n) => n.length >= 8 && !/^(?:09|5939)\d{7,}$/.test(n));
    if (numerosLargos.length > 0 || /\b(?:ahorros|corriente)\b/i.test(texto)) continue;
    const titulo = String(r.titulo || "").trim();
    const pregunta = /\?\s*$/.test(titulo) ? titulo : (r.preguntas.find((q) => /\?\s*$/.test(q.trim())) || r.preguntas[0] || titulo).trim();
    if (!pregunta) continue;
    const clave = pregunta.toLowerCase();
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    salida.push({ pregunta: /^¿/.test(pregunta) || !/\?$/.test(pregunta) ? pregunta : `¿${pregunta}`, respuesta: texto });
  }
  return salida;
}
