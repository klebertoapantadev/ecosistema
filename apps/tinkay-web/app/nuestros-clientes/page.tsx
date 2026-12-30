import type { Metadata } from 'next';
import { CarruselTestimoniosClientes } from '../../modulos/ecommerce/componentes/CarruselTestimoniosClientes';
import { AccionesRetornoWhatsappTinkay } from '../../modulos/ecommerce/componentes/AccionesRetornoWhatsappTinkay';

import { URL_BASE_TINKAY } from '../../modulos/ecommerce/presencia-tinkay';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Nuestros clientes — Tinkay Floristería en Quito',
  description:
    'Testimonios y fotos de entregas reales de Tinkay Floristería. Tienda física en Quito: Av. De los Granados E14-619, frente a Medicity.',
  alternates: { canonical: `${URL_BASE_TINKAY}/nuestros-clientes` },
  openGraph: {
    title: 'Nuestros clientes — Tinkay Floristería',
    description: 'Testimonios y entregas reales de nuestros clientes en Quito.',
    url: `${URL_BASE_TINKAY}/nuestros-clientes`,
    siteName: 'Tinkay Floristería',
    locale: 'es_EC',
    type: 'website',
  },
};

/**
 * Página directa de testimonios (enlace "Nuestros Clientes" del chat).
 * Abre los testimonios arriba, sin depender de hacer scroll dentro de la página principal,
 * y ofrece volver al chat de WhatsApp cuando el cliente llegó desde ahí (?wref=WA-XXXXXX).
 */
export default function PaginaNuestrosClientesTinkay() {
  return (
    <main style={{ minHeight: '100vh', background: '#FBF9F5', paddingBottom: '40px' }}>
      <header
        style={{
          textAlign: 'center',
          padding: '28px 18px 6px',
          maxWidth: '720px',
          margin: '0 auto',
        }}
      >
        <a
          href="/"
          style={{
            fontFamily: 'var(--font-fraunces), Georgia, serif',
            fontSize: '1.9rem',
            fontWeight: 600,
            color: '#B4536B',
            textDecoration: 'none',
          }}
        >
          Tinkay
        </a>
        <p style={{ margin: '10px 0 0', fontSize: '0.92rem', color: '#57524C', lineHeight: 1.5 }}>
          Somos una tienda física en Quito con años en el mercado (Av. De los Granados E14-619, frente
          a Medicity). Estas son algunas opiniones y entregas reales de nuestros clientes.
        </p>
      </header>

      <CarruselTestimoniosClientes />

      <div style={{ maxWidth: '420px', margin: '8px auto 0', padding: '0 18px' }}>
        <AccionesRetornoWhatsappTinkay textoSecundario="Ver catálogo de arreglos" hrefSecundario="/#catalogo" />
      </div>
    </main>
  );
}
