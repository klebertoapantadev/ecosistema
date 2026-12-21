'use client';

import React, { useEffect, useState } from 'react';
import {
  anexarParametroRefUrl,
  construirUrlWhatsappTienda,
  extraerCodigoRefWhatsappDeUrl,
  generarCodigoRefVisitanteWeb,
  registrarRedireccionWhatsappNavegador,
} from '@eco/comercio';

const CLAVE_CONVERSACION_STORAGE = 'eco_chat_conv_tinkay';
const CLAVE_VISITANTE_STORAGE = 'eco_chat_visitante_tinkay';
const CLAVE_WREF_ACTIVO_STORAGE = 'tnk_wref_activo';
const CLAVE_WA_ORIGEN_SESION = 'tnk_wa_origen_sesion_v1';
const EVENTO_WA_ORIGEN_ACTUALIZADO = 'tnk:wa-origen-actualizado';

interface VisitanteGuardadoStorage {
  nombre?: string;
  correo?: string;
  telefono?: string;
}

export interface EstadoOrigenWhatsappSesion {
  activo: boolean;
  wref: string | null;
  lineaTelefono: string | null;
  lineaNombre: string | null;
  lineaCodigo: string | null;
}

const ESTADO_WA_INACTIVO: EstadoOrigenWhatsappSesion = {
  activo: false,
  wref: null,
  lineaTelefono: null,
  lineaNombre: null,
  lineaCodigo: null,
};

let promesaResolucionLineaEnCurso: Promise<void> | null = null;

function leerEstadoOrigenWhatsappStorage(): EstadoOrigenWhatsappSesion {
  if (typeof window === 'undefined') return ESTADO_WA_INACTIVO;
  const wrefUrl = extraerCodigoRefWhatsappDeUrl(window.location.href);
  let guardado: Partial<EstadoOrigenWhatsappSesion> | null = null;
  try {
    const raw = window.sessionStorage.getItem(CLAVE_WA_ORIGEN_SESION);
    if (raw) {
      guardado = JSON.parse(raw) as Partial<EstadoOrigenWhatsappSesion>;
    }
  } catch {
    guardado = null;
  }

  const wrefFinal = wrefUrl || (guardado?.wref ? String(guardado.wref).trim().toUpperCase() : null);
  if (!wrefFinal) return ESTADO_WA_INACTIVO;

  // Si llegó un wref distinto en la URL, limpiar la línea previa para resolver la nueva
  const mismoWref = guardado?.wref && String(guardado.wref).toUpperCase() === wrefFinal;
  return {
    activo: true,
    wref: wrefFinal,
    lineaTelefono: mismoWref && guardado?.lineaTelefono ? String(guardado.lineaTelefono) : null,
    lineaNombre: mismoWref && guardado?.lineaNombre ? String(guardado.lineaNombre) : null,
    lineaCodigo: mismoWref && guardado?.lineaCodigo ? String(guardado.lineaCodigo) : null,
  };
}

function guardarEstadoOrigenWhatsappStorage(estado: EstadoOrigenWhatsappSesion): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(CLAVE_WA_ORIGEN_SESION, JSON.stringify(estado));
    if (estado.wref) {
      window.localStorage.setItem(CLAVE_WREF_ACTIVO_STORAGE, estado.wref);
    }
  } catch {
    // Ignorar modo privado sin storage
  }
  try {
    window.dispatchEvent(new CustomEvent(EVENTO_WA_ORIGEN_ACTUALIZADO, { detail: estado }));
  } catch {
    // Ignorar
  }
}

