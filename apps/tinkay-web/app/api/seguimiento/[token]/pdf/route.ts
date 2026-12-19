import { NextResponse } from 'next/server';
import {
  formatearFechaConDiaSemanaEspanol,
  franjaHoraEnTextoNatural,
  obtenerConfiguracionTiendaCheckoutAction,
  obtenerSeguimientoPedidoPublicoAction,
} from '@eco/comercio';
import { generarPdfPedidoTiendaBytes } from '@eco/comercio/pdf-pedido-tienda';

export const dynamic = 'force-dynamic';

/** Comprobante PDF de un pedido creado desde el chat, con su número de pedido. */
export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const [res, configCheckout] = await Promise.all([
    obtenerSeguimientoPedidoPublicoAction(token),
    obtenerConfiguracionTiendaCheckoutAction('tinkay').catch(() => null),
  ]);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 404 });
  }

  const p = res.pedido;
  const origin = new URL(request.url).origin;
  const metodo = (p.metodoPago || '').toUpperCase();
  const metodoPagoEtiqueta = metodo.includes('PLUX') || metodo.includes('TARJETA')
    ? 'Tarjeta de Crédito / Débito'
    : metodo.includes('CREDITO')
      ? 'Crédito de cliente'
      : 'Transferencia Bancaria / QR DeUna';

  const pdfBytes = await generarPdfPedidoTiendaBytes({
    negocio: p.negocio || 'tinkay',
    codigoOrden: p.codigo,
    estadoEtiqueta: p.estadoCliente,
    esTransferencia: false,
    creadoEn: p.creadoEn || undefined,
    metodoPagoEtiqueta,
    nombreCliente: p.clienteNombre,
    modalidadEntregaEtiqueta: p.retiroEnLocal ? 'Retiro en tienda' : 'Envío a domicilio',
    direccionEntrega: p.retiroEnLocal ? null : p.lugar,
    fechaEntrega: p.fechaEntrega ? formatearFechaConDiaSemanaEspanol(p.fechaEntrega) : null,
    horarioEntrega: franjaHoraEnTextoNatural(p.franjaHora) || p.franjaHora,
    items: [{ nombre: p.producto, cantidad: 1, subtotal: p.totalUsd }],
    subtotalProductos: p.totalUsd,
    totalPagado: p.totalUsd,
    urlEstadoPedido: `${origin}/seguimiento/${encodeURIComponent(token)}`,
    whatsappTienda: p.whatsappLinea || configCheckout?.whatsappTienda || '+593 99 292 2343',
  });

  const nombreArchivo = `Pedido_${p.codigo.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombreArchivo}"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
