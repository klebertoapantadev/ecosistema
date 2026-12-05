import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Download,
  Heart,
  MapPin,
  MessageCircle,
  Package,
  Store,
  Truck,
} from 'lucide-react';
import {
  construirUrlWhatsappTienda,
  obtenerConfiguracionTiendaCheckoutAction,
  obtenerProformaPorTokenAction,
} from '@eco/comercio';
import { formatearNombreProductoConVariante } from '@eco/comercio/pdf-pedido-tienda';

export const dynamic = 'force-dynamic';

interface PasoEstado {
  clave: string;
  titulo: string;
  completado: boolean;
  actual: boolean;
}

function resolverPasosPedido(
  estadoRaw: string,
  esRetiro: boolean,
  esTransferenciaPendiente: boolean
): {
  etiquetaEstado: string;
  descripcionEstado: string;
  tono: 'verde' | 'ambar' | 'rojo';
  pasos: PasoEstado[];
} {
  const est = (estadoRaw || '').toUpperCase();
  if (est === 'CANCELADO' || est === 'RECHAZADA') {
    return {
      etiquetaEstado: 'Cancelado',
      descripcionEstado: 'Este pedido fue cancelado. Si necesitas ayuda, escríbenos por WhatsApp.',
      tono: 'rojo',
      pasos: [],
    };
  }

  let nivel = 1;
  let etiquetaEstado = esTransferenciaPendiente ? 'En verificación' : 'Confirmado';
  let descripcionEstado = esTransferenciaPendiente
    ? 'Recibimos tu pedido y estamos verificando el comprobante de transferencia.'
    : 'Tu pago está confirmado. Nuestro taller floral ya tiene tu pedido en agenda.';

  if (est === 'ENTREGADO') {
    nivel = 4;
    etiquetaEstado = 'Entregado';
    descripcionEstado = esRetiro
      ? 'Tu pedido fue retirado en tienda. ¡Gracias por elegir Tinkay!'
      : 'Tu pedido fue entregado con éxito. ¡Gracias por elegir Tinkay!';
  } else if (est === 'DESPACHADO' || est === 'EN_CAMINO') {
    nivel = 3;
    etiquetaEstado = esRetiro ? 'Listo para retiro' : 'En camino';
    descripcionEstado = esRetiro
      ? 'Tu arreglo ya está listo en tienda para ser retirado.'
      : 'Tu arreglo salió de taller y se encuentra en ruta de entrega.';
  } else if (est === 'LISTO_ENTREGA') {
    nivel = 3;
    etiquetaEstado = esRetiro ? 'Listo para retiro' : 'Listo para despacho';
    descripcionEstado = esRetiro
      ? 'Tu pedido está terminado y listo para retirar en tienda.'
      : 'Tu arreglo está listo y próximo a salir a reparto.';
  } else if (est === 'EN_PREPARACION') {
    nivel = 2;
    etiquetaEstado = 'En preparación';
    descripcionEstado = 'Nuestros floristas están elaborando tu arreglo con flores frescas.';
  } else if (est === 'PAGADO' || est === 'APROBADA' || est === 'FACTURADA' || est === 'ORDEN_CONFIRMADA') {
    nivel = esTransferenciaPendiente ? 0 : 1;
  } else if (esTransferenciaPendiente) {
    nivel = 0;
  }

  const titulos = [
    'Pedido recibido',
    'Pago confirmado',
    'En preparación',
    esRetiro ? 'Listo para retiro' : 'En camino',
    'Entregado',
  ];

  const pasos: PasoEstado[] = titulos.map((titulo, idx) => ({
    clave: `paso_${idx}`,
    titulo,
    completado: idx <= nivel,
    actual: idx === nivel,
  }));

  return {
    etiquetaEstado,
    descripcionEstado,
    tono: esTransferenciaPendiente && nivel === 0 ? 'ambar' : 'verde',
    pasos,
  };
}

