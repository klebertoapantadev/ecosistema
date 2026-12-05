export const ESTADOS_PEDIDO_CLIENTE_ACTIVO = new Set([
  'NUEVO_CONFIRMADO',
  'NUEVO_POR_CONFIRMAR',
  'PAGADO',
  'ORDEN_CONFIRMADA',
  'EN_PREPARACION',
  'EN_RUTA',
  'DESPACHADO',
  'ENTREGADO',
  'FACTURADA',
  'RESERVADA_70',
  'APROBADA',
]);

export interface RegistroClienteResumido {
  estado?: string | null;
  tipoOrigen?: string | null;
  montoAbonadoUsd?: number | null;
  tienePagoOComprobante?: boolean | null;
  ultimoPagoPlux?: { autorizacion?: string | null } | null;
  comprobanteTransferencia?: { url?: string | null } | null;
}

/**
 * Determina si una fila de com_proforma corresponde a un pedido real del cliente
 * (compra confirmada, transferencia en verificación u orden directa).
 */
export function esPedidoClienteActivo(registro: RegistroClienteResumido): boolean {
  const est = (registro.estado || '').trim().toUpperCase();
  const orig = (registro.tipoOrigen || '').trim().toUpperCase();
  if (orig === 'ORDEN_DIRECTA') return true;
  if (ESTADOS_PEDIDO_CLIENTE_ACTIVO.has(est)) return true;
  if (orig === 'PEDIDO_TIENDA') {
    if (est !== 'PENDIENTE_PAGO') return true;
    return Boolean(
      registro.tienePagoOComprobante ||
        registro.ultimoPagoPlux?.autorizacion ||
        registro.comprobanteTransferencia?.url ||
        Number(registro.montoAbonadoUsd ?? 0) > 0
    );
  }
  return false;
}

export function contarPedidosYProformasCliente(
  registros: RegistroClienteResumido[]
): { conteoPedidos: number; conteoProformas: number } {
  let conteoPedidos = 0;
  let conteoProformas = 0;
  for (const r of registros) {
    if (esPedidoClienteActivo(r)) conteoPedidos += 1;
    if ((r.tipoOrigen || '').trim().toUpperCase() === 'PROFORMA_EVENTO') {
      conteoProformas += 1;
    }
  }
  return { conteoPedidos, conteoProformas };
}
