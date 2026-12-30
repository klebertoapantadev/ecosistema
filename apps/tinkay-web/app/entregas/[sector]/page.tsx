import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  SECTORES_ENTREGA_QUITO,
  construirJsonLdListaProductos,
  construirJsonLdMigas,
  construirUrlWhatsappTienda,
  estimarCostoEnvioSector,
  idNegocioJsonLd,
  normalizarHorariosReparto,
  textoCostoEnvio,
} from '@eco/comercio';
import { DatosEstructurados } from '../../../modulos/ecommerce/componentes/DatosEstructurados';
import {
  BotonesContactoTinkay,
  ESTILO_TARJETA_INFO,
  ESTILO_TEXTO,
  ESTILO_TITULO_SECCION,
  PaginaInformativaTinkay,
} from '../../../modulos/ecommerce/componentes/PaginaInformativaTinkay';
import { cargarCatalogoDinamicoTinkay } from '../../../modulos/ecommerce/servicio-catalogo-servidor';
import {
  URL_BASE_TINKAY,
  cargarConfiguracionLogisticaTinkay,
  cargarDatosNegocioTinkay,
  productosPublicosTinkay,
} from '../../../modulos/ecommerce/presencia-tinkay';

export const revalidate = 3600;

type ParamsPromise = Promise<{ sector: string }>;

function buscarSector(slug: string) {
  return SECTORES_ENTREGA_QUITO.find((s) => s.slug === decodeURIComponent(slug || '').toLowerCase());
}

export function generateStaticParams() {
  return SECTORES_ENTREGA_QUITO.map((s) => ({ sector: s.slug }));
}

export async function generateMetadata({ params }: { params: ParamsPromise }): Promise<Metadata> {
  const { sector } = await params;
  const s = buscarSector(sector);
  if (!s) return { title: 'Entregas | Tinkay Floristería' };
  const titulo = `Flores a domicilio en ${s.nombre} | Tinkay Floristería Quito`;
  const descripcion = `Arreglos florales, bouquets, cajas de rosas y condolencias con entrega en ${s.nombre} (${s.referencias}). Costo de envío referencial, rangos de entrega y pedidos por la web o WhatsApp.`;
  const canonical = `${URL_BASE_TINKAY}/entregas/${s.slug}`;
  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical },
    openGraph: {
      title: titulo,
      description: descripcion,
      url: canonical,
      siteName: 'Tinkay Floristería',
      locale: 'es_EC',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: titulo,
      description: descripcion,
    },
  };
}

