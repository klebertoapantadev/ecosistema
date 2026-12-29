// Herramientas agénticas estándar del Catálogo Comercial (comun_comercio)
// Expone herramientas MCP para que modelos de IA consulten productos, precios, fotos y stock.

import { crearManejadorMcp, type Herramienta } from "./mcp-servidor";
import { extraerBearerToken, validarTokenMcpConRpc, type ContextoTokenMcp } from "./tokens-mcp";

export interface ContextoMcpCatalogo {
  negocioId: string;
  tokenNombre: string;
  alcances: string[];
  token: string;
}

export interface ParametrosCotizarEnvioMcp {
  enlace_o_direccion?: string;
  lat?: number;
  lng?: number;
  retiro_en_local?: boolean;
  delivery_incluido_producto?: boolean;
  recargo_logistico_producto_usd?: number;
}

export interface OpcionesServidorMcpCatalogo {
  negocioPorDefecto: string;
  urlBaseTienda?: string;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  consultarProductos?: (negocioId: string) => Promise<any[]>;
  cotizarEnvio?: (negocioId: string, params: ParametrosCotizarEnvioMcp) => Promise<unknown>;
  consultarHorariosEntrega?: (
    negocioId: string,
    params: { fecha?: string }
  ) => Promise<unknown>;
  actualizarCamposVentaChat?: (
    negocioId: string,
    params: Record<string, unknown>
  ) => Promise<unknown>;
  crearPedidoPendienteYLinks?: (
    negocioId: string,
    params: Record<string, unknown>
  ) => Promise<unknown>;
  herramientasAdicionales?: Record<
    string,
    Herramienta<ContextoMcpCatalogo> & { alcanceRequerido?: string }
  >;
}

const URL_TIENDA_OFICIAL_POR_NEGOCIO: Record<string, string> = {
  tinkay: "https://www.tinkay.net",
  margaritas: "https://margaritas-web.vercel.app",
  tranqi: "https://tranqi-web.vercel.app",
  fastfix: "https://fastfix-web.vercel.app",
};

function normalizarSlugUrl(valor: unknown): string {
  return String(valor ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
}

function obtenerUrlBaseTiendaMcp(negocioId: string, urlBaseExplicita?: string): string {
  if (urlBaseExplicita && urlBaseExplicita.trim()) {
    return urlBaseExplicita.trim().replace(/\/+$/, "");
  }
  const clave = String(negocioId || "tinkay").trim().toLowerCase();
  return URL_TIENDA_OFICIAL_POR_NEGOCIO[clave] || URL_TIENDA_OFICIAL_POR_NEGOCIO.tinkay!;
}

function construirUrlCategoriaMcp(baseTienda: string, slugONombre: unknown): string | null {
  const slug = normalizarSlugUrl(slugONombre);
  if (!slug || slug === "todos" || slug === "cat-todos" || slug === "todas") return null;
  return `${baseTienda}/categoria/${encodeURIComponent(slug)}`;
}

function construirUrlProductoMcp(
  baseTienda: string,
  slugOIdProducto: unknown,
  skuVariante?: unknown
): string | null {
  const slug = normalizarSlugUrl(slugOIdProducto);
  if (!slug) return null;
  const baseProd = `${baseTienda}/producto/${encodeURIComponent(slug)}`;
  const sku = String(skuVariante ?? "").trim();
  return sku ? `${baseProd}?variante=${encodeURIComponent(sku)}` : baseProd;
}

// Palabras que no aportan a la búsqueda: "permiso de salida para mi hijo" busca "permiso salida hijo".
/** Palabras que casi todo el catálogo contiene: no sirven como filtro del enlace a la tienda. */
const PALABRAS_GENERICAS_FILTRO_URL = new Set([
  "flores", "flor", "floral", "florales", "arreglo", "arreglos", "detalle", "detalles", "regalo",
  "opciones", "catalogo", "productos", "producto", "bonito", "bonitos", "lindo", "lindos",
]);

/** Ocasiones: son el mejor filtro del enlace a la tienda cuando el cliente las menciona. */
const PALABRAS_OCASION_FILTRO_URL = new Set([
  "aniversario", "cumpleanos", "amor", "graduacion", "nacimiento", "agradecimiento", "condolencias",
  "madre", "mujer", "boda", "eventos", "recuperate", "pedida", "navidad",
]);

const PALABRAS_VACIAS = new Set([
  "de", "del", "la", "el", "los", "las", "un", "una", "para", "por", "mi", "con", "y", "a", "en",
]);

/** Minúsculas, sin tildes y con guiones (también bajos) como espacios: "Salida del País" → "salida del pais". */
export function normalizarTextoBusqueda(texto: unknown): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[-_]+/g, " ");
}

/** Palabras del término que cuentan para la búsqueda, sin repetidas ni palabras vacías. */
export function palabrasSignificativas(termino: string): string[] {
  const palabras = normalizarTextoBusqueda(termino)
    .split(/[^a-z0-9]+/)
    // Una sola letra está contenida en casi cualquier texto: no discrimina.
    .filter((p) => p.length > 1 && !PALABRAS_VACIAS.has(p));
  return [...new Set(palabras)];
}

// Formatea la receta/composición del producto o variante (solo ítems con cantidad > 0).
interface ItemRecetaMcp {
  clave?: string;
  nombre?: string;
  cantidad?: number;
  unidad?: string;
  aproximado?: boolean;
  max_colores?: number;
  maxColores?: number;
}

const PLURALES_RECETA_MCP: Record<string, { singular: string; plural: string }> = {
  rosas: { singular: "rosa", plural: "rosas" },
  girasoles: { singular: "girasol", plural: "girasoles" },
  orquideas: { singular: "orquídea", plural: "orquídeas" },
  gerberas: { singular: "gerbera", plural: "gerberas" },
  lirios: { singular: "lirio", plural: "lirios" },
};

