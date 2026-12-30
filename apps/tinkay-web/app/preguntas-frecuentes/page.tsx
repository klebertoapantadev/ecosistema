import type { Metadata } from 'next';
import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import {
  CATEGORIA_PREGUNTAS_FRECUENTES,
  construirJsonLdMigas,
  construirJsonLdPreguntas,
  construirUrlWhatsappTienda,
  describirZonaGratis,
  normalizarHorariosReparto,
  preguntasFrecuentesPublicas,
} from '@eco/comercio';
import { DatosEstructurados } from '../../modulos/ecommerce/componentes/DatosEstructurados';
import {
  BotonesContactoTinkay,
  ESTILO_TARJETA_INFO,
  ESTILO_TEXTO,
  PaginaInformativaTinkay,
} from '../../modulos/ecommerce/componentes/PaginaInformativaTinkay';
import {
  URL_BASE_TINKAY,
  cargarConfiguracionLogisticaTinkay,
  cargarDatosNegocioTinkay,
} from '../../modulos/ecommerce/presencia-tinkay';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Preguntas frecuentes | Tinkay Floristería Quito',
  description:
    'Envíos y costos, entregas el mismo día, horarios, retiro en tienda, formas de pago y más sobre los arreglos florales de Tinkay en Quito.',
  alternates: { canonical: `${URL_BASE_TINKAY}/preguntas-frecuentes` },
  openGraph: {
    title: 'Preguntas frecuentes | Tinkay Floristería Quito',
    description:
      'Envíos y costos, entregas el mismo día, horarios, retiro en tienda y formas de pago en Tinkay Floristería.',
    url: `${URL_BASE_TINKAY}/preguntas-frecuentes`,
    siteName: 'Tinkay Floristería',
    locale: 'es_EC',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Preguntas frecuentes | Tinkay Floristería Quito',
    description:
      'Envíos y costos, entregas el mismo día, horarios, retiro en tienda y formas de pago en Tinkay.',
  },
};

/** Respuestas rápidas del equipo marcadas como preguntas frecuentes (las mismas que usa Carolina). */
const cargarRespuestasFrecuentes = unstable_cache(
  async () => {
    try {
      const { crearClienteAdmin } = await import('@eco/supabase/servidor');
      const db: any = crearClienteAdmin();
      if (!db) return [];
      const { data } = await db
        .schema('comun_agentes')
        .from('agc_respuesta_rapida')
        .select('rrp_atajo, rrp_titulo, rrp_contenido, rrp_categoria, rrp_detalle_respuesta, rrp_uso_conteo')
        .eq('rrp_negocio', 'tinkay')
        .eq('rrp_activo', true)
        .is('rrp_eliminado_en', null)
        .order('rrp_uso_conteo', { ascending: false })
        .limit(200);
      return ((data ?? []) as any[])
        .map((r) => ({
          atajo: String(r.rrp_atajo || ''),
          titulo: r.rrp_titulo ? String(r.rrp_titulo) : null,
          contenido: String(r.rrp_contenido || ''),
          categoria: String(r.rrp_categoria || ''),
          preguntas: Array.isArray(r.rrp_detalle_respuesta?.preguntas_cliente)
            ? (r.rrp_detalle_respuesta.preguntas_cliente as unknown[]).map((q) => String(q)).filter(Boolean)
            : [],
        }))
        .filter(
          (r) =>
            r.preguntas.length > 0 ||
            r.categoria.toLowerCase() === CATEGORIA_PREGUNTAS_FRECUENTES.toLowerCase()
        );
    } catch {
      return [];
    }
  },
  ['tinkay-preguntas-frecuentes-publicas-v1'],
  { revalidate: 3600 }
);

