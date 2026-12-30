import type { Metadata } from 'next';
import Link from 'next/link';
import {
  SECTORES_ENTREGA_QUITO,
  construirJsonLdMigas,
  construirJsonLdNegocio,
  construirUrlWhatsappTienda,
  describirZonaGratis,
  estimarCostoEnvioSector,
  normalizarHorariosReparto,
  textoCostoEnvio,
} from '@eco/comercio';
import { DatosEstructurados } from '../../modulos/ecommerce/componentes/DatosEstructurados';
import {
  BotonesContactoTinkay,
  ESTILO_TARJETA_INFO,
  ESTILO_TEXTO,
  ESTILO_TITULO_SECCION,
  PaginaInformativaTinkay,
} from '../../modulos/ecommerce/componentes/PaginaInformativaTinkay';
import {
  URL_BASE_TINKAY,
  cargarConfiguracionLogisticaTinkay,
  cargarDatosNegocioTinkay,
} from '../../modulos/ecommerce/presencia-tinkay';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Zonas y costos de entrega de flores en Quito y los valles | Tinkay Floristería',
  description:
    'Entregamos arreglos florales, ramos y condolencias en Quito, Cumbayá, Tumbaco, Valle de los Chillos y más. Costo de envío referencial por sector, rangos de entrega y entregas el mismo día.',
  alternates: { canonical: `${URL_BASE_TINKAY}/entregas` },
  openGraph: {
    title: 'Zonas y costos de entrega de flores en Quito y los valles | Tinkay Floristería',
    description:
      'Entregamos arreglos florales, ramos y condolencias en Quito, Cumbayá, Tumbaco, Valle de los Chillos y más.',
    url: `${URL_BASE_TINKAY}/entregas`,
    siteName: 'Tinkay Floristería',
    locale: 'es_EC',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Zonas y costos de entrega en Quito y los valles | Tinkay Floristería',
    description: 'Costo de envío referencial por sector, rangos de entrega y entregas el mismo día.',
  },
};

const NOMBRE_ZONA: Record<string, string> = {
  QUITO: 'Quito',
  NORTE_EXTREMO: 'Norte de Quito y parroquias',
  VALLES: 'Valles',
};

export default async function PaginaZonasEntrega() {
  const [config, negocio] = await Promise.all([
    cargarConfiguracionLogisticaTinkay(),
    cargarDatosNegocioTinkay(),
  ]);
  const horarios = normalizarHorariosReparto(config.horariosReparto);
  const franjas = horarios.franjasDefecto.filter((f) => f.activo !== false);
  const urlWhatsapp = construirUrlWhatsappTienda(
    negocio.telefono,
    'Hola Tinkay, quiero saber el costo de envío a mi dirección.'
  );
  const sectores = SECTORES_ENTREGA_QUITO.map((s) => ({ ...s, costo: estimarCostoEnvioSector(config, s) }));
  const grupos = ['QUITO', 'NORTE_EXTREMO', 'VALLES'] as const;

  return (
    <PaginaInformativaTinkay
      etiqueta="Tinkay Floristería · Entregas"
      titulo="Zonas y costos de entrega en Quito y los valles"
      bajada={
        <>
          Preparamos cada arreglo en nuestro taller de {negocio.direccion.calle} ({negocio.direccion.ciudad}) y lo
          entregamos a domicilio. El envío es gratis {describirZonaGratis(config.zonaGratisNombre)}
          {config.envioGratisSoloRegistrados ? ' para pedidos por WhatsApp o con cuenta en la web' : ''}; en el resto
          de sectores depende de la distancia.
        </>
      }
      migas={[{ nombre: 'Entregas', href: '/entregas' }]}
    >
      <DatosEstructurados
        datos={[
          construirJsonLdNegocio(negocio),
          construirJsonLdMigas([
            { nombre: 'Inicio', url: `${URL_BASE_TINKAY}/` },
            { nombre: 'Entregas', url: `${URL_BASE_TINKAY}/entregas` },
          ]),
        ]}
      />

      {grupos.map((g) => (
        <section key={g} style={ESTILO_TARJETA_INFO}>
          <h2 style={ESTILO_TITULO_SECCION}>{NOMBRE_ZONA[g]}</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {sectores
              .filter((s) => s.zona === g)
              .map((s) => (
                <li
                  key={s.slug}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                    borderBottom: '1px solid #F0EDE7',
                    paddingBottom: '8px',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '220px' }}>
                    <Link href={`/entregas/${s.slug}`} style={{ color: '#2D4734', fontWeight: 800, textDecoration: 'none' }}>
                      Flores a domicilio en {s.nombre}
                    </Link>
                    <span style={{ fontSize: '0.8rem', color: '#6B655E' }}>{s.referencias}</span>
                  </div>
                  <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#1F1C19', maxWidth: '360px' }}>
                    Envío: {textoCostoEnvio(s.costo)}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ))}

      <section style={ESTILO_TARJETA_INFO}>
        <h2 style={ESTILO_TITULO_SECCION}>Rangos y horarios de entrega</h2>
        <p style={ESTILO_TEXTO}>
          Entregamos dentro de rangos de horario:{' '}
          {franjas.map((f) => `${f.codigo} de ${f.horaInicio} a ${f.horaFin}`).join(' · ')}. Para entregar el mismo
          día, recibimos pedidos hasta las {horarios.horaCorteMismoDia} (hora de Ecuador). También puede retirar su
          pedido en nuestra tienda sin costo de envío.
        </p>
        <p style={{ ...ESTILO_TEXTO, fontSize: '0.82rem', color: '#6B655E' }}>
          Los costos son referenciales, calculados desde un punto central de cada sector. El valor exacto se calcula
          con su dirección al hacer el pedido en la web o por WhatsApp. Más detalles en la{' '}
          <Link href="/politicas-entrega" style={{ color: '#2D4734', fontWeight: 700 }}>
            política de horarios y entregas
          </Link>
          .
        </p>
        <BotonesContactoTinkay urlWhatsapp={urlWhatsapp} />
      </section>
    </PaginaInformativaTinkay>
  );
}
