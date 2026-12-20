'use client';

import React from 'react';
import Link from 'next/link';
import { IconoWhatsappVector, useModoCompraWhatsapp } from '../puente-omnicanal-cliente';

/**
 * Botones de retorno para páginas que se abren desde un chat de WhatsApp
 * (tarjetas de ejemplo, nuestros clientes, etc.).
 * - Si el visitante llegó desde WhatsApp (`?wref=WA-XXXXXX` o sesión activa), el botón principal
 *   es "Volver a WhatsApp" y abre la misma línea con la que está chateando.
 * - Si no, solo muestra el enlace secundario (ej. "Volver a Tinkay").
 */
export function AccionesRetornoWhatsappTinkay({
  textoSecundario,
  hrefSecundario,
  tonoOscuro = false,
}: {
  textoSecundario: string;
  hrefSecundario: string;
  /** true cuando el fondo de la página es oscuro (tarjetas de ejemplo). */
  tonoOscuro?: boolean;
}) {
  const modoWhatsapp = useModoCompraWhatsapp();
  const digitosLinea = String(modoWhatsapp.lineaTelefono || '').replace(/\D+/g, '');
  const mostrarWhatsapp = modoWhatsapp.activo && digitosLinea.length >= 8;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '10px',
        width: '100%',
      }}
    >
      {mostrarWhatsapp && (
        <a
          href={`https://wa.me/${digitosLinea}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            padding: '11px 22px',
            borderRadius: '999px',
            background: '#25D366',
            color: '#FFFFFF',
            textDecoration: 'none',
            fontSize: '0.9rem',
            fontWeight: 800,
            boxShadow: '0 6px 18px rgba(37, 211, 102, 0.35)',
          }}
        >
          <IconoWhatsappVector size={18} />
          <span>Volver a WhatsApp</span>
        </a>
      )}
      <Link
        href={hrefSecundario}
        style={
          mostrarWhatsapp
            ? {
                fontSize: '0.8rem',
                fontWeight: 700,
                color: tonoOscuro ? 'rgba(245, 239, 230, 0.85)' : '#57524C',
                textDecoration: 'underline',
              }
            : {
                padding: '9px 18px',
                borderRadius: '999px',
                background: tonoOscuro ? '#F5EFE6' : '#1C1917',
                color: tonoOscuro ? '#1C1917' : '#FFFFFF',
                textDecoration: 'none',
                fontSize: '0.8rem',
                fontWeight: 700,
              }
        }
      >
        {textoSecundario}
      </Link>
    </div>
  );
}