async function resolverYGuardarLineaWhatsappPorWref(
  wref: string,
  payloadAdicional?: Record<string, unknown>
): Promise<void> {
  if (typeof window === 'undefined' || !wref) return;
  const actual = leerEstadoOrigenWhatsappStorage();
  if (actual.wref === wref && actual.lineaTelefono && !payloadAdicional) return;

  const ejecutar = async () => {
    try {
      const resp = payloadAdicional
        ? await fetch('/api/omnicanal/puente-web', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ negocio: 'tinkay', ...payloadAdicional }),
            keepalive: true,
          })
        : await fetch(
            `/api/omnicanal/puente-web?negocio=tinkay&wref=${encodeURIComponent(wref)}`,
            { method: 'GET', cache: 'no-store' }
          );
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        ok?: boolean;
        lineaTelefono?: string | null;
        lineaNombre?: string | null;
        lineaCodigo?: string | null;
      };
      if (data?.lineaTelefono) {
        guardarEstadoOrigenWhatsappStorage({
          activo: true,
          wref,
          lineaTelefono: String(data.lineaTelefono),
          lineaNombre: data.lineaNombre ? String(data.lineaNombre) : null,
          lineaCodigo: data.lineaCodigo ? String(data.lineaCodigo) : null,
        });
      }
    } catch {
      // No bloquear la navegación si falla la consulta de línea
    }
  };

  if (!payloadAdicional && promesaResolucionLineaEnCurso) {
    return promesaResolucionLineaEnCurso;
  }
  const p = ejecutar().finally(() => {
    if (promesaResolucionLineaEnCurso === p) {
      promesaResolucionLineaEnCurso = null;
    }
  });
  if (!payloadAdicional) {
    promesaResolucionLineaEnCurso = p;
  }
  return p;
}

/**
 * Hook reactivo que indica si el visitante actual llegó desde una conversación de WhatsApp
 * (`?wref=WA-XXXXXX`) y expone el número exacto de la línea comercial con la que está chateando.
 */
export function useModoCompraWhatsapp(): EstadoOrigenWhatsappSesion {
  const [estado, setEstado] = useState<EstadoOrigenWhatsappSesion>(ESTADO_WA_INACTIVO);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const inicial = leerEstadoOrigenWhatsappStorage();
    setEstado(inicial);

    if (inicial.activo && inicial.wref && !inicial.lineaTelefono) {
      void resolverYGuardarLineaWhatsappPorWref(inicial.wref);
    }

    const onActualizado = (ev: Event) => {
      const custom = ev as CustomEvent<EstadoOrigenWhatsappSesion>;
      if (custom.detail && typeof custom.detail === 'object') {
        setEstado(custom.detail);
      } else {
        setEstado(leerEstadoOrigenWhatsappStorage());
      }
    };

    window.addEventListener(EVENTO_WA_ORIGEN_ACTUALIZADO, onActualizado);
    return () => {
      window.removeEventListener(EVENTO_WA_ORIGEN_ACTUALIZADO, onActualizado);
    };
  }, []);

  return estado;
}

export function IconoWhatsappVector({
  size = 17,
  color = 'currentColor',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <path
        fill={color}
        d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.77 14.07c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.83-.11-.42-.14-.97-.32-1.67-.62-2.94-1.27-4.86-4.24-5.01-4.44-.15-.2-1.2-1.59-1.2-3.04 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.49-.15.17-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1 2.08 1.31 2.38 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.49.22.57.35.07.12.07.72-.17 1.4Z"
      />
    </svg>
  );
}

export function obtenerContextoVisitanteOmnicanal(): {
  claveHiloWeb: string;
  refWeb: string;
  wrefActivo: string | null;
  lineaWhatsappOrigen: string | null;
  visitante: VisitanteGuardadoStorage;
} {
  if (typeof window === 'undefined') {
    return {
      claveHiloWeb: 'web-ssr',
      refWeb: 'TNK-WEB000',
      wrefActivo: null,
      lineaWhatsappOrigen: null,
      visitante: {},
    };
  }

  let claveHiloWeb = window.localStorage.getItem(CLAVE_CONVERSACION_STORAGE) || '';
  if (!claveHiloWeb || !/^[A-Za-z0-9_-]{8,64}$/.test(claveHiloWeb)) {
    claveHiloWeb =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      window.localStorage.setItem(CLAVE_CONVERSACION_STORAGE, claveHiloWeb);
    } catch {
      // Ignorar modo privado sin storage
    }
  }

  let visitante: VisitanteGuardadoStorage = {};
  try {
    const rawVis = window.localStorage.getItem(CLAVE_VISITANTE_STORAGE);
    if (rawVis) {
      visitante = JSON.parse(rawVis) as VisitanteGuardadoStorage;
    }
  } catch {
    // Ignorar JSON inválido
  }

  const sesionWa = leerEstadoOrigenWhatsappStorage();
  let wrefActivo: string | null = sesionWa.wref;
  if (!wrefActivo) {
    try {
      wrefActivo =
        extraerCodigoRefWhatsappDeUrl(window.location.href) ||
        window.localStorage.getItem(CLAVE_WREF_ACTIVO_STORAGE) ||
        null;
    } catch {
      wrefActivo = null;
    }
  }

  return {
    claveHiloWeb,
    refWeb: generarCodigoRefVisitanteWeb(claveHiloWeb, 'tinkay'),
    wrefActivo,
    lineaWhatsappOrigen: sesionWa.lineaTelefono,
    visitante,
  };
}