function extraerItemsActivosRecetaMcp(raw: unknown): ItemRecetaMcp[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((it): it is ItemRecetaMcp => Boolean(it && typeof it === "object"))
    .filter((it) => Number(it.cantidad ?? 0) > 0);
}

function obtenerRecetaEfectivaMcp(p: any, v?: any): ItemRecetaMcp[] {
  const detProd = p?.pro_detalle_producto ?? {};
  const recetaMaster = extraerItemsActivosRecetaMcp(
    detProd.composicion_receta ??
      detProd.personalizacion_floral?.composicionReceta ??
      detProd.personalizacion_floral?.composicion_receta
  );
  if (!v) return recetaMaster;
  const detVar = v?.var_detalle_variante ?? {};
  const modoVar = String(detVar.personalizacion_floral_modo || "").toLowerCase();
  if (modoVar === "personalizado") {
    return extraerItemsActivosRecetaMcp(
      detVar.composicion_receta ??
        detVar.personalizacion_floral?.composicionReceta ??
        detVar.personalizacion_floral?.composicion_receta
    );
  }
  return recetaMaster;
}

function formatearComposicionRecetaMcp(items: ItemRecetaMcp[]): string {
  if (!items || items.length === 0) return "";
  const partes = items
    .map((it) => {
      const cant = Number(it.cantidad ?? 0);
      if (!(cant > 0)) return "";
      const clave = String(it.clave || "").trim().toLowerCase();
      const cat = PLURALES_RECETA_MCP[clave];
      const nombreItem = cat
        ? cant === 1
          ? cat.singular
          : cat.plural
        : String(it.nombre || it.clave || "").trim().toLowerCase();
      if (!nombreItem) return "";
      const prefijo = it.aproximado !== false ? "aprox. " : "";
      return `${prefijo}${cant} ${nombreItem}`;
    })
    .filter(Boolean);
  if (partes.length === 0) return "";
  const texto = partes.join(", ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Texto normalizado donde se busca cada palabra: nombre, slug, categoría, descripción, beneficios, etiquetas, usos, receta y variantes.
function textoBuscable(p: any): string {
  const detalle = p.pro_detalle_producto ?? {};
  const etiquetas = Array.isArray(detalle.etiquetas) ? detalle.etiquetas : [];
  const beneficios = Array.isArray(detalle.beneficios)
    ? detalle.beneficios
    : typeof detalle.beneficios === "string"
    ? [detalle.beneficios]
    : [];
  const usos = Array.isArray(detalle.usos)
    ? detalle.usos
    : Array.isArray(detalle.ocasiones)
    ? detalle.ocasiones
    : [];
  const catNombre = p.categoria?.ctg_nombre || p.categoria?.nombre || p.categoria_nombre;
  const catSlug = p.categoria?.ctg_slug || p.categoria?.slug;
  const composicionMasterTxt = formatearComposicionRecetaMcp(obtenerRecetaEfectivaMcp(p));
  const variantes = Array.isArray(p.variantes)
    ? p.variantes.flatMap((v: any) => [
        v.var_nombre || v.nombre,
        v.var_sku || v.sku,
        v.var_detalle_variante?.descripcion_corta,
        v.var_detalle_variante?.detalle,
        v.var_detalle_variante?.receta_bom,
        formatearComposicionRecetaMcp(obtenerRecetaEfectivaMcp(p, v)),
        ...(Array.isArray(v.var_detalle_variante?.beneficios_custom)
          ? v.var_detalle_variante.beneficios_custom
          : []),
        ...(Array.isArray(v.var_detalle_variante?.usos)
          ? v.var_detalle_variante.usos
          : []),
      ])
    : [];
  return normalizarTextoBusqueda(
    [
      p.pro_nombre || p.nombre,
      p.pro_slug || p.slug,
      catNombre,
      catSlug,
      p.pro_descripcion || p.descripcion,
      detalle.descripcion_corta,
      detalle.ocasion_recomendada,
      composicionMasterTxt,
      ...beneficios,
      ...etiquetas,
      ...usos,
      ...variantes,
    ]
      .filter(Boolean)
      .join(" "),
  );
}

/**
 * Filtra por las palabras del término y ordena por cuántas coinciden (más coincidencias primero;
 * los empates conservan el orden recibido). Un producto entra si coincide al menos una palabra.
 * Sin palabras significativas (término vacío o solo palabras vacías) devuelve la lista intacta.
 */
export function filtrarPorTermino<T>(productos: T[], termino: string): T[] {
  const palabras = palabrasSignificativas(termino);
  if (palabras.length === 0) return productos;

  return productos
    .map((producto) => {
      const texto = textoBuscable(producto);
      return { producto, puntuacion: palabras.filter((palabra) => texto.includes(palabra)).length };
    })
    .filter(({ puntuacion }) => puntuacion > 0)
    .sort((a, b) => b.puntuacion - a.puntuacion)
    .map(({ producto }) => producto);
}

/** Una variante es destacada si lo marca su detalle; si no lo indica, hereda el destacado del producto. */
export function esVarianteDestacadaMcp(producto: any, variante: any): boolean {
  const propio = variante?.var_detalle_variante?.destacado ?? variante?.destacado;
  return typeof propio === "boolean" ? propio : Boolean(producto?.pro_destacado ?? producto?.destacado);
}

/** Un producto es destacado si lo está el producto o alguna de sus variantes activas. */
export function esProductoDestacadoMcp(producto: any): boolean {
  if (Boolean(producto?.pro_destacado ?? producto?.destacado)) return true;
  const variantes = Array.isArray(producto?.variantes) ? producto.variantes : [];
  return variantes.some(
    (v: any) => v?.var_activo !== false && (v?.var_detalle_variante?.destacado ?? v?.destacado) === true
  );
}

/**
 * Orden de recomendación: primero lo que coincide con más palabras de la búsqueda y, entre
 * iguales, los destacados primero. Los empates conservan el orden recibido.
 */
export function ordenarDestacadosPrimeroMcp<T>(productos: T[], termino?: string): T[] {
  const palabras = palabrasSignificativas(termino || "");
  return productos
    .map((producto, indice) => ({
      producto,
      indice,
      puntuacion:
        palabras.length > 0
          ? palabras.filter((palabra) => textoBuscable(producto).includes(palabra)).length
          : 0,
      destacado: esProductoDestacadoMcp(producto) ? 1 : 0,
    }))
    .sort((a, b) => b.puntuacion - a.puntuacion || b.destacado - a.destacado || a.indice - b.indice)
    .map(({ producto }) => producto);
}

export function crearServidorMcpCatalogo(opciones: OpcionesServidorMcpCatalogo) {
  const { negocioPorDefecto } = opciones;

  function obtenerSupabaseConfig() {
    const url = (
      opciones.supabaseUrl ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      "https://oaybbpdxhlxjbpwnoymy.supabase.co"
    ).replace(/\/$/, "");

    const key =
      (opciones.supabaseAnonKey && opciones.supabaseAnonKey.trim().length > 0 ? opciones.supabaseAnonKey : "") ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      "sb_publishable_vC-t-FcOQ2Q5_XkTCcPKdQ_bveIh5YS";

    return { url, key };
  }

  async function obtenerListaProductos(negocioId: string, canal?: string): Promise<any[]> {
    if (typeof opciones.consultarProductos === "function") {
      try {
        const prods = await opciones.consultarProductos(negocioId);
        if (Array.isArray(prods) && prods.length > 0) {
          return prods;
        }
      } catch (err) {
        console.error("[@eco/agentes-ia] Error en consultarProductos inyectado:", err);
      }
    }

    const { url, key } = obtenerSupabaseConfig();

    // 1. Intentar primero RPC de base de datos directa
    try {
      const resRpc = await fetch(`${url}/rest/v1/rpc/com_fn_obtener_catalogo_productos`, {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_negocio: negocioId,
          p_canal: canal && canal !== "todos" && canal !== "TODOS" ? canal.toUpperCase().trim() : null,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (resRpc.ok) {
        const data = await resRpc.json();
        if (Array.isArray(data) && data.length > 0) {
          return data;
        }
      }
    } catch {
      // Fallback
    }

    // 2. Consulta directa REST a com_producto
    try {
      const res = await fetch(
        `${url}/rest/v1/com_producto?pro_negocio=eq.${negocioId}&pro_activo=eq.true&select=pro_id,pro_nombre,pro_slug,pro_tipo,pro_descripcion,pro_detalle_producto,com_variante(*)&order=pro_destacado.desc`,
        {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            "Accept-Profile": "comun_comercio",
          },
          signal: AbortSignal.timeout(8000),
        }
      );
      if (res.ok) {
        return await res.json();
      }
    } catch {
      // Fallback
    }
    return [];
  }

  const herramientas: Record<string, Herramienta<ContextoMcpCatalogo>> = {
    consultar_catalogo: {
      descripcion:
        "Busca productos, ramos, sets de eventos, servicios y tarifas del catálogo oficial con precios, fotos y variantes. " +
        "REGLA ESTRICTA DE ENLACES: NO incluyas URL individual por cada producto. Si tus instrucciones del sistema ya traen un enlace de catálogo ([REGLA DE ENLACES] o «comparte EXACTAMENTE este enlace»), usa SIEMPRE ese enlace sin cambiarlo (lleva el código para volver al chat). Solo si no lo traen, comparte `url_tienda_filtro_sugerido` una vez, después de mostrar opciones (máximo 3). " +
        "pvp_total_usd es el precio final con IVA; frecuencia indica si se cobra de forma recurrente (p. ej. MENSUAL) o es un pago único (null). " +
        "ORDEN AL RECOMENDAR: 1) arreglos de entrega inmediata que te indiquen tus instrucciones (si hay), 2) productos y variantes con destacado: true (vienen primero), 3) el resto.",
      esquema: {
        type: "object",
        properties: {
          termino: {
            type: "string",
            description:
              "Texto de búsqueda: palabra clave o frase natural (ej. 'rosas rojas', 'coreano', 'eventos', 'cartel bienvenida', 'divorcio'). " +
              "Cada palabra se busca por separado, sin distinguir tildes; primero salen los productos que coinciden con más palabras.",
          },
          categoria: {
            type: "string",
            description: "Slug o nombre de categoría (ej. 'eventos', 'box-florales', 'condolencias', 'cumpleanos', 'corporativo')",
          },
          presupuesto_max_usd: {
            type: "number",
            description: "Presupuesto máximo del cliente en dólares (USD)",
          },
          uso: {
            type: "string",
            description: "Uso, aplicación o escenario recomendado (ej. 'cumpleanos', 'aniversario', 'amor', 'pedida_mano', 'recuperate', 'condolencias', 'creacion_empresa', 'fuga_agua')",
          },
          ocasion: {
            type: "string",
            description: "Alias de 'uso' para floristería (ej. 'aniversario', 'condolencias', 'grado', 'cumpleanos', 'eventos')",
          },
          canal: {
            type: "string",
            description: "Canal de visibilidad para filtrar productos: 'ECOMMERCE_WEB', 'APP_CLIENTES', 'CHATBOT_WEB', 'CHATBOT_APP', 'CHATBOT_WHATSAPP', 'OTROS_API' o 'todos'",
          },
        },
      },
      async ejecutar(args, ctx) {
        const baseTienda = obtenerUrlBaseTiendaMcp(ctx.negocioId, opciones.urlBaseTienda);
        const canalParam = typeof args.canal === "string" ? args.canal : undefined;
        const prods = await obtenerListaProductos(ctx.negocioId, canalParam);
        if (!prods || prods.length === 0) {
          return { error: "No se encontraron productos disponibles en el catálogo para este negocio." };
        }

        let filtrados = [...prods];

        if (args.canal && typeof args.canal === "string" && args.canal.toLowerCase() !== "todos") {
          const canalBuscado = args.canal.toUpperCase().trim();
          filtrados = filtrados.filter((p) => {
            const canales: string[] =
              p.canales_visibilidad ||
              p.pro_detalle_producto?.canales_visibilidad || [
                "ECOMMERCE_WEB",
                "APP_CLIENTES",
                "CHATBOT_WEB",
                "CHATBOT_APP",
                "CHATBOT_WHATSAPP",
                "OTROS_API",
              ];
            return canales.includes(canalBuscado);
          });
        }

        if (typeof args.termino === "string") {
          filtrados = filtrarPorTermino(filtrados, args.termino);
        }

        const criterioUso = normalizarTextoBusqueda(
          args.uso || args.ocasion || args.categoria || ""
        ).trim();
        if (criterioUso) {
          filtrados = filtrados.filter((p) => {
            const slugCat = normalizarTextoBusqueda(p.categoria?.ctg_slug || p.categoria?.slug || "");
            const nomCat = normalizarTextoBusqueda(p.categoria?.ctg_nombre || p.categoria?.nombre || "");
            const tags = Array.isArray(p.pro_detalle_producto?.etiquetas)
              ? p.pro_detalle_producto.etiquetas.map((t: string) => normalizarTextoBusqueda(t))
              : [];
            const usos = Array.isArray(p.pro_detalle_producto?.usos)
              ? p.pro_detalle_producto.usos.map((u: string) => normalizarTextoBusqueda(u))
              : Array.isArray(p.pro_detalle_producto?.ocasiones)
              ? p.pro_detalle_producto.ocasiones.map((u: string) => normalizarTextoBusqueda(u))
              : [];
            const desc = normalizarTextoBusqueda(p.pro_descripcion || "");

            const matchUso = usos.some((u: string) => Boolean(u) && (u.includes(criterioUso) || criterioUso.includes(u)));
            const matchTag = tags.some((t: string) => Boolean(t) && (t.includes(criterioUso) || criterioUso.includes(t)));

            return matchUso || matchTag || slugCat.includes(criterioUso) || nomCat.includes(criterioUso) || desc.includes(criterioUso);
          });
        }

        if (typeof args.presupuesto_max_usd === "number" && args.presupuesto_max_usd > 0) {
          const max = args.presupuesto_max_usd;
          filtrados = filtrados.filter((p) => {
            const variantes = Array.isArray(p.variantes) ? p.variantes : [];
            if (variantes.length === 0) return true;
            const minPrecio = Math.min(...variantes.map((v: any) => Number(v.precio_total ?? v.pvp_total_usd ?? v.var_precio ?? v.precio ?? 0)));
            return minPrecio <= max;
          });
        }

        // La búsqueda de la tienda suma resultados por palabra (OR): con varias palabras muestra casi
        // todo el catálogo. Se usa UNA sola palabra, la más específica (ocasión/uso primero) y sin genéricas.
        const palabrasFiltroUrl = Array.from(
          new Set([
            ...palabrasSignificativas(typeof args.ocasion === "string" ? args.ocasion : ""),
            ...palabrasSignificativas(typeof args.uso === "string" ? args.uso : ""),
            ...palabrasSignificativas(typeof args.termino === "string" ? args.termino : ""),
            ...palabrasSignificativas(typeof args.categoria === "string" ? args.categoria : ""),
          ])
        )
          .filter((p) => !PALABRAS_GENERICAS_FILTRO_URL.has(p))
          .sort(
            (a, b) =>
              Number(PALABRAS_OCASION_FILTRO_URL.has(b)) - Number(PALABRAS_OCASION_FILTRO_URL.has(a))
          )
          .slice(0, 1);
        const urlTiendaFiltroSugerido =
          palabrasFiltroUrl.length > 0
            ? `${baseTienda}/?buscar=${palabrasFiltroUrl.map((p) => encodeURIComponent(p)).join("+")}`
            : `${baseTienda}/#catalogo`;

        filtrados = ordenarDestacadosPrimeroMcp(
          filtrados,
          typeof args.termino === "string" ? args.termino : ""
        );

        return {
          total_encontrados: filtrados.length,
          negocio: ctx.negocioId,
          url_tienda_filtro_sugerido: urlTiendaFiltroSugerido,
          orden_recomendacion:
            "Los productos vienen ordenados: primero los destacados (destacado: true). Recomienda primero los arreglos de entrega inmediata que te indiquen tus instrucciones (si hay), luego los destacados y después el resto.",
          instruccion_enlaces:
            "NO incluyas URL individual por producto. Si tus instrucciones del sistema traen un enlace de catálogo, usa ESE enlace exacto y no este. Si no, comparte url_tienda_filtro_sugerido SOLO UNA VEZ en toda la conversación después de mostrar opciones (máx. 3).",
          productos: filtrados.map((p) => {
            const catNombre =
              p.categoria?.ctg_nombre || p.categoria?.nombre || p.categoria_nombre || null;
            const listaVariantes = Array.isArray(p.variantes) ? p.variantes : [];
            const compMasterTxt = formatearComposicionRecetaMcp(obtenerRecetaEfectivaMcp(p));

            return {
              id: p.pro_id || p.id || p.producto_id,
              nombre: p.pro_nombre || p.nombre,
              slug: p.pro_slug || p.slug,
              descripcion: p.pro_descripcion || p.descripcion,
              ...(compMasterTxt ? { composicion: compMasterTxt } : {}),
              tipo: p.pro_tipo || p.tipo,
              destacado: esProductoDestacadoMcp(p),
              es_combo: Boolean(p.pro_detalle_producto?.es_combo),
              combo_componentes: Array.isArray(p.pro_detalle_producto?.combo_componentes)
                ? p.pro_detalle_producto.combo_componentes
                : undefined,
              categoria: catNombre,
              album_fotos_url: p.pro_detalle_producto?.album_fotos_url || p.album_fotos_url || null,
              portada_url: p.pro_detalle_producto?.imagen_url || p.portada_url || null,
              tipo_oferta: p.pro_tipo || p.tipo || "FISICO",
              es_renta: Boolean(
                p.pro_detalle_producto?.es_renta === true ||
                  String(p.pro_tipo || "").toUpperCase().includes("RENTA") ||
                  String(p.pro_tipo || "").toUpperCase().includes("ALQUILER")
              ),
              condiciones_renta: p.pro_detalle_producto?.renta_config || null,
              delivery_incluido: p.pro_detalle_producto?.logistica?.delivery_incluido ?? p.delivery_incluido ?? false,
              usos: p.pro_detalle_producto?.usos || p.pro_detalle_producto?.ocasiones || [],
              etiquetas: p.pro_detalle_producto?.etiquetas || [],
              canales_visibilidad:
                p.canales_visibilidad ||
                p.pro_detalle_producto?.canales_visibilidad || [
                  "ECOMMERCE_WEB",
                  "APP_CLIENTES",
                  "CHATBOT_WEB",
                  "CHATBOT_APP",
                  "CHATBOT_WHATSAPP",
                  "OTROS_API",
                ],
              // Variantes destacadas primero (las demás conservan su orden).
              variantes: listaVariantes
                .map((v: any, i: number) => ({ v, i, d: esVarianteDestacadaMcp(p, v) ? 1 : 0 }))
                .sort((a: any, b: any) => b.d - a.d || a.i - b.i)
                .map(({ v }: any) => v)
                .map((v: any) => {
                const base = Number(v.var_precio ?? v.precio ?? v.precio_base_usd ?? 0);
                const tarifaIva = Number(
                  v.var_tarifa_iva_porcentaje ??
                  v.tarifa_iva ??
                  p.pro_detalle_producto?.tarifa_iva_predeterminada ??
                  0
                );
                const montoIva = Number(v.monto_iva ?? v.monto_iva_usd ?? ((base * tarifaIva) / 100));
                const pvpTotal = Number(v.precio_total ?? v.pvp_total_usd ?? (base + montoIva));
                const skuVar = v.var_sku || v.sku;
                const compVarTxt = formatearComposicionRecetaMcp(obtenerRecetaEfectivaMcp(p, v));

                return {
                  id: v.var_id || v.id || v.variante_id,
                  sku: skuVar,
                  nombre: v.var_nombre || v.nombre,
                  ...(compVarTxt ? { composicion: compVarTxt } : {}),
                  base_imponible_usd: base,
                  tarifa_iva: tarifaIva,
                  monto_iva_usd: Number(montoIva.toFixed(2)),
                  pvp_total_usd: Number(pvpTotal.toFixed(2)),
                  escalas_volumen: Array.isArray(v.var_detalle_variante?.escalas_volumen)
                    ? v.var_detalle_variante.escalas_volumen
                    : undefined,
                  frecuencia: v.var_frecuencia_recurrencia ?? v.frecuencia ?? null,
                  foto_variante_url: v.var_detalle_variante?.portada_url || v.foto_variante_url || null,
                  destacado: esVarianteDestacadaMcp(p, v),
                };
              }),
            };
          }),
        };
      },
    },

    detalle_producto: {
      descripcion:
        "Obtiene los detalles completos y los enlaces directos a la tienda (`url_tienda_producto`, `url_tienda_variante`) de un producto o servicio por su identificador, slug o nombre.",
      esquema: {
        type: "object",
        properties: {
          slug_o_id: {
            type: "string",
            description: "Slug, UUID o nombre del producto/servicio (ej. 'cartel-bienvenida', 'tinkay-bouq-coreano')",
          },
        },
        required: ["slug_o_id"],
      },
      async ejecutar(args, ctx) {
        const baseTienda = obtenerUrlBaseTiendaMcp(ctx.negocioId, opciones.urlBaseTienda);
        const slugOId = String(args.slug_o_id ?? "").trim().toLowerCase();
        if (!slugOId) {
          return { error: "El parámetro slug_o_id es obligatorio." };
        }

        const prods = await obtenerListaProductos(ctx.negocioId);
        const normBuscado = normalizarTextoBusqueda(slugOId);
        const encontrado =
          prods.find((p) => {
            const id = String(p.pro_id || p.id || p.producto_id || "").toLowerCase();
            const slug = String(p.pro_slug || p.slug || "").toLowerCase();
            return id === slugOId || slug === slugOId;
          }) ||
          prods.find((p) => {
            const nom = normalizarTextoBusqueda(p.pro_nombre || p.nombre || "");
            return Boolean(nom && normBuscado && (nom === normBuscado || nom.includes(normBuscado)));
          });

        if (encontrado) {
          const prodSlug = encontrado.pro_slug || encontrado.slug || encontrado.pro_id || encontrado.id;
          const catNombre =
            encontrado.categoria?.ctg_nombre ||
            encontrado.categoria?.nombre ||
            encontrado.categoria_nombre ||
            null;
          const catSlug =
            encontrado.categoria?.ctg_slug || encontrado.categoria?.slug || catNombre;
          const listaVariantes = Array.isArray(encontrado.variantes) ? encontrado.variantes : [];
          const compDetMasterTxt = formatearComposicionRecetaMcp(
            obtenerRecetaEfectivaMcp(encontrado)
          );

          return {
            id: encontrado.pro_id || encontrado.id || encontrado.producto_id,
            nombre: encontrado.pro_nombre || encontrado.nombre,
            slug: encontrado.pro_slug || encontrado.slug,
            url_tienda_producto: construirUrlProductoMcp(baseTienda, prodSlug),
            url_tienda_categoria: construirUrlCategoriaMcp(baseTienda, catSlug),
            descripcion: encontrado.pro_descripcion || encontrado.descripcion,
            ...(compDetMasterTxt ? { composicion: compDetMasterTxt } : {}),
            tipo: encontrado.pro_tipo || encontrado.tipo,
            es_renta: Boolean(
              encontrado.pro_detalle_producto?.es_renta === true ||
                String(encontrado.pro_tipo || "").toUpperCase().includes("RENTA") ||
                String(encontrado.pro_tipo || "").toUpperCase().includes("ALQUILER")
            ),
            condiciones_renta: encontrado.pro_detalle_producto?.renta_config || null,
            destacado: encontrado.pro_destacado ?? false,
            categoria: catNombre,
            canales_visibilidad:
              encontrado.canales_visibilidad ||
              encontrado.pro_detalle_producto?.canales_visibilidad || [
                "ECOMMERCE_WEB",
                "APP_CLIENTES",
                "CHATBOT_WEB",
                "CHATBOT_APP",
                "CHATBOT_WHATSAPP",
                "OTROS_API",
              ],
            detalle_producto: encontrado.pro_detalle_producto || {},
            variantes: listaVariantes.map((v: any) => {
              const base = Number(v.var_precio ?? v.precio ?? v.precio_base_usd ?? 0);
              const tarifaIva = Number(
                v.var_tarifa_iva_porcentaje ??
                v.tarifa_iva ??
                encontrado.pro_detalle_producto?.tarifa_iva_predeterminada ??
                0
              );
              const montoIva = Number(v.monto_iva ?? v.monto_iva_usd ?? ((base * tarifaIva) / 100));
              const pvpTotal = Number(v.precio_total ?? v.pvp_total_usd ?? (base + montoIva));
              const skuVar = v.var_sku || v.sku;
              const compDetVarTxt = formatearComposicionRecetaMcp(
                obtenerRecetaEfectivaMcp(encontrado, v)
              );

              return {
                id: v.var_id || v.id || v.variante_id,
                sku: skuVar,
                nombre: v.var_nombre || v.nombre,
                ...(compDetVarTxt ? { composicion: compDetVarTxt } : {}),
                url_tienda_variante: construirUrlProductoMcp(
                  baseTienda,
                  prodSlug,
                  listaVariantes.length > 1 ? skuVar : undefined
                ),
                base_imponible_usd: base,
                tarifa_iva: tarifaIva,
                monto_iva_usd: Number(montoIva.toFixed(2)),
                pvp_total_usd: Number(pvpTotal.toFixed(2)),
                frecuencia: v.var_frecuencia_recurrencia ?? v.frecuencia ?? null,
                detalle_variante: v.var_detalle_variante || {},
              };
            }),
          };
        }

        return { error: `Producto no encontrado para '${args.slug_o_id}'` };
      },
    },

    obtener_enlaces_tienda: {
      descripcion:
        "Genera enlaces directos (Deep Links) al E-Commerce para redirigir al cliente por WhatsApp o Chat Web hacia una categoría específica (ej. 'eventos', 'box florales', 'condolencias') o directamente a la ventana de un producto específico.",
      esquema: {
        type: "object",
        properties: {
          categoria: {
            type: "string",
            description: "Opcional. Nombre o slug de la categoría cuyo link se desea obtener (ej. 'eventos', 'box florales', 'estilo coreano', 'condolencias'). Si se omite, lista todas las categorías activas con sus links.",
          },
          producto: {
            type: "string",
            description: "Opcional. Nombre, slug o SKU del producto cuyo link directo se desea obtener (ej. 'cartel bienvenida', 'backing media luna').",
          },
        },
      },
      async ejecutar(args, ctx) {
        const baseTienda = obtenerUrlBaseTiendaMcp(ctx.negocioId, opciones.urlBaseTienda);
        const prods = await obtenerListaProductos(ctx.negocioId, "ECOMMERCE_WEB");

        const mapaCategorias = new Map<string, { nombre: string; slug: string; url: string; total_productos: number }>();
        for (const p of prods) {
          const catNom = String(p.categoria?.ctg_nombre || p.categoria?.nombre || p.categoria_nombre || "").trim();
          const catSlugRaw = String(p.categoria?.ctg_slug || p.categoria?.slug || catNom).trim();
          const slugNorm = normalizarSlugUrl(catSlugRaw);
          if (!catNom || !slugNorm || slugNorm.includes("extra")) continue;
          const urlCat = construirUrlCategoriaMcp(baseTienda, slugNorm);
          if (!urlCat) continue;
          const existente = mapaCategorias.get(slugNorm);
          if (existente) {
            existente.total_productos += 1;
          } else {
            mapaCategorias.set(slugNorm, {
              nombre: catNom,
              slug: slugNorm,
              url: urlCat,
              total_productos: 1,
            });
          }
        }

        let categoriasRes = Array.from(mapaCategorias.values());
        if (typeof args.categoria === "string" && args.categoria.trim()) {
          const busqCat = normalizarTextoBusqueda(args.categoria);
          const filtradasCat = categoriasRes.filter((c) => {
            const n = normalizarTextoBusqueda(`${c.nombre} ${c.slug}`);
            return n.includes(busqCat) || busqCat.includes(normalizarTextoBusqueda(c.nombre));
          });
          if (filtradasCat.length > 0) {
            categoriasRes = filtradasCat;
          } else {
            const urlDirecta = construirUrlCategoriaMcp(baseTienda, args.categoria);
            if (urlDirecta) {
              categoriasRes = [
                {
                  nombre: args.categoria.trim(),
                  slug: normalizarSlugUrl(args.categoria),
                  url: urlDirecta,
                  total_productos: 0,
                },
              ];
            }
          }
        }

        let productosRes: Array<{
          nombre: string;
          slug: string;
          url: string | null;
          pvp_desde_usd: number;
          variantes?: Array<{ nombre: string; sku: string; pvp_usd: number; url: string | null }>;
        }> = [];

        if (typeof args.producto === "string" && args.producto.trim()) {
          const prodsCoincidentes = filtrarPorTermino(prods, args.producto).slice(0, 6);
          productosRes = prodsCoincidentes.map((p) => {
            const prodSlug = p.pro_slug || p.slug || p.pro_id || p.id;
            const listaVars = Array.isArray(p.variantes) ? p.variantes : [];
            const precios = listaVars.map((v: any) =>
              Number(v.precio_total ?? v.pvp_total_usd ?? v.var_precio ?? 0)
            );
            return {
              nombre: p.pro_nombre || p.nombre,
              slug: prodSlug,
              url: construirUrlProductoMcp(baseTienda, prodSlug),
              pvp_desde_usd: precios.length > 0 ? Math.min(...precios) : 0,
              ...(listaVars.length > 1
                ? {
                    variantes: listaVars.map((v: any) => ({
                      nombre: v.var_nombre || v.nombre,
                      sku: v.var_sku || v.sku,
                      pvp_usd: Number(v.precio_total ?? v.pvp_total_usd ?? v.var_precio ?? 0),
                      url: construirUrlProductoMcp(baseTienda, prodSlug, v.var_sku || v.sku),
                    })),
                  }
                : {}),
            };
          });
        }

        return {
          negocio: ctx.negocioId,
          url_tienda_inicio: `${baseTienda}/#catalogo`,
          categorias: categoriasRes,
          ...(productosRes.length > 0 ? { productos: productosRes } : {}),
        };
      },
    },
  };

  const herramientasFinales: Record<string, Herramienta<ContextoMcpCatalogo>> = {
    ...herramientas,
  };

  if (typeof opciones.cotizarEnvio === "function") {
    const cotizarFn = opciones.cotizarEnvio;
    herramientasFinales.cotizar_envio_domicilio = {
      descripcion:
        "Calcula el costo exacto de envío a domicilio o retiro gratis en tienda según un enlace GPS (Google Maps, Apple Maps, Waze), " +
        "coordenadas de ubicación de WhatsApp (lat, lng) o dirección/sector en Pichincha, Ecuador. " +
        "Retorna la zona detectada (ej. Centro-Norte de Quito con Envío Gratis, Cumbayá, Tumbaco, Valle de los Chillos), " +
        "el costo final de delivery para el cliente y, cuando el negocio lo habilita, la distancia en kilómetros. " +
        "Nunca expongas fórmulas internas al cliente; informa únicamente el costo final y lo permitido por mostrar_kilometros_cliente.",
      esquema: {
        type: "object",
        properties: {
          enlace_o_direccion: {
            type: "string",
            description:
              "URL de Google Maps (incluye links cortos maps.app.goo.gl), Apple Maps, Waze, coordenadas 'lat,lng' o sector/dirección en Pichincha (ej. 'Parque La Carolina', 'Scala Shopping Cumbayá').",
          },
          lat: {
            type: "number",
            description: "Latitud GPS opcional cuando el cliente envía pin nativo de ubicación (ej. desde WhatsApp).",
          },
          lng: {
            type: "number",
            description: "Longitud GPS opcional cuando el cliente envía pin nativo de ubicación (ej. desde WhatsApp).",
          },
          retiro_en_local: {
            type: "boolean",
            description: "true si el cliente indica que retirará el pedido directamente en la tienda física (costo $0.00).",
          },
          delivery_incluido_producto: {
            type: "boolean",
            description: "Por defecto true. Enviar false únicamente si el producto consultado no incluye subsidio base de envío.",
          },
          recargo_logistico_producto_usd: {
            type: "number",
            description: "Recargo logístico adicional de un arreglo monumental específico en USD (opcional, por defecto 0).",
          },
        },
      },
      async ejecutar(args, ctx) {
        return await cotizarFn(ctx.negocioId, {
          enlace_o_direccion:
            typeof args.enlace_o_direccion === "string" ? args.enlace_o_direccion : undefined,
          lat: typeof args.lat === "number" ? args.lat : undefined,
          lng: typeof args.lng === "number" ? args.lng : undefined,
          retiro_en_local: typeof args.retiro_en_local === "boolean" ? args.retiro_en_local : false,
          delivery_incluido_producto:
            typeof args.delivery_incluido_producto === "boolean"
              ? args.delivery_incluido_producto
              : true,
          recargo_logistico_producto_usd:
            typeof args.recargo_logistico_producto_usd === "number"
              ? args.recargo_logistico_producto_usd
              : 0,
        });
      },
    };
  }

  if (typeof opciones.consultarHorariosEntrega === "function") {
    const consultarHorariosFn = opciones.consultarHorariosEntrega;
    herramientasFinales.consultar_horarios_entrega = {
      descripcion:
        "Consulta los rangos de horarios de entrega disponibles para una fecha específica (YYYY-MM-DD, zona horaria Ecuador). " +
        "Aplica automáticamente el calendario de fechas especiales del negocio (por ejemplo San Valentín 14 de Febrero o Día de la Madre, donde solo hay 2 bloques y no hay hora exacta) " +
        "y descarta franjas ya vencidas si la fecha es hoy. Llámala SIEMPRE antes de ofrecer rangos de horarios al cliente.",
      esquema: {
        type: "object",
        properties: {
          fecha: {
            type: "string",
            description:
              "Fecha de entrega deseada en formato YYYY-MM-DD (ej. '2027-02-14'). Si se omite, consulta los horarios disponibles para hoy en Ecuador.",
          },
        },
      },
      async ejecutar(args, ctx) {
        return await consultarHorariosFn(ctx.negocioId, {
          fecha: typeof args.fecha === "string" ? args.fecha.trim() : undefined,
        });
      },
    };
  }

  if (typeof opciones.actualizarCamposVentaChat === "function") {
    const actualizarFn = opciones.actualizarCamposVentaChat;
    herramientasFinales.actualizar_campos_venta_chat = {
      descripcion:
        "Guarda progresivamente los campos útiles de venta y entrega en el panel del chat (producto, detalles, precios, extras, costo de envío, fecha, rango horario, sector, dirección, destinatario, dedicatoria). " +
        "Llámala cada vez que el cliente confirme un dato clave (pasa el chat_id que viene en [USUARIO ACTUAL: chat_id=...]).",
      esquema: {
        type: "object",
        properties: {
          chat_id: { type: "string", description: "UUID del chat actual (tomado de [USUARIO ACTUAL: chat_id=...])." },
          clasificacion_pedido: {
            type: "string",
            description: "FLORISTERIA_OCASIONES, CONDOLENCIAS, EVENTOS o EXEQUIALES.",
          },
          producto: { type: "string", description: "Nombre del arreglo elegido." },
          preferencias_detalle: { type: "string", description: "Colores de rosas/base, tamaño, cinta o notas de taller." },
          precio_producto: { type: "number", description: "Precio PVP del arreglo en USD." },
          extras: { type: "string", description: "Complementos elegidos (chocolates, globo, mariposas, foto impresa)." },
          precio_extras: { type: "number", description: "Total de extras en USD." },
          costo_envio: { type: "number", description: "Costo de envío en USD." },
          fecha_entrega: { type: "string", description: "Fecha de entrega YYYY-MM-DD." },
          franja_hora: { type: "string", description: "Rango elegido (ej. A) 09:00 - 13:00, B) 13:00 - 17:00, C) 17:00 - 20:00)." },
          sector: { type: "string", description: "Sector o zona detectada." },
          direccion_referencia: { type: "string", description: "Dirección escrita o sala de velación." },
          ubicacion_url: { type: "string", description: "Enlace Google Maps / Waze." },
          nombre_cliente: { type: "string", description: "Nombre de quien compra." },
          quien_recibe: { type: "string", description: "Nombre y celular de quien recibe (o nombre del fallecido en condolencias)." },
          dedicatoria_tarjeta: { type: "string", description: "Texto para la tarjeta impresa." },
        },
        required: ["chat_id"],
      },
      async ejecutar(args, ctx) {
        return await actualizarFn(ctx.negocioId, args);
      },
    };
  }

  if (typeof opciones.crearPedidoPendienteYLinks === "function") {
    const crearPedidoFn = opciones.crearPedidoPendienteYLinks;
    herramientasFinales.crear_pedido_pendiente_y_links = {
      descripcion:
        "Crea el pedido en estado PENDIENTE_PAGO y genera: (1) el link para que el cliente vea los detalles completos de su pedido y pague con Tarjeta (Plux) o suba comprobante, " +
        "(2) el link interactivo para mirar y editar su tarjeta impresa, y (3) si eligió transferencia, los datos bancarios / DeUna oficiales. " +
        "Llámala al cierre cuando el cliente haya confirmado arreglo, entrega y método de pago (transferencia o tarjeta). " +
        "En tu respuesta NUNCA copies números de cuenta, titular ni RUC: escribe la etiqueta [DATOS_PAGO] y el sistema pone los datos oficiales.",
      esquema: {
        type: "object",
        properties: {
          chat_id: { type: "string", description: "UUID del chat actual." },
          concepto: { type: "string", description: "Resumen corto del pedido (ej. 'Box Mediano Rosas + Ferrero + Envío')." },
          monto_total_usd: { type: "number", description: "Total final a pagar en USD." },
          costo_envio_usd: { type: "number", description: "Costo de envío incluido en el total (opcional)." },
          metodo_pago: { type: "string", enum: ["transferencia", "tarjeta"], description: "Método elegido por el cliente." },
          cliente_nombre: { type: "string", description: "Nombre del comprador." },
          cliente_telefono: { type: "string", description: "Teléfono del comprador." },
          cliente_correo: { type: "string", description: "Correo del comprador (si lo dio)." },
          quien_recibe: { type: "string", description: "Nombre y teléfono de quien recibe." },
          fecha_entrega: { type: "string", description: "Fecha YYYY-MM-DD." },
          franja_hora: { type: "string", description: "Rango de entrega." },
          direccion_entrega: { type: "string", description: "Dirección y referencia." },
          dedicatoria_tarjeta: { type: "string", description: "Mensaje de la tarjeta impresa." },
          ocasion: { type: "string", description: "Motivo (Amor, Cumpleaños, Aniversario, Condolencias, etc.)." },
        },
        required: ["concepto", "monto_total_usd"],
      },
      async ejecutar(args, ctx) {
        return await crearPedidoFn(ctx.negocioId, args);
      },
    };
  }

  if (opciones.herramientasAdicionales) {
    for (const [clave, h] of Object.entries(opciones.herramientasAdicionales)) {
      if (h.alcanceRequerido) {
        const alcance = h.alcanceRequerido;
        herramientasFinales[clave] = {
          descripcion: h.descripcion,
          esquema: h.esquema,
          async ejecutar(argumentos, contexto) {
            if (!contexto.alcances.includes(alcance) && !contexto.alcances.includes("*")) {
              return { error: `El token no tiene el alcance ${alcance}.` };
            }
            return h.ejecutar(argumentos, contexto);
          },
        };
      } else {
        herramientasFinales[clave] = h;
      }
    }
  }

  return crearManejadorMcp<ContextoMcpCatalogo>({
    nombre: `mcp-catalogo-${negocioPorDefecto}`,
    version: "1.0.0",
    herramientas: herramientasFinales,
    async autenticar(peticion: Request) {
      const token = extraerBearerToken(peticion);
      if (!token) return null;

      const { url, key } = obtenerSupabaseConfig();
      const validacion = await validarTokenMcpConRpc(
        token,
        url,
        key,
        "catalogo:leer"
      );

      if (!validacion || !validacion.valido || !validacion.negocioId) {
        return null;
      }

      return {
        negocioId: validacion.negocioId,
        tokenNombre: validacion.nombre ?? "Token MCP",
        alcances: validacion.alcances ?? [],
        token,
      };
    },
  });
}