export default async function PaginaPreguntasFrecuentes() {
  const [config, negocio, respuestas] = await Promise.all([
    cargarConfiguracionLogisticaTinkay(),
    cargarDatosNegocioTinkay(),
    cargarRespuestasFrecuentes(),
  ]);
  const horarios = normalizarHorariosReparto(config.horariosReparto);
  const franjas = horarios.franjasDefecto.filter((f) => f.activo !== false);
  const recargo = Number.isFinite(Number(config.recargoHoraExacta)) ? Number(config.recargoHoraExacta) : null;
  const zonaGratis = describirZonaGratis(config.zonaGratisNombre);

  const deEntregas = [
    {
      pregunta: '¿Cuánto cuesta el envío?',
      respuesta: `Es gratis ${zonaGratis}${config.envioGratisSoloRegistrados ? ' para pedidos por WhatsApp o con cuenta en la web' : ''}. En el resto de Quito y los valles depende de la distancia; los costos referenciales por sector están en ${URL_BASE_TINKAY}/entregas.`,
    },
    {
      pregunta: '¿Entregan el mismo día?',
      respuesta: `Sí. Recibimos pedidos para entregar el mismo día hasta las ${horarios.horaCorteMismoDia} (hora de Ecuador), según la disponibilidad del rango de entrega.`,
    },
    {
      pregunta: '¿En qué horarios entregan?',
      respuesta: `Entregamos dentro de rangos de horario: ${franjas.map((f) => `${f.codigo} de ${f.horaInicio} a ${f.horaFin}`).join(', ')}.`,
    },
    ...(horarios.permitirHoraExacta && recargo != null
      ? [
          {
            pregunta: '¿Pueden entregar a una hora exacta?',
            respuesta: `Sí, en días regulares, con un recargo de $${recargo.toFixed(2)} (sujeto a confirmación de la ruta). No aplica en fechas de alta demanda.`,
          },
        ]
      : []),
    {
      pregunta: '¿Dónde está la tienda? ¿Puedo retirar mi pedido?',
      respuesta: `Nuestra tienda y taller están en ${negocio.direccion.calle}, ${negocio.direccion.ciudad}. Puede retirar su pedido ahí sin costo de envío.`,
    },
    {
      pregunta: '¿Cuál es la política de cancelaciones, cambios de fecha y devoluciones?',
      respuesta: `Al trabajar con flores frescas (productos perecederos comprados previamente para cada pedido), no se aceptan devoluciones una vez entregado el arreglo. Con al menos 24 horas de anticipación se puede solicitar la devolución del 50 % de la reserva o conservar el 100 % como saldo a favor para un cambio de fecha. No se puede cancelar el mismo día de la entrega. Más detalles en ${URL_BASE_TINKAY}/politicas-entrega#devoluciones.`,
    },
  ];
  const delEquipo = preguntasFrecuentesPublicas(respuestas, {
    negocio: 'Tinkay',
    urlCatalogo: URL_BASE_TINKAY,
  }).filter((q) => !deEntregas.some((e) => e.pregunta.toLowerCase() === q.pregunta.toLowerCase()));
  const todas = [...deEntregas, ...delEquipo];
  const urlWhatsapp = construirUrlWhatsappTienda(negocio.telefono, 'Hola Tinkay, tengo una pregunta.');

  return (
    <PaginaInformativaTinkay
      etiqueta="Tinkay Floristería · Ayuda"
      titulo="Preguntas frecuentes"
      bajada="Envíos, horarios, pagos y todo lo que nos preguntan antes de pedir un arreglo."
      migas={[{ nombre: 'Preguntas frecuentes', href: '/preguntas-frecuentes' }]}
    >
      <DatosEstructurados
        datos={[
          construirJsonLdPreguntas(todas),
          construirJsonLdMigas([
            { nombre: 'Inicio', url: `${URL_BASE_TINKAY}/` },
            { nombre: 'Preguntas frecuentes', url: `${URL_BASE_TINKAY}/preguntas-frecuentes` },
          ]),
        ]}
      />
      <section style={ESTILO_TARJETA_INFO}>
        {todas.map((q) => (
          <div key={q.pregunta} style={{ borderBottom: '1px solid #F0EDE7', paddingBottom: '12px' }}>
            <h2 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 800, color: '#2D4734' }}>{q.pregunta}</h2>
            <p style={{ ...ESTILO_TEXTO, whiteSpace: 'pre-line' }}>{q.respuesta}</p>
          </div>
        ))}
      </section>
      <section style={ESTILO_TARJETA_INFO}>
        <p style={ESTILO_TEXTO}>
          ¿Otra pregunta? Escríbanos por WhatsApp o revise la{' '}
          <Link href="/politicas-entrega" style={{ color: '#2D4734', fontWeight: 700 }}>
            política de horarios y entregas
          </Link>{' '}
          y las{' '}
          <Link href="/entregas" style={{ color: '#2D4734', fontWeight: 700 }}>
            zonas de entrega
          </Link>
          .
        </p>
        <BotonesContactoTinkay urlWhatsapp={urlWhatsapp} />
      </section>
    </PaginaInformativaTinkay>
  );
}
