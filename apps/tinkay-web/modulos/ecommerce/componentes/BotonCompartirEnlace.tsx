'use client';

import React from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { IconoWhatsappVector } from '../puente-omnicanal-cliente';

/**
 * Botón "Compartir" de la tienda: al tocarlo copia el enlace (y lo indica: "Link copiado"
 * queda visible) y abre un menú para enviarlo por WhatsApp, copiarlo otra vez o usar las
 * opciones del teléfono (si el navegador las ofrece).
 */
export function BotonCompartirEnlace(props: {
  /** Enlace a compartir (se calcula al tocar, por si cambió la variante o el filtro). */
  obtenerUrl: () => string;
  /** Texto que acompaña al enlace en WhatsApp, ej. "Mira este arreglo de Tinkay: Box Floral (M)". */
  textoCompartir?: string;
  /** Título para el menú de compartir del teléfono. */
  tituloCompartir?: string;
  tamano?: 'sm' | 'md';
  /** Clase para ocultar el texto en pantallas angostas (como los demás botones de la tienda). */
  claseTexto?: string;
  className?: string;
}) {
  const [abierto, setAbierto] = React.useState(false);
  const [urlCopiada, setUrlCopiada] = React.useState<string | null>(null);
  const contenedorRef = React.useRef<HTMLDivElement | null>(null);
  const md = props.tamano === 'md';
  const puedeCompartirNativo =
    typeof navigator !== 'undefined' && typeof (navigator as Navigator & { share?: unknown }).share === 'function';

  const urlAbsoluta = (): string => {
    const cruda = props.obtenerUrl();
    try {
      return new URL(cruda, typeof window !== 'undefined' ? window.location.origin : 'https://www.tinkay.net').toString();
    } catch {
      return cruda;
    }
  };

  const copiar = async (url: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(url);
      setUrlCopiada(url);
      return true;
    } catch {
      try {
        const area = document.createElement('textarea');
        area.value = url;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(area);
        if (ok) setUrlCopiada(url);
        return ok;
      } catch {
        return false;
      }
    }
  };

  // Cerrar el menú al tocar fuera o con Esc (sin cerrar la ventana del producto).
  React.useEffect(() => {
    if (!abierto) return;
    const alTocarFuera = (e: MouseEvent | TouchEvent) => {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target as Node)) setAbierto(false);
    };
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setAbierto(false);
      }
    };
    document.addEventListener('mousedown', alTocarFuera);
    document.addEventListener('touchstart', alTocarFuera);
    window.addEventListener('keydown', alPresionar, true);
    return () => {
      document.removeEventListener('mousedown', alTocarFuera);
      document.removeEventListener('touchstart', alTocarFuera);
      window.removeEventListener('keydown', alPresionar, true);
    };
  }, [abierto]);

  const urlActual = typeof window !== 'undefined' ? urlAbsoluta() : '';
  const copiado = Boolean(urlCopiada && urlCopiada === urlActual);

  const estiloOpcion: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: '9px',
    width: '100%',
    padding: '9px 12px',
    border: 'none',
    background: 'transparent',
    color: '#27272A',
    fontSize: '0.82rem',
    fontWeight: 600,
    fontFamily: 'inherit',
    textAlign: 'left',
    cursor: 'pointer',
    borderRadius: '8px',
    whiteSpace: 'nowrap',
  };

  return (
    <div ref={contenedorRef} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        className={props.className}
        onClick={async () => {
          const url = urlAbsoluta();
          if (!abierto) await copiar(url);
          setAbierto((v) => !v);
        }}
        title="Compartir: copia el enlace y permite enviarlo por WhatsApp"
        aria-label="Compartir"
        aria-expanded={abierto}
        aria-haspopup="menu"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: md ? '8px 14px' : '5px 11px',
          borderRadius: '999px',
          border: copiado ? '1.5px solid #10B981' : md ? '1px solid #D6D3D1' : '1px solid #E4E4E7',
          background: copiado ? '#ECFDF5' : '#FFFFFF',
          color: copiado ? '#047857' : '#3F3F46',
          fontSize: md ? '0.82rem' : '0.75rem',
          fontWeight: md ? 600 : 700,
          fontFamily: 'inherit',
          cursor: 'pointer',
        }}
      >
        {copiado ? <Check size={md ? 15 : 13} /> : <Share2 size={md ? 15 : 13} />}
        <span className={props.claseTexto}>{copiado ? 'Link copiado' : 'Compartir'}</span>
      </button>

      {abierto && (
        <div
          role="menu"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            right: 0,
            zIndex: 60,
            minWidth: '240px',
            padding: '6px',
            borderRadius: '12px',
            background: '#FFFFFF',
            border: '1px solid #E4E4E7',
            boxShadow: '0 12px 28px rgba(0, 0, 0, 0.16)',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 10px 8px',
              fontSize: '0.74rem',
              fontWeight: 700,
              color: copiado ? '#047857' : '#71717A',
              borderBottom: '1px solid #F4F4F5',
              marginBottom: '2px',
            }}
          >
            {copiado ? <Check size={13} /> : <Copy size={13} />}
            {copiado ? 'Link copiado, ya puedes pegarlo' : 'Comparte este enlace'}
          </div>
          <button
            type="button"
            role="menuitem"
            style={estiloOpcion}
            onClick={() => {
              const url = urlAbsoluta();
              const texto = props.textoCompartir ? `${props.textoCompartir}\n${url}` : url;
              window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
              setAbierto(false);
            }}
          >
            <IconoWhatsappVector size={16} color="#25D366" />
            Enviar por WhatsApp
          </button>
          <button
            type="button"
            role="menuitem"
            style={estiloOpcion}
            onClick={() => void copiar(urlAbsoluta())}
          >
            {copiado ? <Check size={15} color="#047857" /> : <Copy size={15} />}
            {copiado ? 'Copiado' : 'Copiar link'}
          </button>
          {puedeCompartirNativo && (
            <button
              type="button"
              role="menuitem"
              style={estiloOpcion}
              onClick={async () => {
                try {
                  await (navigator as Navigator & { share: (d: ShareData) => Promise<void> }).share({
                    title: props.tituloCompartir || 'Tinkay',
                    text: props.textoCompartir,
                    url: urlAbsoluta(),
                  });
                } catch {
                  // El cliente canceló.
                }
                setAbierto(false);
              }}
            >
              <Share2 size={15} />
              Más opciones…
            </button>
          )}
        </div>
      )}
    </div>
  );
}
