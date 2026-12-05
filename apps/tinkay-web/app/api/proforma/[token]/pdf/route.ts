import { NextResponse } from 'next/server';
import {
  obtenerConfiguracionTiendaCheckoutAction,
  obtenerProformaPorTokenAction,
} from '@eco/comercio';
import { generarPdfProformaBytes } from '@eco/comercio/pdf-proforma';
import { generarPdfPedidoTiendaBytes } from '@eco/comercio/pdf-pedido-tienda';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const res = await obtenerProformaPorTokenAction(token);

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 404 });
  }

  const p = res.proforma;
  const origin = new URL(request.url).origin;
  const esPedidoTienda =
    p.tipoOrigen === 'PEDIDO_TIENDA' ||
    p.codigoProforma.toUpperCase().includes('-ORD-');

  if (esPedidoTienda) {
    const configCheckout = await obtenerConfiguracionTiendaCheckoutAction('tinkay').catch(() => null);
    const est = (p.estadoTaller || p.estado || '').toUpperCase();
    const esTransfPend =
      !p.ultimoPagoPlux?.autorizacion &&
      (p.metodoPago || '').toLowerCase().includes('transfer') &&
      !['PAGADO', 'APROBADA', 'FACTURADA', 'EN_PREPARACION', 'LISTO_ENTREGA', 'DESPACHADO', 'ENTREGADO'].includes(est);
    const estadoEtiqueta =
      est === 'ENTREGADO'
        ? 'Entregado'
        : est === 'DESPACHADO' || est === 'EN_CAMINO'
        ? 'En camino'
        : est === 'LISTO_ENTREGA'
        ? 'Listo para entrega'
        : est === 'EN_PREPARACION'
        ? 'En preparación'
        : esTransfPend
        ? 'En verificación'
        : 'Confirmado';

    const subtotalProductos =
      Math.round(p.items.reduce((acc, it) => acc + Number(it.totalLinea || 0), 0) * 100) / 100;
    const esRetiro = Boolean(p.ubicacion.retiroEnLocal);
    const modalidadEtiqueta = esRetiro
      ? 'Retiro en tienda'
      : p.ubicacion.zonaDetectada
      ? `Envío a domicilio (${p.ubicacion.zonaDetectada})`
      : 'Envío a domicilio';
    const horarioEntrega =
      p.entregaDetalle?.franjaHoraria === 'hora_exacta' && p.entregaDetalle?.horaExacta
        ? `Hora exacta ${p.entregaDetalle.horaExacta}`
        : p.entregaDetalle?.franjaHoraria || undefined;

    const pdfBytes = await generarPdfPedidoTiendaBytes({
      negocio: p.negocio || 'tinkay',
      codigoOrden: p.codigoProforma,
      estadoEtiqueta,
      esTransferencia: esTransfPend,
      creadoEn: p.creadoEn,
      metodoPagoEtiqueta:
        p.ultimoPagoPlux?.autorizacion || (p.metodoPago || '').toLowerCase() === 'plux'
          ? 'Tarjeta de Crédito / Débito (PLUX)'
          : 'Transferencia Bancaria / QR DeUna',
      autorizacionPlux: p.ultimoPagoPlux?.autorizacion || null,
      nombreCliente: p.comprador.nombreCompleto,
      whatsappCliente: p.comprador.whatsapp,
      correoCliente: p.comprador.correo || null,
      modalidadEntregaEtiqueta: modalidadEtiqueta,
      destinatarioNombre: p.entregaDetalle?.destinatarioNombre || null,
      destinatarioTelefono: p.entregaDetalle?.destinatarioTelefono || null,
      direccionEntrega: p.ubicacion.direccion || null,
      referenciaEntrega: p.ubicacion.referencia || null,
      instruccionesEntrega: p.entregaDetalle?.instruccionesEntrega || p.ubicacion.referencia || null,
      envioAnonimo: Boolean(p.entregaDetalle?.envioAnonimo),
      fechaEntrega: p.entregaDetalle?.fechaEntrega || p.evento.fechaEvento || null,
      horarioEntrega: horarioEntrega || null,
      items: p.items.map((it) => ({
        nombre: it.descripcion,
        variante: it.varianteNombre,
        cantidad: it.cantidad,
        subtotal: it.totalLinea,
        personalizacionResumen: it.personalizacionResumen,
        dedicatoriaResumen: it.dedicatoriaResumen,
      })),
      incluyoObsequio: Boolean(p.obsequioBienvenida),
      nombreObsequio: p.obsequioBienvenida || null,
      subtotalProductos: subtotalProductos > 0 ? subtotalProductos : Math.max(0, p.total - p.flete),
      costoEnvio: p.flete,
      recargoHorarioExacto: p.recargoHorarioExacto || 0,
      descuento: p.descuento,
      ivaIncluido: p.iva,
      totalPagado: p.total,
      urlEstadoPedido: `${origin}/pedido/${encodeURIComponent(p.tokenAprobacion)}`,
      urlEditarTarjeta: p.tokenEdicionTarjeta
        ? `${origin}/tarjeta-editar/${encodeURIComponent(p.tokenEdicionTarjeta)}`
        : undefined,
      whatsappTienda: configCheckout?.whatsappTienda || '+593 99 292 2343',
    });

    const nombreArchivo = `Pedido_${p.codigoProforma.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${nombreArchivo}"`,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  }

  const urlPublica = `${origin}/proforma/${p.tokenAprobacion}`;
  const pdfBytes = await generarPdfProformaBytes(p, { urlPublica });
  const nombreArchivo = `Proforma_${p.codigoProforma.replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${nombreArchivo}"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