function formatearFechaLegible(fecha?: string | null): string {
  if (!fecha) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha.trim());
  if (!m) return fecha;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return fecha;
  return d.toLocaleDateString('es-EC', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default async function PaginaEstadoPedidoTinkay({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const [res, configCheckout] = await Promise.all([
    obtenerProformaPorTokenAction(token),
    obtenerConfiguracionTiendaCheckoutAction('tinkay').catch(() => null),
  ]);

  if (!res.ok) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          background: '#FAF8F5',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: '440px',
            width: '100%',
            padding: '28px 24px',
            borderRadius: '16px',
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            textAlign: 'center',
          }}
        >
          <h1 style={{ margin: '0 0 8px', fontSize: '1.25rem', color: '#1F1C19' }}>
            Pedido no encontrado
          </h1>
          <p style={{ margin: '0 0 20px', fontSize: '0.9rem', color: '#57524C', lineHeight: 1.5 }}>
            {res.error || 'No pudimos localizar este pedido. Verifica el enlace o contáctanos por WhatsApp.'}
          </p>
          <Link
            href="/"
            title="Volver a la tienda Tinkay"
            aria-label="Ir a la tienda"
            style={{
              display: 'inline-block',
              padding: '11px 22px',
              borderRadius: '999px',
              background: '#2D4734',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.88rem',
            }}
          >
            Ir a la tienda
          </Link>
        </div>
      </main>
    );
  }

  const p = res.proforma;
  const esRetiro = Boolean(p.ubicacion.retiroEnLocal);
  const esTransferencia =
    !p.ultimoPagoPlux?.autorizacion && (p.metodoPago || '').toLowerCase().includes('transfer');
  const estadoActualRaw = p.estadoTaller || p.estado;
  const esPendienteTransf =
    esTransferencia &&
    !['PAGADO', 'APROBADA', 'FACTURADA', 'EN_PREPARACION', 'LISTO_ENTREGA', 'DESPACHADO', 'ENTREGADO'].includes(
      estadoActualRaw.toUpperCase()
    );

  const infoEstado = resolverPasosPedido(estadoActualRaw, esRetiro, esPendienteTransf);
  const subtotalProductos =
    Math.round(p.items.reduce((acc, it) => acc + Number(it.totalLinea || 0), 0) * 100) / 100;
  const urlPdf = `/api/pedido/${encodeURIComponent(p.tokenAprobacion)}/pdf`;
  const urlEditarTarjeta = p.tokenEdicionTarjeta
    ? `/tarjeta-editar/${encodeURIComponent(p.tokenEdicionTarjeta)}`
    : null;
  const whatsappTienda = configCheckout?.whatsappTienda || '+593 99 292 2343';
  const urlWhatsapp = construirUrlWhatsappTienda(
    whatsappTienda,
    `Hola Tinkay, consulto el estado de mi pedido ${p.codigoProforma} ($${p.total.toFixed(2)} USD).`
  );

  const fechaLegible = formatearFechaLegible(p.entregaDetalle?.fechaEntrega || p.evento.fechaEvento);
  const horarioTexto =
    p.entregaDetalle?.franjaHoraria === 'hora_exacta' && p.entregaDetalle?.horaExacta
      ? `Hora exacta ${p.entregaDetalle.horaExacta}`
      : p.entregaDetalle?.franjaHoraria || '';

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#FAF8F5',
        padding: '20px 14px 40px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: '#1F1C19',
      }}
    >
      <div
        style={{
          maxWidth: '560px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {/* Cabecera */}
        <header
          style={{
            background: '#2D4734',
            color: '#FFFFFF',
            borderRadius: '16px',
            padding: '20px 20px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ fontSize: '0.78rem', fontWeight: 700, opacity: 0.85, letterSpacing: '0.04em' }}>
              TINKAY FLORISTERÍA
            </span>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 11px',
                borderRadius: '999px',
                fontSize: '0.76rem',
                fontWeight: 800,
                background:
                  infoEstado.tono === 'ambar'
                    ? '#FEF3C7'
                    : infoEstado.tono === 'rojo'
                    ? '#FEE2E2'
                    : '#DCFCE7',
                color:
                  infoEstado.tono === 'ambar'
                    ? '#92400E'
                    : infoEstado.tono === 'rojo'
                    ? '#991B1B'
                    : '#166534',
              }}
            >
              {infoEstado.tono === 'ambar' ? <Clock size={13} /> : <CheckCircle2 size={13} />}
              <span>{infoEstado.etiquetaEstado}</span>
            </span>
          </div>

          <h1 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
            Pedido {p.codigoProforma}
          </h1>
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'rgba(255,255,255,0.88)', lineHeight: 1.45 }}>
            {infoEstado.descripcionEstado}
          </p>
        </header>

        {/* Acciones directas */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: urlEditarTarjeta ? 'repeat(2, minmax(0, 1fr))' : '1fr',
            gap: '10px',
          }}
        >
          <a
            href={urlPdf}
            download={`Pedido_${p.codigoProforma.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`}
            title="Descargar comprobante del pedido en PDF"
            aria-label="Descargar PDF"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              padding: '12px 14px',
              borderRadius: '12px',
              background: '#221E1B',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.86rem',
            }}
          >
            <Download size={16} />
            <span>Descargar PDF</span>
          </a>

          {urlEditarTarjeta && (
            <Link
              href={urlEditarTarjeta}
              title="Llenar o actualizar tu tarjeta personalizada"
              aria-label="Editar tarjeta"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                padding: '12px 14px',
                borderRadius: '12px',
                background: '#C25E85',
                color: '#FFFFFF',
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.86rem',
              }}
            >
              <Heart size={16} />
              <span>Editar tarjeta</span>
            </Link>
          )}
        </div>

        {/* Línea de tiempo del estado */}
        {infoEstado.pasos.length > 0 && (
          <section
            style={{
              background: '#FFFFFF',
              border: '1px solid #E6E2DA',
              borderRadius: '14px',
              padding: '16px 18px',
            }}
          >
            <h2
              style={{
                margin: '0 0 12px',
                fontSize: '0.8rem',
                fontWeight: 800,
                color: '#57524C',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              Seguimiento del pedido
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {infoEstado.pasos.map((paso, idx) => (
                <div
                  key={paso.clave}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    opacity: paso.completado ? 1 : 0.45,
                  }}
                >
                  <div
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '999px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      background: paso.completado ? '#2D4734' : '#ECE8E0',
                      color: paso.completado ? '#FFFFFF' : '#847D74',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                    }}
                  >
                    {paso.completado ? '✓' : idx + 1}
                  </div>
                  <span
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: paso.actual ? 800 : 600,
                      color: paso.actual ? '#2D4734' : '#1F1C19',
                    }}
                  >
                    {paso.titulo}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Datos de entrega y pago */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            borderRadius: '14px',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.88rem', color: '#2D4734' }}>
            {esRetiro ? <Store size={16} /> : <Truck size={16} />}
            <span>{esRetiro ? 'Retiro en tienda' : 'Entrega a domicilio'}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem', color: '#3F3A35' }}>
            {(fechaLegible || horarioTexto) && (
              <div>
                <strong style={{ color: '#57524C' }}>Fecha y horario:</strong>{' '}
                {[fechaLegible, horarioTexto].filter(Boolean).join(' · ')}
              </div>
            )}
            {p.entregaDetalle?.destinatarioNombre && (
              <div>
                <strong style={{ color: '#57524C' }}>Recibe:</strong>{' '}
                {p.entregaDetalle.destinatarioNombre}
                {p.entregaDetalle.destinatarioTelefono ? ` · ${p.entregaDetalle.destinatarioTelefono}` : ''}
              </div>
            )}
            {p.ubicacion.direccion && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '5px' }}>
                <MapPin size={14} style={{ flexShrink: 0, marginTop: '3px', color: '#847D74' }} />
                <span>
                  {p.ubicacion.direccion}
                  {p.ubicacion.zonaDetectada ? ` (${p.ubicacion.zonaDetectada})` : ''}
                </span>
              </div>
            )}
            {(p.entregaDetalle?.instruccionesEntrega || p.ubicacion.referencia) && (
              <div>
                <strong style={{ color: '#57524C' }}>Instrucciones:</strong>{' '}
                {p.entregaDetalle?.instruccionesEntrega || p.ubicacion.referencia}
              </div>
            )}
            {typeof p.entregaDetalle?.envioAnonimo === 'boolean' && (
              <div>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    background: p.entregaDetalle.envioAnonimo ? '#FCE7F0' : '#ECF7F0',
                    color: p.entregaDetalle.envioAnonimo ? '#9D3B63' : '#2D4734',
                  }}
                >
                  {p.entregaDetalle.envioAnonimo
                    ? 'Envío anónimo (no revelar remitente)'
                    : 'Autoriza indicar remitente si preguntan'}
                </span>
              </div>
            )}
            <div style={{ fontSize: '0.76rem' }}>
              <Link
                href="/politicas-entrega"
                style={{ color: '#2D4734', fontWeight: 700, textDecoration: 'underline' }}
              >
                Ver política de horarios y entregas ↗
              </Link>
            </div>
            <div style={{ paddingTop: '6px', borderTop: '1px dashed #E6E2DA' }}>
              <strong style={{ color: '#57524C' }}>Pago:</strong>{' '}
              {p.ultimoPagoPlux?.autorizacion || (p.metodoPago || '').toLowerCase() === 'plux'
                ? 'Tarjeta (PLUX)'
                : 'Transferencia / DeUna'}
              {p.ultimoPagoPlux?.autorizacion ? ` · Aut. ${p.ultimoPagoPlux.autorizacion}` : ''}
            </div>
          </div>
        </section>

        {/* Artículos y desglose de totales */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            borderRadius: '14px',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, fontSize: '0.88rem', color: '#1F1C19' }}>
            <Package size={16} />
            <span>Detalle del pedido</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {p.items.map((it, idx) => (
              <div
                key={`${it.descripcion}-${idx}`}
                style={{
                  padding: '9px 11px',
                  borderRadius: '10px',
                  background: '#FAF8F5',
                  border: '1px solid #ECE8E0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '3px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '10px',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                  }}
                >
                  <span>
                    {it.cantidad}x {formatearNombreProductoConVariante(it.descripcion, it.varianteNombre)}
                  </span>
                  <span style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
                    ${Number(it.totalLinea || 0).toFixed(2)}
                  </span>
                </div>
                {it.personalizacionResumen && (
                  <span style={{ fontSize: '0.76rem', color: '#57524C' }}>
                    Personalización: {it.personalizacionResumen}
                  </span>
                )}
                {it.dedicatoriaResumen && (
                  <span style={{ fontSize: '0.75rem', color: '#6B655E' }}>
                    Tarjeta: {it.dedicatoriaResumen}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div
            style={{
              paddingTop: '10px',
              borderTop: '1px solid #E6E2DA',
              display: 'flex',
              flexDirection: 'column',
              gap: '5px',
              fontSize: '0.84rem',
              color: '#57524C',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>Productos</span>
              <span>${(subtotalProductos > 0 ? subtotalProductos : Math.max(0, p.total - p.flete)).toFixed(2)}</span>
            </div>
            {p.flete > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Envío</span>
                <span>${p.flete.toFixed(2)}</span>
              </div>
            )}
            {(p.recargoHorarioExacto || 0) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Horario exacto</span>
                <span>${Number(p.recargoHorarioExacto).toFixed(2)}</span>
              </div>
            )}
            {p.descuento > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#166534' }}>
                <span>Descuento</span>
                <span>-${p.descuento.toFixed(2)}</span>
              </div>
            )}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                paddingTop: '7px',
                marginTop: '3px',
                borderTop: '1px dashed #D5CFC4',
                fontSize: '0.96rem',
                fontWeight: 800,
                color: '#1F1C19',
              }}
            >
              <span>{esPendienteTransf ? 'Total del pedido' : 'Total pagado'}</span>
              <span>${p.total.toFixed(2)} USD</span>
            </div>
          </div>
        </section>

        {/* Soporte y retorno */}
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <a
            href={urlWhatsapp}
            target="_blank"
            rel="noopener noreferrer"
            title="Consultar por WhatsApp"
            aria-label="WhatsApp"
            style={{
              flex: '1 1 160px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              padding: '11px 16px',
              borderRadius: '12px',
              background: '#FFFFFF',
              border: '1px solid #16A34A',
              color: '#15803D',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.86rem',
            }}
          >
            <MessageCircle size={16} />
            <span>WhatsApp</span>
          </a>

          <Link
            href="/"
            title="Volver a la tienda Tinkay"
            aria-label="Volver a tienda"
            style={{
              flex: '1 1 160px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '11px 16px',
              borderRadius: '12px',
              background: '#2D4734',
              color: '#FFFFFF',
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.86rem',
            }}
          >
            Volver a tienda
          </Link>
        </div>
      </div>
    </main>
  );
}
