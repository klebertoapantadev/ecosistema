import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

const HOSTS_FOTO_PERMITIDOS = new Set([
  'oaybbpdxhlxjbpwnoymy.supabase.co',
  'www.tinkay.net',
  'tinkay.net',
  'tinkay-web.vercel.app',
]);

let cacheLogoDataUri: string | null = null;
let cacheFallbackFotoDataUri: string | null = null;

async function cargarArchivoDataUri(rutaRelativaPublic: string, mime: string): Promise<string | null> {
  try {
    const abs = path.join(process.cwd(), 'public', rutaRelativaPublic);
    const buf = await readFile(abs);
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

async function obtenerLogoTinkayDataUri(): Promise<string | null> {
  if (cacheLogoDataUri) return cacheLogoDataUri;
  cacheLogoDataUri = await cargarArchivoDataUri('img/logo/tinkay-logo.png', 'image/png');
  return cacheLogoDataUri;
}

async function obtenerFallbackFotoDataUri(): Promise<string | null> {
  if (cacheFallbackFotoDataUri) return cacheFallbackFotoDataUri;
  cacheFallbackFotoDataUri = await cargarArchivoDataUri(
    'img/extras/bouquet_rojo_recostado_tinkay.jpg',
    'image/jpeg'
  );
  return cacheFallbackFotoDataUri;
}

async function resolverFotoSeguraDataUri(fotoParam: string | null): Promise<string | null> {
  if (fotoParam && /^https?:\/\//i.test(fotoParam.trim())) {
    try {
      const parsed = new URL(fotoParam.trim());
      if (HOSTS_FOTO_PERMITIDOS.has(parsed.hostname.toLowerCase())) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 4500);
        try {
          const resp = await fetch(parsed.toString(), {
            signal: ctrl.signal,
            headers: { Accept: 'image/jpeg,image/png,image/webp,image/*' },
          });
          if (resp.ok) {
            const ct = (
              (resp.headers.get('content-type') || 'image/jpeg').split(';')[0] || 'image/jpeg'
            ).trim();
            if (/^image\/(jpeg|jpg|png)$/i.test(ct)) {
              const ab = await resp.arrayBuffer();
              if (ab.byteLength > 1000 && ab.byteLength < 6 * 1024 * 1024) {
                return `data:${ct};base64,${Buffer.from(ab).toString('base64')}`;
              }
            }
          }
        } finally {
          clearTimeout(timer);
        }
      }
    } catch {
      // Usar fallback local si falla red o timeout
    }
  }
  return obtenerFallbackFotoDataUri();
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const etiqueta = (searchParams.get('etiqueta') || 'CATÁLOGO EN LÍNEA · QUITO Y VALLES').trim().slice(0, 48);
  const titulo = (searchParams.get('titulo') || 'Flores y Eventos en Quito y Valles').trim().slice(0, 72);
  const subtitulo = (
    searchParams.get('subtitulo') ||
    'Arreglos florales frescos, bouquets y detalles con entrega a domicilio en Quito y Valles.'
  )
    .trim()
    .slice(0, 130);
  const precio = (searchParams.get('precio') || '').trim().slice(0, 24);
  const fotoParam = searchParams.get('foto');

  const [logoSrc, fotoSrc] = await Promise.all([
    obtenerLogoTinkayDataUri(),
    resolverFotoSeguraDataUri(fotoParam),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: '1200px',
          height: '630px',
          display: 'flex',
          flexDirection: 'row',
          background: '#F7F4EE',
          fontFamily: 'sans-serif',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Franja superior verde botánico Tinkay */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '12px',
            background: '#1B2E22',
            display: 'flex',
          }}
        />

        {/* Columna izquierda: Logo + Identidad + Título */}
        <div
          style={{
            width: '680px',
            height: '630px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '54px 48px 48px 56px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {logoSrc ? (
              <img
                src={logoSrc}
                alt="Tinkay"
                width={230}
                height={102}
                style={{ objectFit: 'contain', objectPosition: 'left center' }}
              />
            ) : (
              <div style={{ fontSize: 52, fontWeight: 800, color: '#1B2E22', display: 'flex' }}>
                Tinkay
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <div
                style={{
                  background: '#E6EFE9',
                  color: '#1F4B36',
                  fontSize: 18,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  padding: '8px 16px',
                  borderRadius: '999px',
                  display: 'flex',
                }}
              >
                {etiqueta.toUpperCase()}
              </div>
              {precio ? (
                <div
                  style={{
                    background: '#1B2E22',
                    color: '#FFFFFF',
                    fontSize: 20,
                    fontWeight: 800,
                    padding: '8px 16px',
                    borderRadius: '999px',
                    display: 'flex',
                  }}
                >
                  {precio}
                </div>
              ) : null}
            </div>

            <div
              style={{
                fontSize: 44,
                fontWeight: 800,
                lineHeight: 1.15,
                color: '#1B2E22',
                display: 'flex',
              }}
            >
              {titulo}
            </div>

            <div
              style={{
                fontSize: 23,
                lineHeight: 1.4,
                color: '#4E4A44',
                display: 'flex',
              }}
            >
              {subtitulo}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: '18px',
              borderTop: '2px solid #E4DED3',
            }}
          >
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: '#1B2E22',
                display: 'flex',
              }}
            >
              www.tinkay.net
            </div>
            <div
              style={{
                fontSize: 19,
                fontWeight: 600,
                color: '#2E6F56',
                display: 'flex',
              }}
            >
              Entrega a domicilio · Quito y Valles
            </div>
          </div>
        </div>

        {/* Columna derecha: Fotografía de producto destacado */}
        <div
          style={{
            width: '520px',
            height: '630px',
            padding: '38px 40px 38px 10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              width: '470px',
              height: '554px',
              borderRadius: '28px',
              overflow: 'hidden',
              background: '#EAE5DC',
              border: '3px solid #DFD8CC',
              boxShadow: '0 16px 36px rgba(27,46,34,0.14)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {fotoSrc ? (
              <img
                src={fotoSrc}
                alt={titulo}
                width={470}
                height={554}
                style={{ width: '470px', height: '554px', objectFit: 'cover' }}
              />
            ) : null}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
      },
    }
  );
}