function despacharBeaconPuente(payload: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  const cuerpo = JSON.stringify({ negocio: 'tinkay', ...payload });
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([cuerpo], { type: 'application/json' });
      const enviado = navigator.sendBeacon('/api/omnicanal/puente-web', blob);
      if (enviado) return;
    }
  } catch {
    // Fallback a fetch keepalive
  }
  void fetch('/api/omnicanal/puente-web', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: cuerpo,
    keepalive: true,
  }).catch(() => {});
}

/**
 * Detecta si el cliente llegó a la web desde un enlace enviado en WhatsApp (`?wref=WA-XXXXXX`),
 * activa el modo de compra hacia WhatsApp para esta sesión y resuelve la línea comercial exacta.
 */
export function capturarWrefEntranteNavegador(): string | null {
  if (typeof window === 'undefined') return null;
  const wrefUrl = extraerCodigoRefWhatsappDeUrl(window.location.href);
  const sesionPrev = leerEstadoOrigenWhatsappStorage();
  const wref = wrefUrl || sesionPrev.wref;
  if (!wref) return null;

  if (wrefUrl) {
    guardarEstadoOrigenWhatsappStorage({
      activo: true,
      wref: wrefUrl,
      lineaTelefono: sesionPrev.wref === wrefUrl ? sesionPrev.lineaTelefono : null,
      lineaNombre: sesionPrev.wref === wrefUrl ? sesionPrev.lineaNombre : null,
      lineaCodigo: sesionPrev.wref === wrefUrl ? sesionPrev.lineaCodigo : null,
    });
  }

  const ctx = obtenerContextoVisitanteOmnicanal();
  void resolverYGuardarLineaWhatsappPorWref(wref, {
    direccion: 'WHATSAPP_A_WEB',
    wref,
    refWeb: ctx.refWeb,
    claveHiloWeb: ctx.claveHiloWeb,
    urlPagina: window.location.href,
    visitanteNombre: ctx.visitante.nombre || null,
    visitanteCorreo: ctx.visitante.correo || null,
    visitanteTelefono: ctx.visitante.telefono || null,
  });

  return wref;
}

const registroEventosWrefEnviados = new Map<string, number>();

function debeEmitirEventoWref(claveEvento: string, ventanaMs = 90_000): boolean {
  const ahora = Date.now();
  const prev = registroEventosWrefEnviados.get(claveEvento);
  if (prev && ahora - prev < ventanaMs) return false;
  registroEventosWrefEnviados.set(claveEvento, ahora);
  if (registroEventosWrefEnviados.size > 60) {
    const primera = registroEventosWrefEnviados.keys().next().value;
    if (primera) registroEventosWrefEnviados.delete(primera);
  }
  return true;
}

function despacharActividadWref(
  claveDedupe: string,
  payload: Record<string, unknown>
): void {
  if (typeof window === 'undefined') return;
  const ctx = obtenerContextoVisitanteOmnicanal();
  if (!ctx.wrefActivo) return;
  if (!debeEmitirEventoWref(`${ctx.wrefActivo}:${claveDedupe}`)) return;

  despacharBeaconPuente({
    direccion: 'WHATSAPP_A_WEB',
    wref: ctx.wrefActivo,
    refWeb: ctx.refWeb,
    claveHiloWeb: ctx.claveHiloWeb,
    urlPagina: window.location.href,
    visitanteNombre: ctx.visitante.nombre || null,
    visitanteCorreo: ctx.visitante.correo || null,
    visitanteTelefono: ctx.visitante.telefono || null,
    ...payload,
  });
}