export default async function PaginaEntregaSector({ params }: { params: ParamsPromise }) {
  const { sector } = await params;
  const s = buscarSector(sector);
  if (!s) notFound();

  const [config, negocio, catalogo] = await Promise.all([
    cargarConfiguracionLogisticaTinkay(),
    cargarDatosNegocioTinkay(),
    cargarCatalogoDinamicoTinkay().catch(() => ({ productos: [], categorias: [] })),
  ]);
  const costo = estimarCostoEnvioSector(config, s);
  const horarios = normalizarHorariosReparto(config.horariosReparto);
  const franjas = horarios.franjasDefecto.filter((f) => f.activo !== false);
  const urlWhatsapp = construirUrlWhatsappTienda(
    negocio.telefono,
    `Hola Tinkay, quiero enviar flores a ${s.nombre}.`
  );

  // Arreglos sugeridos: destacados primero, sin eventos, rentas ni extras.
  const candidatos = catalogo.productos
    .filter((p) => !p.esEvento && !p.esRenta && !p.esExtra && !p.esComplemento && (p.fotos || []).length > 0)
    .sort((a, b) => Number(Boolean(b.destacado)) - Number(Boolean(a.destacado)));
  const sugeridos = productosPublicosTinkay(candidatos).slice(0, 6);
  const otrosSectores = SECTORES_ENTREGA_QUITO.filter((o) => o.slug !== s.slug);
  const urlPagina = `${URL_BASE_TINKAY}/entregas/${s.slug}`;

  const servicioJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: `Entrega de flores a domicilio en ${s.nombre}`,
    serviceType: 'Entrega de arreglos florales a domicilio',
    url: urlPagina,
    provider: { '@id': idNegocioJsonLd(negocio) },
    areaServed: { '@type': 'Place', name: `${s.nombre}, ${negocio.direccion.region}, Ecuador` },
    ...(costo.dentroCobertura
      ? {
          offers: {
            '@type': 'Offer',
            name: 'Costo de envío referencial',
            price: costo.costoUsd.toFixed(2),
            priceCurrency: 'USD',
          },
        }
      : {}),
  };

  return (
    <PaginaInformativaTinkay
      etiqueta={`Tinkay Floristería · Entregas en ${s.nombre}`}
      titulo={`Flores a domicilio en ${s.nombre}`}
      bajada={
        <>
          Enviamos arreglos florales, bouquets, cajas de rosas y arreglos de condolencias a {s.nombre} ({s.referencias})
          desde nuestro taller en {negocio.direccion.calle}, {negocio.direccion.ciudad}, a unos {costo.distanciaKm} km.
        </>
      }
      migas={[
        { nombre: 'Entregas', href: '/entregas' },
        { nombre: s.nombre, href: `/entregas/${s.slug}` },
      ]}
    >
      <DatosEstructurados
        datos={[
          servicioJsonLd,
          construirJsonLdMigas([
            { nombre: 'Inicio', url: `${URL_BASE_TINKAY}/` },
            { nombre: 'Entregas', url: `${URL_BASE_TINKAY}/entregas` },
            { nombre: s.nombre, url: urlPagina },
          ]),
          ...(sugeridos.length
            ? [
                construirJsonLdListaProductos({
                  nombre: `Arreglos florales para enviar a ${s.nombre}`,
                  url: urlPagina,
                  productos: sugeridos.map((p) => ({ nombre: p.nombre, url: p.url })),
                }),
              ]
            : []),
        ]}
      />

      <section style={ESTILO_TARJETA_INFO}>
        <h2 style={ESTILO_TITULO_SECCION}>Costo de envío a {s.nombre}</h2>
        <p style={{ ...ESTILO_TEXTO, fontSize: '1.05rem', fontWeight: 800, color: '#1F1C19' }}>{textoCostoEnvio(costo)}</p>
        <p style={{ ...ESTILO_TEXTO, fontSize: '0.82rem', color: '#6B655E' }}>
          Valor referencial calculado desde un punto central de {s.nombre}. El costo exacto se calcula con la dirección
          de entrega al hacer el pedido.
        </p>
      </section>

      <section style={ESTILO_TARJETA_INFO}>
        <h2 style={ESTILO_TITULO_SECCION}>Horarios de entrega</h2>
        <p style={ESTILO_TEXTO}>
          Entregamos en rangos de horario: {franjas.map((f) => `${f.codigo} de ${f.horaInicio} a ${f.horaFin}`).join(' · ')}.
          Para entregar el mismo día, recibimos pedidos hasta las {horarios.horaCorteMismoDia} (hora de Ecuador).
        </p>
      </section>

      {sugeridos.length > 0 && (
        <section style={ESTILO_TARJETA_INFO}>
          <h2 style={ESTILO_TITULO_SECCION}>Arreglos para enviar a {s.nombre}</h2>
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
              gap: '12px',
            }}
          >
            {sugeridos.map((p) => {
              const desde = Math.min(...p.variantes.map((v) => v.precio));
              return (
                <li key={p.id}>
                  <a href={p.url} style={{ display: 'flex', flexDirection: 'column', gap: '6px', textDecoration: 'none', color: '#1F1C19' }}>
                    {p.imagenes[0] ? (
                      <img
                        src={p.imagenes[0]}
                        alt={p.nombre}
                        loading="lazy"
                        style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: '12px', background: '#F4F2EE' }}
                      />
                    ) : null}
                    <span style={{ fontWeight: 700, fontSize: '0.88rem', lineHeight: 1.3 }}>{p.nombre}</span>
                    <span style={{ fontSize: '0.84rem', color: '#2D4734', fontWeight: 800 }}>
                      {p.variantes.length > 1 ? 'Desde ' : ''}${desde.toFixed(2)}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          <p style={{ ...ESTILO_TEXTO, fontSize: '0.86rem' }}>
            Ver todo el <Link href="/" style={{ color: '#2D4734', fontWeight: 700 }}>catálogo</Link> o los{' '}
            <Link href="/categoria/condolencias" style={{ color: '#2D4734', fontWeight: 700 }}>
              arreglos de condolencias
            </Link>
            .
          </p>
        </section>
      )}

      <section style={ESTILO_TARJETA_INFO}>
        <h2 style={ESTILO_TITULO_SECCION}>Hacer un pedido</h2>
        <p style={ESTILO_TEXTO}>
          Elija el arreglo en la tienda en línea, indique la dirección y el rango de entrega, y pague con transferencia,
          DeUna o tarjeta. También puede escribirnos por WhatsApp al {negocio.telefono}.
        </p>
        <BotonesContactoTinkay urlWhatsapp={urlWhatsapp} />
      </section>

      <section style={ESTILO_TARJETA_INFO}>
        <h2 style={ESTILO_TITULO_SECCION}>Otras zonas de entrega</h2>
        <p style={{ ...ESTILO_TEXTO, display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
          {otrosSectores.map((o) => (
            <Link key={o.slug} href={`/entregas/${o.slug}`} style={{ color: '#2D4734', fontWeight: 600 }}>
              {o.nombre}
            </Link>
          ))}
        </p>
      </section>
    </PaginaInformativaTinkay>
  );
}
