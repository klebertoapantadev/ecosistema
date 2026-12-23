import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  calcularFechaElaboracionPedido,
  construirUrlWhatsappTienda,
  formatearFechaConDiaSemanaEspanol,
  franjaHoraEnTextoNatural,
  nivelEstadoPedidoCliente,
  obtenerConfiguracionTiendaCheckoutAction,
  obtenerSeguimientoPedidoPublicoAction,
} from '@eco/comercio';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Estado de su pedido — Tinkay Flores y Eventos',
  description: 'Consulte el estado de su pedido de Tinkay Floristería.',
  robots: { index: false, follow: false },
};

interface PropsPage {
  params: Promise<{ token: string }>;
}

const VERDE = '#2D4734';
const FONDO = '#FAF8F5';
const BORDE = '#E6E2DA';
const TEXTO = '#1F1C19';
const TEXTO_SUAVE = '#57524C';

// Estado unificado de la orden: Enviado a taller / En preparación = 1, Listo en el taller = 2,
// En ruta = 3, Entregado / Confirmado / Cerrado = 4.
function nivelEstado(estadoTaller: string, enRuta: boolean): number {
  return Math.max(0, nivelEstadoPedidoCliente(estadoTaller, enRuta));
}

export default async function SeguimientoPedidoPage({ params }: PropsPage) {
  const { token } = await params;
  const [res, configCheckout] = await Promise.all([
    obtenerSeguimientoPedidoPublicoAction(token),
    obtenerConfiguracionTiendaCheckoutAction('tinkay').catch(() => null),
  ]);

  if (!res.ok) {
    return (
      <main
        style={{
          minHeight: '100vh',
          background: FONDO,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '420px',
            padding: '28px 24px',
            borderRadius: '16px',
            background: '#FFFFFF',
            border: `1px solid ${BORDE}`,
            textAlign: 'center',
          }}
        >
          <h1 style={{ margin: '0 0 8px', fontSize: '1.25rem', color: TEXTO }}>Pedido no encontrado</h1>
          <p style={{ margin: '0 0 20px', fontSize: '0.9rem', color: TEXTO_SUAVE, lineHeight: 1.5 }}>
            {res.error} Si necesita ayuda, escríbanos por WhatsApp.
          </p>
          <Link
            href="/"
            style={{
              display: 'inline-block',
              padding: '11px 22px',
              borderRadius: '999px',
              background: VERDE,
              color: '#FFFFFF',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.88rem',
            }}
          >
            Ir a Tinkay
          </Link>
        </div>
      </main>
    );
  }

  const p = res.pedido;
  const nivel = nivelEstado(p.estadoTaller, p.enRuta);
  const entregado = nivel === 4;
  const fechaTxt = p.fechaEntrega ? formatearFechaConDiaSemanaEspanol(p.fechaEntrega) : '';
  const franjaTxt = franjaHoraEnTextoNatural(p.franjaHora);
  const fechaElab = calcularFechaElaboracionPedido(p.fechaEntrega, p.franjaHora);
  const fechaElabTxt = fechaElab ? formatearFechaConDiaSemanaEspanol(fechaElab) : '';
  const pasos = p.retiroEnLocal
    ? ['Agendado', 'En preparación', 'Listo para retirar', 'Retirado']
    : ['Agendado', 'En preparación', 'Listo para entrega', 'En camino', 'Entregado'];
  const pasoActual = p.retiroEnLocal ? (nivel === 4 ? 3 : Math.min(nivel, 2)) : nivel;

  const descripcion = entregado
    ? 'Su pedido fue entregado. Gracias por confiar en Tinkay.'
    : nivel === 3
      ? 'Su pedido está en camino.'
      : nivel === 2
        ? p.retiroEnLocal
          ? 'Su pedido está listo para retirar en nuestra tienda.'
          : 'Su pedido está listo y saldrá a ruta en su franja de entrega.'
        : nivel === 1
          ? 'Nuestro taller está preparando su arreglo.'
          : fechaElabTxt
            ? `Su pedido está agendado. Lo elaboramos el ${fechaElabTxt}, para que llegue fresco.`
            : 'Su pedido está agendado.';

  const numeroWa = p.whatsappLinea || configCheckout?.whatsappTienda || '+593 99 292 2343';
  const urlWhatsapp = construirUrlWhatsappTienda(
    numeroWa,
    `Hola, consulto por mi pedido ${p.codigo}.`
  );
  const urlPdf = `/api/seguimiento/${encodeURIComponent(token)}/pdf`;

  const filaDato = (etiqueta: string, valor: string | null | undefined) =>
    valor ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <span style={{ fontSize: '0.74rem', color: TEXTO_SUAVE, fontWeight: 600 }}>{etiqueta}</span>
        <span style={{ fontSize: '0.95rem', color: TEXTO }}>{valor}</span>
      </div>
    ) : null;

  return (
    <main
      style={{
        minHeight: '100vh',
        background: FONDO,
        padding: '20px 14px 40px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: TEXTO,
      }}
    >
      <div style={{ maxWidth: '520px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <header
          style={{
            background: VERDE,
            color: '#FFFFFF',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <span style={{ fontSize: '0.75rem', fontWeight: 700, opacity: 0.85, letterSpacing: '0.05em' }}>
            TINKAY FLORISTERÍA
          </span>
          <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>Pedido {p.codigo}</h1>
          <span
            style={{
              alignSelf: 'flex-start',
              padding: '4px 12px',
              borderRadius: '999px',
              background: entregado ? '#E3F1E6' : '#F4EAD3',
              color: entregado ? VERDE : '#7A5A12',
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
          >
            {p.estadoCliente}
          </span>
          <p style={{ margin: '4px 0 0', fontSize: '0.9rem', lineHeight: 1.5, opacity: 0.95 }}>{descripcion}</p>
        </header>

        {/* Pasos */}
        <section
          aria-label="Avance del pedido"
          style={{ background: '#FFFFFF', border: `1px solid ${BORDE}`, borderRadius: '14px', padding: '16px' }}
        >
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {pasos.map((paso, i) => {
              const hecho = i <= pasoActual;
              const actual = i === pasoActual;
              return (
                <li key={paso} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '999px',
                      flexShrink: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      background: hecho ? VERDE : '#EFEBE4',
                      color: hecho ? '#FFFFFF' : '#9A948B',
                    }}
                  >
                    {hecho ? '✓' : i + 1}
                  </span>
                  <span style={{ fontSize: '0.92rem', fontWeight: actual ? 800 : 500, color: hecho ? TEXTO : '#9A948B' }}>
                    {paso}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Detalle */}
        <section
          style={{
            background: '#FFFFFF',
            border: `1px solid ${BORDE}`,
            borderRadius: '14px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          {filaDato('Arreglo', p.producto)}
          {filaDato('Entrega', [fechaTxt, franjaTxt].filter(Boolean).join(', '))}
          {filaDato(p.retiroEnLocal ? 'Retiro' : 'Lugar', p.retiroEnLocal ? 'En nuestra tienda' : p.lugar)}
          {entregado && p.fotoEntregaUrl ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <span style={{ fontSize: '0.74rem', color: TEXTO_SUAVE, fontWeight: 600 }}>Foto de la entrega</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.fotoEntregaUrl}
                alt={`Entrega del pedido ${p.codigo}`}
                style={{ width: '100%', borderRadius: '10px', border: `1px solid ${BORDE}` }}
              />
            </div>
          ) : null}
        </section>

        <a
          href={urlWhatsapp}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
            borderRadius: '12px',
            background: '#1F8F4E',
            color: '#FFFFFF',
            textDecoration: 'none',
            fontWeight: 800,
            fontSize: '0.95rem',
          }}
        >
          Escribirnos por WhatsApp
        </a>
        <a
          href={urlPdf}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px',
            borderRadius: '12px',
            background: '#FFFFFF',
            border: `1px solid ${BORDE}`,
            color: VERDE,
            textDecoration: 'none',
            fontWeight: 700,
            fontSize: '0.9rem',
          }}
        >
          Descargar comprobante (PDF)
        </a>
      </div>
    </main>
  );
}