/**
 * Cuando un cliente que vino desde WhatsApp abre la ficha de un producto en la web,
 * notifica en tiempo real al hilo de WhatsApp qué arreglo está viendo.
 */
export function notificarVisitaProductoDesdeWhatsapp(params: {
  productoNombre: string;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  urlPagina?: string | null;
}): void {
  despacharActividadWref(
    `prod:${params.productoSlug || params.productoNombre}:${params.varianteNombre || ''}`,
    {
      tipoEvento: 'PRODUCTO_VISTO',
      productoNombre: params.productoNombre,
      productoSlug: params.productoSlug || null,
      varianteNombre: params.varianteNombre || null,
      pvp: params.pvp ?? null,
      urlPagina:
        params.urlPagina || (typeof window !== 'undefined' ? window.location.href : null),
    }
  );
}

export function notificarNavegacionCategoriaDesdeWhatsapp(params: {
  categoriaId: string;
  categoriaNombre: string;
  urlPagina?: string | null;
}): void {
  const nombre = String(params.categoriaNombre || '').trim();
  if (!nombre) return;
  despacharActividadWref(`cat:${params.categoriaId || nombre}`, {
    tipoEvento: 'NAVEGACION_CATEGORIA',
    categoriaNombre: nombre,
    urlPagina:
      params.urlPagina || (typeof window !== 'undefined' ? window.location.href : null),
  });
}

export function notificarBusquedaCatalogoDesdeWhatsapp(params: {
  termino: string;
  urlPagina?: string | null;
}): void {
  const limpio = String(params.termino || '').trim();
  if (limpio.length < 3) return;
  despacharActividadWref(`busq:${limpio.toLowerCase()}`, {
    tipoEvento: 'BUSQUEDA_WEB',
    terminoBusqueda: limpio,
    urlPagina:
      params.urlPagina || (typeof window !== 'undefined' ? window.location.href : null),
  });
}

export function notificarMeGustaDesdeWhatsapp(params: {
  productoNombre: string;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  urlPagina?: string | null;
}): void {
  despacharActividadWref(
    `like:${params.productoSlug || params.productoNombre}:${params.varianteNombre || ''}`,
    {
      tipoEvento: 'ME_GUSTA',
      productoNombre: params.productoNombre,
      productoSlug: params.productoSlug || null,
      varianteNombre: params.varianteNombre || null,
      pvp: params.pvp ?? null,
      urlPagina:
        params.urlPagina || (typeof window !== 'undefined' ? window.location.href : null),
    }
  );
}

export function notificarAgregarCarritoDesdeWhatsapp(params: {
  productoNombre: string;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  pvp?: number | null;
  urlPagina?: string | null;
}): void {
  despacharActividadWref(
    `cart:${params.productoSlug || params.productoNombre}:${params.varianteNombre || ''}`,
    {
      tipoEvento: 'AGREGAR_CARRITO',
      productoNombre: params.productoNombre,
      productoSlug: params.productoSlug || null,
      varianteNombre: params.varianteNombre || null,
      pvp: params.pvp ?? null,
      urlPagina:
        params.urlPagina || (typeof window !== 'undefined' ? window.location.href : null),
    }
  );
}

function abrirEnlaceWhatsappNavegador(hrefWa: string): void {
  if (typeof window === 'undefined') return;
  const ventana = window.open(hrefWa, '_blank', 'noopener,noreferrer');
  if (!ventana) {
    window.location.href = hrefWa;
  }
}

/**
 * Regresa al cliente exactamente a la línea de WhatsApp desde la que vino (`wref`),
 * llevando el producto elegido, variante/tamaño, cantidad, personalización y extras seleccionados.
 */
