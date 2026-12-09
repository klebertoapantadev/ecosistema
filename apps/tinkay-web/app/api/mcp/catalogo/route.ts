import { crearServidorMcpCatalogo } from "@eco/agentes-ia";
import {
  actualizarCamposVentaChatMcpAction,
  aplicarTarifaMinimaAdicionalEnvio,
  construirRespuestaEnvioClienteSinKm,
  consultarHorariosRepartoFechaAction,
  cotizarEnvioDesdeEntradaAction,
  crearPedidoPendienteChatMcpAction,
  obtenerCatalogoProductosAction,
  obtenerConfiguracionLogisticaAction,
} from "@eco/comercio";

const manejarMcp = crearServidorMcpCatalogo({
  negocioPorDefecto: "tinkay",
  urlBaseTienda:
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "https://www.tinkay.net",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  supabaseAnonKey:
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "sb_publishable_vC-t-FcOQ2Q5_XkTCcPKdQ_bveIh5YS",
  consultarProductos: async (negocioId) => {
    return await obtenerCatalogoProductosAction(negocioId);
  },
  cotizarEnvio: async (negocioId, params) => {
    const cfg = await obtenerConfiguracionLogisticaAction(negocioId);
    const resultado = await cotizarEnvioDesdeEntradaAction({
      negocio: negocioId,
      enlaceOTexto: params.enlace_o_direccion,
      lat: params.lat,
      lng: params.lng,
      retiroEnLocal: params.retiro_en_local,
      deliveryIncluidoProducto: params.delivery_incluido_producto,
      recargoLogisticoProducto: params.recargo_logistico_producto_usd,
      clienteRegistrado: true,
    });

    if (!resultado.ok) {
      return {
        ok: false,
        error: resultado.error,
        politica_general: {
          zona_envio_gratis: cfg.zonaGratisNombre,
          tienda_fisica_maps: cfg.origenMapaUrl,
        },
      };
    }

    const c = resultado.cotizacion;
    const costoFinalEnvio = aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
    const dirRef = c.detalleDireccion?.resumenDireccion || resultado.direccionDetectada || null;
    const etiquetaSinKm = c.etiquetaResumen.replace(/\s*\(\s*\d+(?:[.,]\d+)?\s*km\s*\)/gi, "").trim();
    const respuestaSugeridaCliente = construirRespuestaEnvioClienteSinKm({
      direccionReferencial: dirRef,
      costoEnvioUsd: costoFinalEnvio,
      dentroCobertura: c.dentroCobertura,
    });
    return {
      ok: true,
      dentro_cobertura: c.dentroCobertura,
      zona_detectada: c.zonaDetectada?.nombre ?? null,
      mostrar_kilometros_cliente: false,
      costo_envio_usd: costoFinalEnvio,
      etiqueta_resumen: etiquetaSinKm,
      respuesta_sugerida_cliente: respuestaSugeridaCliente,
      ...(c.alternativaEconomicaChat
        ? {
            alternativa_economica_chat: {
              zona_nombre: c.alternativaEconomicaChat.zonaNombre,
              tarifa_usd: c.alternativaEconomicaChat.tarifaUsd,
              hora_corte_mismo_dia: c.alternativaEconomicaChat.horaCorteMismoDia,
              franja_codigo: c.alternativaEconomicaChat.franjaCodigo,
              franja_etiqueta: c.alternativaEconomicaChat.franjaEtiqueta,
              aplica_hoy: c.alternativaEconomicaChat.aplicaHoy,
              disponibilidad_texto: c.alternativaEconomicaChat.disponibilidadTexto,
            },
          }
        : {}),
      direccion_detectada: dirRef,
      detalle_direccion: c.detalleDireccion ?? null,
      url_google_maps_destino: c.urlGoogleMapsDestino,
      tienda_fisica_maps: cfg.origenMapaUrl,
      instruccion_presentacion_cliente:
        "PROHIBIDO mencionar kilómetros ni distancia al cliente (es información estrictamente interna). Responde simplemente usando `respuesta_sugerida_cliente` (parroquia/calles/sector + si el servicio de entrega es gratuito o el costo exacto en USD con tarifa mínima adicional de $1).",
    };
  },
  consultarHorariosEntrega: async (negocioId, params) => {
    const r = await consultarHorariosRepartoFechaAction(negocioId, params.fecha);
    return {
      ok: true,
      fecha: r.fecha,
      es_fecha_especial: r.esFechaEspecial,
      nombre_fecha_especial: r.nombreFechaEspecial,
      cerrado_total: r.cerradoTotal,
      franjas_disponibles: r.franjas.map((f) => ({
        codigo: f.codigo,
        etiqueta: f.etiqueta,
        hora_inicio: f.horaInicio,
        hora_fin: f.horaFin,
      })),
      permitir_hora_exacta: r.permitirHoraExacta,
      recargo_hora_exacta_usd: r.recargoHoraExactaUsd,
      hora_corte_mismo_dia: r.horaCorteMismoDia,
      nota_cliente: r.notaCliente,
    };
  },
  actualizarCamposVentaChat: async (negocioId, params) => {
    return await actualizarCamposVentaChatMcpAction({
      negocio: negocioId,
      chatId: typeof params.chat_id === "string" ? params.chat_id : null,
      datosParciales: {
        clasificacionPedido:
          typeof params.clasificacion_pedido === "string" ? params.clasificacion_pedido : undefined,
        producto: typeof params.producto === "string" ? params.producto : undefined,
        preferenciasDetalle:
          typeof params.preferencias_detalle === "string" ? params.preferencias_detalle : undefined,
        precioProducto:
          typeof params.precio_producto === "number" ? params.precio_producto : undefined,
        extras: typeof params.extras === "string" ? params.extras : undefined,
        precioExtras: typeof params.precio_extras === "number" ? params.precio_extras : undefined,
        costoEnvio: typeof params.costo_envio === "number" ? params.costo_envio : undefined,
        fechaEntrega: typeof params.fecha_entrega === "string" ? params.fecha_entrega : undefined,
        franjaHora: typeof params.franja_hora === "string" ? params.franja_hora : undefined,
        sector: typeof params.sector === "string" ? params.sector : undefined,
        direccionReferencia:
          typeof params.direccion_referencia === "string" ? params.direccion_referencia : undefined,
        ubicacionUrl: typeof params.ubicacion_url === "string" ? params.ubicacion_url : undefined,
        nombreCliente: typeof params.nombre_cliente === "string" ? params.nombre_cliente : undefined,
        quienRecibe: typeof params.quien_recibe === "string" ? params.quien_recibe : undefined,
        dedicatoriaTarjeta:
          typeof params.dedicatoria_tarjeta === "string" ? params.dedicatoria_tarjeta : undefined,
      },
    });
  },
  crearPedidoPendienteYLinks: async (negocioId, params) => {
    const res = await crearPedidoPendienteChatMcpAction({
      negocio: negocioId,
      chatId: typeof params.chat_id === "string" ? params.chat_id : null,
      concepto: String(params.concepto || ""),
      montoTotalUsd: Number(params.monto_total_usd || 0),
      costoEnvioUsd:
        typeof params.costo_envio_usd === "number" ? params.costo_envio_usd : undefined,
      metodoPago:
        params.metodo_pago === "transferencia" || params.metodo_pago === "tarjeta"
          ? params.metodo_pago
          : undefined,
      clienteNombre: typeof params.cliente_nombre === "string" ? params.cliente_nombre : undefined,
      clienteTelefono:
        typeof params.cliente_telefono === "string" ? params.cliente_telefono : undefined,
      clienteCorreo: typeof params.cliente_correo === "string" ? params.cliente_correo : undefined,
      quienRecibe: typeof params.quien_recibe === "string" ? params.quien_recibe : undefined,
      fechaEntrega: typeof params.fecha_entrega === "string" ? params.fecha_entrega : undefined,
      franjaHora: typeof params.franja_hora === "string" ? params.franja_hora : undefined,
      direccionEntrega:
        typeof params.direccion_entrega === "string" ? params.direccion_entrega : undefined,
      dedicatoriaTarjeta:
        typeof params.dedicatoria_tarjeta === "string" ? params.dedicatoria_tarjeta : undefined,
      ocasion: typeof params.ocasion === "string" ? params.ocasion : undefined,
      originUrl:
        process.env.NEXT_PUBLIC_SITE_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "https://www.tinkay.net",
    });
    if (!res.ok) return res;
    return {
      ok: true,
      codigo_pedido: res.codigoPedido,
      monto_total_usd: res.montoTotalUsd,
      url_pedido_y_pago: res.urlPedidoYPago,
      url_editar_tarjeta: res.urlEditarTarjeta,
      ...(res.datosTransferencia ? { datos_transferencia: res.datosTransferencia } : {}),
    };
  },
});

export const runtime = "nodejs";

export async function POST(peticion: Request) {
  return manejarMcp(peticion);
}

export async function GET() {
  return new Response(
    JSON.stringify({
      nombre: "mcp-catalogo-tinkay",
      version: "1.0.0",
      protocolo: "Model Context Protocol (JSON-RPC 2.0 / streamable_http)",
      descripcion: "Servidor MCP de consulta de catálogo para Tinkay Floristería",
      autenticacion: "Authorization: Bearer eco_live_...",
      endpoints: {
        mcp: "POST /api/mcp/catalogo",
      },
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }
  );
}
