import {
  construirLlmsTxt,
  construirUrlWhatsappTienda,
  normalizarHorariosReparto,
} from '@eco/comercio';
import { cargarCatalogoDinamicoTinkay } from '../../modulos/ecommerce/servicio-catalogo-servidor';
import {
  CLASIFICACIONES_PRINCIPALES_TINKAY,
  esProductoExtraOComplemento,
  productoCoincideConCategoria,
} from '../../modulos/ecommerce/filtrado-catalogo';
import {
  URL_BASE_TINKAY,
  cargarConfiguracionLogisticaTinkay,
  cargarDatosNegocioTinkay,
  productosPublicosTinkay,
} from '../../modulos/ecommerce/presencia-tinkay';

export const runtime = 'nodejs';
export const revalidate = 1800;

/**
 * llms.txt: resumen de la tienda para asistentes de IA (quiénes somos, cómo comprar, entregas
 * y el catálogo con precios). Se arma con los mismos datos que la tienda.
 */
export async function GET() {
  const [negocio, config, catalogo] = await Promise.all([
    cargarDatosNegocioTinkay(),
    cargarConfiguracionLogisticaTinkay(),
    cargarCatalogoDinamicoTinkay().catch(() => ({ productos: [], categorias: [] })),
  ]);
  const productos = catalogo.productos.filter((p) => !esProductoExtraOComplemento(p));
  const usados = new Set<string>();
  const categorias: Parameters<typeof construirLlmsTxt>[0]['categorias'] = [];

  const agregarGrupo = (nombre: string, slug: string, catId: string) => {
    const delGrupo = productos.filter(
      (p) => !usados.has(p.id) && productoCoincideConCategoria(p, catId, catalogo.categorias)
    );
    const publicos = productosPublicosTinkay(delGrupo);
    if (publicos.length === 0) return;
    for (const p of delGrupo) usados.add(p.id);
    categorias.push({
      nombre,
      url: `${URL_BASE_TINKAY}/categoria/${encodeURIComponent(slug)}`,
      productos: publicos.map((p) => {
        const precios = p.variantes.map((v) => v.precio);
        const presentaciones =
          p.variantes.length > 1
            ? `Presentaciones: ${p.variantes.map((v) => `${v.nombre} $${v.precio.toFixed(2)}`).join(' · ')}. `
            : '';
        return {
          nombre: p.nombre,
          precio: Math.min(...precios),
          url: p.url,
          resumen: `${presentaciones}${p.descripcion}`,
        };
      }),
    });
  };

  // Primero condolencias y eventos (clasificaciones propias); luego cada colección de arreglos.
  for (const c of CLASIFICACIONES_PRINCIPALES_TINKAY.filter((c) => c.slug !== 'arreglos-florales')) {
    agregarGrupo(c.tituloVitrina, c.slug, c.id);
  }
  for (const cat of catalogo.categorias) {
    if (!cat.slug || cat.id === 'cat-todos' || cat.slug === 'todos') continue;
    agregarGrupo(cat.nombre, cat.slug, cat.id);
  }
  const arreglos = CLASIFICACIONES_PRINCIPALES_TINKAY.find((c) => c.slug === 'arreglos-florales');
  if (arreglos) agregarGrupo('Otros arreglos', arreglos.slug, arreglos.id);

  const texto = construirLlmsTxt({
    negocio,
    whatsappUrl: construirUrlWhatsappTienda(negocio.telefono, 'Hola Tinkay, quiero hacer un pedido.'),
    horariosReparto: normalizarHorariosReparto(config.horariosReparto),
    recargoHoraExactaUsd: Number.isFinite(Number(config.recargoHoraExacta))
      ? Number(config.recargoHoraExacta)
      : null,
    zonaGratisNombre: config.zonaGratisNombre || '',
    envioGratisSoloRegistrados: Boolean(config.envioGratisSoloRegistrados),
    categorias,
    enlaces: [
      { titulo: 'Tienda en línea', url: `${URL_BASE_TINKAY}/` },
      { titulo: 'Zonas y costos de entrega', url: `${URL_BASE_TINKAY}/entregas` },
      { titulo: 'Preguntas frecuentes', url: `${URL_BASE_TINKAY}/preguntas-frecuentes` },
      { titulo: 'Política de horarios y entregas', url: `${URL_BASE_TINKAY}/politicas-entrega` },
      { titulo: 'Testimonios y entregas reales', url: `${URL_BASE_TINKAY}/nuestros-clientes` },
      { titulo: 'Mapa del sitio', url: `${URL_BASE_TINKAY}/sitemap.xml` },
      {
        titulo: 'Listado de productos (formato Google Merchant)',
        url: `${URL_BASE_TINKAY}/api/catalogo/google-feed.xml`,
      },
      {
        titulo: 'Listado de productos (formato OpenAI, JSONL)',
        url: `${URL_BASE_TINKAY}/api/catalogo/chatgpt-feed.jsonl`,
      },
    ],
  });

  return new Response(texto, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=1800',
    },
  });
}