export function comprarProductoRegresandoAWhatsapp(params: {
  whatsappTiendaFallback?: string | null;
  productoNombre: string;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  cantidad?: number | null;
  precioUsd?: number | null;
  detallesSeleccionados?: string[] | null;
  extrasSeleccionados?: string[] | null;
  urlProducto?: string | null;
  /** Foto que el cliente estaba viendo: referencia para el taller ("Mismos colores de la foto"). */
  fotoReferenciaUrl?: string | null;
}): void {
  const ctx = obtenerContextoVisitanteOmnicanal();
  const sesionWa = leerEstadoOrigenWhatsappStorage();
  const numeroDestino =
    sesionWa.lineaTelefono || params.whatsappTiendaFallback || '+593 99 292 2343';

  const urlBase =
    params.urlProducto ||
    (typeof window !== 'undefined' ? window.location.href : 'https://www.tinkay.net');
  const urlConRef = anexarParametroRefUrl(urlBase, 'ref', ctx.refWeb);

  despacharBeaconPuente({
    direccion: 'WEB_A_WHATSAPP',
    refWeb: ctx.refWeb,
    wref: ctx.wrefActivo,
    claveHiloWeb: ctx.claveHiloWeb,
    productoNombre: params.productoNombre,
    productoSlug: params.productoSlug || null,
    varianteNombre: params.varianteNombre || null,
    pvp: params.precioUsd ?? null,
    urlPagina: urlConRef,
    visitanteNombre: ctx.visitante.nombre || null,
    visitanteCorreo: ctx.visitante.correo || null,
    visitanteTelefono: ctx.visitante.telefono || null,
  });

  registrarRedireccionWhatsappNavegador({
    negocio: 'tinkay',
    refWeb: ctx.refWeb,
    wref: ctx.wrefActivo,
    productoNombre: params.productoNombre,
    productoSlug: params.productoSlug || null,
    varianteNombre: params.varianteNombre || null,
    pvp: params.precioUsd ?? null,
    ubicacion: `Comprar WA: ${params.productoNombre}`,
    urlDestino: urlConRef,
  });

  const nombreProd = String(params.productoNombre || '').trim();
  const varLimpia = String(params.varianteNombre || '')
    .replace(/\s*\(\s*tarifa\s+est[aá]ndar\s*\)/gi, '')
    .replace(/\s*\(\s*est[aá]ndar\s*\)/gi, '')
    .trim();
  const incluirVariante =
    Boolean(varLimpia) &&
    !/^(?:est[aá]ndar|única|unica|default)$/i.test(varLimpia) &&
    !nombreProd.toLowerCase().includes(varLimpia.toLowerCase());

  const tituloProducto = incluirVariante ? `${nombreProd} (${varLimpia})` : nombreProd;
  const cantNum = Number(params.cantidad ?? 1);
  const prefijoCant = Number.isFinite(cantNum) && cantNum > 1 ? `${Math.round(cantNum)}× ` : '';
  const precioNum = Number(params.precioUsd ?? 0);
  const sufijoPrecio =
    Number.isFinite(precioNum) && precioNum > 0
      ? ` — $${Number.isInteger(precioNum) ? precioNum : precioNum.toFixed(2)}`
      : '';

  const lineas: string[] = [
    `Hola, deseo comprar: *${prefijoCant}${tituloProducto}*${sufijoPrecio} 💐`,
  ];

  const detallesLimpios = (params.detallesSeleccionados ?? [])
    .map((d) => String(d || '').trim())
    .filter(Boolean);
  if (detallesLimpios.length > 0) {
    lineas.push(`• Detalle: ${detallesLimpios.join(' · ')}`);
  }

  const extrasLimpios = (params.extrasSeleccionados ?? [])
    .map((e) => String(e || '').trim())
    .filter(Boolean);
  if (extrasLimpios.length > 0) {
    lineas.push(`• Extras: ${extrasLimpios.join(', ')}`);
  }

  let fotoRef = String(params.fotoReferenciaUrl || '').trim();
  if (fotoRef.startsWith('/') && typeof window !== 'undefined') {
    fotoRef = `${window.location.origin}${fotoRef}`;
  }
  if (/^https?:\/\//i.test(fotoRef)) {
    lineas.push(`📷 Foto de referencia: ${fotoRef}`);
  }

  if (urlConRef) {
    lineas.push(`🔗 ${urlConRef}`);
  }

  const hrefWa = construirUrlWhatsappTienda(numeroDestino, lineas.join('\n'));
  abrirEnlaceWhatsappNavegador(hrefWa);
}

