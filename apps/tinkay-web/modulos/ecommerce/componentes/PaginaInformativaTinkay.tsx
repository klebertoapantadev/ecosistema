import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

// Estilos en línea (AGENTS.md regla 17): misma línea visual que la Política de Entregas.

export const ESTILO_TARJETA_INFO: React.CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #E6E2DA',
  borderRadius: '16px',
  padding: '20px',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

export const ESTILO_TITULO_SECCION: React.CSSProperties = {
  margin: 0,
  fontSize: '1.05rem',
  fontWeight: 800,
  color: '#2D4734',
};

export const ESTILO_TEXTO: React.CSSProperties = {
  margin: 0,
  fontSize: '0.92rem',
  lineHeight: 1.6,
  color: '#3A3530',
};

export function PaginaInformativaTinkay({
  etiqueta,
  titulo,
  bajada,
  migas,
  children,
}: {
  etiqueta: string;
  titulo: string;
  bajada: ReactNode;
  migas?: Array<{ nombre: string; href: string }>;
  children: ReactNode;
}) {
  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#FAF8F5',
        color: '#1F1C19',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        padding: '24px 16px 56px',
      }}
    >
      <div style={{ maxWidth: '820px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        <nav
          aria-label="Ruta de navegación"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '0.84rem' }}
        >
          <Link
            href="/"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#2D4734', textDecoration: 'none', fontWeight: 700 }}
          >
            <ArrowLeft size={15} />
            <span>Tinkay</span>
          </Link>
          {(migas ?? []).map((m) => (
            <span key={m.href} style={{ display: 'inline-flex', gap: '6px', color: '#6B655E' }}>
              <span aria-hidden="true">/</span>
              <Link href={m.href} style={{ color: '#2D4734', textDecoration: 'none', fontWeight: 600 }}>
                {m.nombre}
              </Link>
            </span>
          ))}
        </nav>

        <header
          style={{
            background: '#2D4734',
            color: '#FFFFFF',
            borderRadius: '18px',
            padding: '26px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#D4E4D8',
            }}
          >
            {etiqueta}
          </span>
          <h1 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 800, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
            {titulo}
          </h1>
          <div style={{ margin: 0, fontSize: '0.95rem', color: 'rgba(255,255,255,0.9)', lineHeight: 1.55 }}>{bajada}</div>
        </header>

        {children}
      </div>
    </main>
  );
}

export function BotonesContactoTinkay({ urlWhatsapp }: { urlWhatsapp: string }) {
  return (
    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
      <Link
        href="/"
        style={{
          padding: '11px 18px',
          borderRadius: '10px',
          background: '#2D4734',
          color: '#FFFFFF',
          fontWeight: 800,
          fontSize: '0.88rem',
          textDecoration: 'none',
        }}
      >
        Ver el catálogo y pedir en línea
      </Link>
      <a
        href={urlWhatsapp}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          padding: '11px 18px',
          borderRadius: '10px',
          background: '#FFFFFF',
          border: '1.5px solid #25D366',
          color: '#14532D',
          fontWeight: 800,
          fontSize: '0.88rem',
          textDecoration: 'none',
        }}
      >
        Pedir por WhatsApp
      </a>
    </div>
  );
}
