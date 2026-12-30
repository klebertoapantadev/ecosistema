import { unstable_cache } from 'next/cache';
import {
  COORDENADAS_TALLER_TINKAY_DEFECTO,
  URL_TIENDA_TINKAY_DEFECTO,
  crearConfiguracionLogisticaPorDefecto,
  obtenerConfiguracionLogisticaAction,
  obtenerConfiguracionTiendaCheckoutAction,
  type ConfiguracionLogisticaNegocio,
  type DatosNegocioPublico,
  type ProductoPublico,
} from '@eco/comercio';
import type { ProductoEcommerce } from './tipos';
import { esProductoExtraOComplemento } from './filtrado-catalogo';

/**
 * Datos públicos de Tinkay para buscadores y asistentes de IA (datos estructurados, llms.txt,
 * listados de productos). La dirección y el horario son los mismos que se ven en la portada.
 */

export const URL_BASE_TINKAY = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  'https://www.tinkay.net'
).replace(/\/+$/, '');

export const TELEFONO_TINKAY_DEFECTO = '+593 99 292 2343';

export function urlAbsolutaTinkay(ruta: string): string {
  if (/^https?:\/\//i.test(ruta)) return ruta;
  return `${URL_BASE_TINKAY}${ruta.startsWith('/') ? '' : '/'}${ruta}`;
}

export function construirDatosNegocioTinkay(telefono?: string | null): DatosNegocioPublico {
  const tel = String(telefono || TELEFONO_TINKAY_DEFECTO).replace(/[^\d+]/g, '');
  return {
    nombre: 'Tinkay Flores y Eventos',
    url: URL_BASE_TINKAY,
    descripcion:
      'Floristería con tienda física y taller en Quito, Ecuador: arreglos florales, bouquets estilo coreano, cajas de rosas, arreglos de condolencias (coronas, pedestales, abanicos) y decoración de eventos, con entrega a domicilio en Quito y los valles.',
    telefono: tel.startsWith('+') ? tel : `+${tel}`,
    direccion: {
      calle: 'Av. De los Granados E14-619, frente a Medicity',
      ciudad: 'Quito',
      region: 'Pichincha',
      codigoPostal: '170503',
      pais: 'EC',
    },
    geo: COORDENADAS_TALLER_TINKAY_DEFECTO,
    mapaUrl: URL_TIENDA_TINKAY_DEFECTO,
    // Mismo horario que dicen Carolina y la respuesta rápida /horarioatencion: 9:00 a 18:00.
    horarios: [
      {
        dias: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        abre: '09:00',
        cierra: '18:00',
      },
    ],
    zonasServicio: [
      'Quito',
      'Cumbayá',
      'Tumbaco',
      'Puembo',
      'Valle de los Chillos',
      'Sangolquí',
      'Conocoto',
      'Calderón',
      'Pomasqui',
    ],
    logoUrl: urlAbsolutaTinkay('/img/logo/tinkay-logo.png'),
    imagenUrl: urlAbsolutaTinkay('/img/logo/tinkay-tienda-neon.jpg'),
    formasPago: ['Transferencia bancaria', 'DeUna', 'Tarjeta de crédito', 'Tarjeta de débito'],
    redesSociales: [
      'https://www.facebook.com/TinkayGF',
      'https://www.instagram.com/tinkayuio/',
    ],
  };
}

/** Teléfono de WhatsApp configurado en la tienda (caché de 1 hora). */
export const cargarTelefonoTiendaTinkay = unstable_cache(
  async (): Promise<string> => {
    const cfg = await obtenerConfiguracionTiendaCheckoutAction('tinkay').catch(() => null);
    return String(cfg?.whatsappTienda || TELEFONO_TINKAY_DEFECTO);
  },
  ['tinkay-telefono-tienda-v1'],
  { revalidate: 3600 }
);

/** Configuración de entregas (zonas, tarifas, horarios) con caché de 1 hora. */
export const cargarConfiguracionLogisticaTinkay = unstable_cache(
  async (): Promise<ConfiguracionLogisticaNegocio> =>
    obtenerConfiguracionLogisticaAction('tinkay').catch(() =>
      crearConfiguracionLogisticaPorDefecto('tinkay')
    ),
  ['tinkay-config-logistica-publica-v1'],
  { revalidate: 3600 }
);

export async function cargarDatosNegocioTinkay(): Promise<DatosNegocioPublico> {
  return construirDatosNegocioTinkay(await cargarTelefonoTiendaTinkay());
}

export function urlProductoTinkay(slug: string, sku?: string | null): string {
  const base = `${URL_BASE_TINKAY}/producto/${encodeURIComponent(slug)}`;
  return sku ? `${base}?variante=${encodeURIComponent(sku)}` : base;
}

/** Productos de la tienda (sin extras) en el formato común para buscadores y asistentes. */
export function productosPublicosTinkay(productos: ProductoEcommerce[]): ProductoPublico[] {
  const salida: ProductoPublico[] = [];
  for (const p of productos) {
    if (esProductoExtraOComplemento(p)) continue;
    const slug = (p.slug || p.id || '').trim();
    if (!slug) continue;
    const imagenes = (p.fotos || [])
      .map((u) => (u ? urlAbsolutaTinkay(u.trim()) : ''))
      .filter((u) => /^https?:\/\//i.test(u));
    const variantes = (p.variantes || [])
      .filter((v) => (v.sku || '').trim() && v.pvp > 0)
      .map((v) => ({
        sku: v.sku.trim(),
        nombre: v.nombre || p.nombre,
        precio: v.pvp,
        precioAntes:
          typeof v.precioComparacion === 'number' && v.precioComparacion > v.pvp
            ? v.precioComparacion
            : null,
        url: urlProductoTinkay(slug, (p.variantes || []).length > 1 ? v.sku.trim() : null),
        imagen: v.foto ? urlAbsolutaTinkay(v.foto.trim()) : (v.fotos?.[0] ? urlAbsolutaTinkay(v.fotos[0]) : null),
        disponible: true,
      }));
    if (variantes.length === 0) continue;
    salida.push({
      id: slug,
      nombre: p.nombre,
      descripcion: (p.descripcionLarga || p.descripcionCorta || p.nombre).trim(),
      url: urlProductoTinkay(slug),
      imagenes,
      categoria: p.categoriaNombre || p.ocasionRecomendada || null,
      marca: 'Tinkay',
      variantes,
    });
  }
  return salida;
}