/**
 * Construye el enlace oficial `https://wa.me/...` con código `TNK-XXXXXX`, registra
 * el contexto del visitante/producto en el puente omnicanal y abre WhatsApp.
 */
export function abrirWhatsappTiendaConPuenteOmnicanal(params: {
  whatsappTienda?: string | null;
  productoNombre?: string | null;
  productoSlug?: string | null;
  varianteNombre?: string | null;
  precioUsd?: number | null;
  composicionResumen?: string | null;
  urlProducto?: string | null;
  consultaInicial?: string | null;
}): void {
  const ctx = obtenerContextoVisitanteOmnicanal();
  const sesionWa = leerEstadoOrigenWhatsappStorage();
  const numeroTienda =
    sesionWa.lineaTelefono || params.whatsappTienda || '+593 99 292 2343';
  const urlActual =
    params.urlProducto ||
    (typeof window !== 'undefined' ? window.location.href : 'https://tinkay-web.vercel.app');
  const urlConRef = anexarParametroRefUrl(urlActual, 'ref', ctx.refWeb);

  despacharBeaconPuente({
    direccion: 'WEB_A_WHATSAPP',
    refWeb: ctx.refWeb,
    wref: ctx.wrefActivo,
    claveHiloWeb: ctx.claveHiloWeb,
    productoNombre: params.productoNombre || null,
    productoSlug: params.productoSlug || null,
    varianteNombre: params.varianteNombre || null,
    pvp: params.precioUsd ?? null,
    urlPagina: urlConRef,
    visitanteNombre: ctx.visitante.nombre || null,
    visitanteCorreo: ctx.visitante.correo || null,
    visitanteTelefono: ctx.visitante.telefono || null,
  });

  registrarRedireccionWhatsappNavegador({
    negocio: 'tinkay',
    refWeb: ctx.refWeb,
    wref: ctx.wrefActivo,
    productoNombre: params.productoNombre || null,
    productoSlug: params.productoSlug || null,
    varianteNombre: params.varianteNombre || null,
    pvp: params.precioUsd ?? null,
    ubicacion: params.productoNombre ? `Producto: ${params.productoNombre}` : 'Botón WhatsApp Tienda',
    urlDestino: urlConRef,
  });

  let mensaje = '';
  if (params.productoNombre) {
    const nombreProd = String(params.productoNombre || '').trim();
    const varLimpia = String(params.varianteNombre || '')
      .replace(/\s*\(\s*tarifa\s+est[aá]ndar\s*\)/gi, '')
      .replace(/\s*\(\s*est[aá]ndar\s*\)/gi, '')
      .trim();
    const incluirVariante =
      Boolean(varLimpia) &&
      !/^(?:est[aá]ndar|única|unica|default)$/i.test(varLimpia) &&
      !nombreProd.toLowerCase().includes(varLimpia.toLowerCase());
    const detalleVar = incluirVariante ? ` (${varLimpia})` : '';
    const detallePrecio =
      params.precioUsd != null && params.precioUsd > 0
        ? ` — $${params.precioUsd.toFixed(2)} USD`
        : '';
    const detalleComposicion = params.composicionResumen?.trim()
      ? `\n🌸 Incluye: ${params.composicionResumen.trim()}`
      : '';
    mensaje = `Hola Tinkay 🌿, deseo más información sobre *${nombreProd}*${detalleVar}${detallePrecio}.${detalleComposicion}\n🔗 ${urlConRef}`;
  } else if (params.consultaInicial && params.consultaInicial.trim()) {
    mensaje = `${params.consultaInicial.trim()}\n(Ref Web: ${ctx.refWeb})`;
  } else {
    mensaje = `Hola Tinkay 🌿, vengo desde la tienda web y deseo asesoría personalizada.\n(Ref Web: ${ctx.refWeb})`;
  }

  const hrefWa = construirUrlWhatsappTienda(numeroTienda, mensaje);
  abrirEnlaceWhatsappNavegador(hrefWa);
}
