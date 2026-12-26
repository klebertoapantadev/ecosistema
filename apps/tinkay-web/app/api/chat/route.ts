import { NextRequest, NextResponse } from "next/server";
import { ErrorSinConfiguracionAria, invocarAgentePorNegocio } from "@eco/agentes-ia";
import {
  aplicarTarifaMinimaAdicionalEnvio,
  clasificarTipoVentaOmnicanal,
  construirBloqueAtribucionParaAria,
  construirReglasHorariosYBotonesParaAria,
  describirPreciosTemporadaParaAria,
  obtenerPreciosTemporadaTiendaAction,
  construirRespuestaEnvioClienteSinKm,
  construirRespuestaServicioDomicilioChat,
  construirUrlGuiaLinkUnicoPago,
  cotizarEnvioDesdeEntradaAction,
  detectarPreguntaServicioDomicilio,
  detectarPreguntaSiEsBotOIA,
  detectarSolicitudHorarioEspecifico,
  esLinkUnicoPagoTarjetaActivo,
  RESPUESTA_CONSULTA_BOT_O_IA,
  evaluarAlertaDistanciaEntregaKm,
  extraerCoordenadasDeTextoOUrl,
  extraerPrimeraUrlDeTexto,
  listarEntregaInmediataAction,
  obtenerConfiguracionLogisticaAction,
  obtenerConfiguracionTiendaCheckoutAction,
  registrarInteraccionChatWebAction,
  sincronizarHiloPublicoChatWebAction,
  UMBRAL_ALERTA_DISTANCIA_HUMANA_KM,
  type AtribucionPublicitariaVisitante,
} from "@eco/comercio";

// Chat publico de la tienda (Carolina). Pasa por packages/agentes-ia como exige el
// ADR-0002: la API key del agente vive cifrada en Supabase Vault (cfg_aria +
// Edge Function invocar-aria) con respaldo a variables de entorno del servidor.
//
// El prompt de Carolina NO esta aqui: se edita en el panel de ARIA, en la identidad
// del agente cuyo id se administra en /panel/aria (o ARIA_AGENT_ID).

export const maxDuration = 60;

const NEGOCIO = "tinkay";

// Por debajo de maxDuration, para que la ruta alcance a responder el error y
// el chat use su texto de respaldo en vez de recibir un 504 sin cuerpo.
const ESPERA_ARIA_MS = 50000;

// La ruta es publica (sin sesion): se acota el tamano permitiendo enlaces largos de Google Maps.
const LARGO_MAXIMO_PROMPT = 1800;
// Presupuesto seguro compatible con el limite historico (1000) de cfg_fn_invocar_aria
// aun antes de aplicar la migracion 20261203000002 que lo amplia a 4000 caracteres.
const LIMITE_SEGURO_PROMPT_ARIA = 960;
const FORMATO_CONVERSACION = /^[A-Za-z0-9_-]{8,64}$/;

const PATRON_ENTREGA_INMEDIATA =
  /(inmediat|entrega\s+hoy|para\s+hoy|hoy\s+mismo|urgent|rapido|rápido|ahora|express|1\s*[-a]\s*2\s*h)/i;

function construirPromptAcotadoParaAria(params: {
  textoCliente: string;
  bloqueEnvio?: string;
  bloqueHorarios?: string;
  bloqueEntregaInmediata?: string;
  guiaEnlaces?: string;
  bloqueAtribucion?: string;
  limite?: number;
}): string {
  const limite = params.limite ?? LIMITE_SEGURO_PROMPT_ARIA;
  const textoBase = params.textoCliente.trim();
  const bloqueEnvio = (params.bloqueEnvio || "").trim();

  // Prioridad 1: Mensaje del cliente + cotización oficial GPS (si aplica)
  let resultado = textoBase;
  if (bloqueEnvio) {
    const espacioTexto = Math.max(180, limite - bloqueEnvio.length - 2);
    const clienteRecortado =
      textoBase.length > espacioTexto ? `${textoBase.slice(0, espacioTexto - 1)}…` : textoBase;
    resultado = `${clienteRecortado}\n\n${bloqueEnvio}`;
  } else if (resultado.length > limite) {
    resultado = `${resultado.slice(0, limite - 1)}…`;
  }

  // Prioridad 2..5: Adjuntar bloques de contexto solo mientras quepan dentro del límite
  const bloquesOpcionales = [
    params.bloqueHorarios,
    params.bloqueEntregaInmediata,
    params.guiaEnlaces,
    params.bloqueAtribucion,
  ];
  for (const bloqueRaw of bloquesOpcionales) {
    const bloque = (bloqueRaw || "").trim();
    if (!bloque) continue;
    const separador = resultado.includes("\n\n") ? "\n" : "\n\n";
    if (resultado.length + separador.length + bloque.length <= limite) {
      resultado = `${resultado}${separador}${bloque}`;
    }
  }

  return resultado.length > limite ? resultado.slice(0, limite) : resultado;
}

const PATRON_DOMINIO_MAPA =
  /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.[a-z.]+\/maps|maps\.google|maps\.apple\.com|waze\.com|openstreetmap\.org)/i;

export async function GET(req: NextRequest) {
  const convId = req.nextUrl.searchParams.get("conversation_id") ?? "";
  if (!FORMATO_CONVERSACION.test(convId)) {
    return NextResponse.json({
      ok: true,
      existe: false,
      estadoAtencion: "BOT_ACTIVO",
      mensajesHumanos: [],
    });
  }

  try {
    const estado = await sincronizarHiloPublicoChatWebAction(NEGOCIO, convId);
    return NextResponse.json(estado);
  } catch {
    return NextResponse.json({
      ok: true,
      existe: false,
      estadoAtencion: "BOT_ACTIVO",
      mensajesHumanos: [],
    });
  }
}

export async function POST(req: NextRequest) {
  let prompt: unknown;
  let conversationId: unknown;
  let visitante: unknown;
  let atribucion: unknown;
  let respuestaRespaldo: unknown;
  let alertaErrorPago: unknown;
  try {
    ({
      prompt,
      conversation_id: conversationId,
      visitante,
      atribucion,
      respuesta_respaldo: respuestaRespaldo,
      alerta_error_pago: alertaErrorPago,
    } = await req.json());
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }

  const conversacion =
    typeof conversationId === "string" && FORMATO_CONVERSACION.test(conversationId)
      ? conversationId
      : undefined;

  if (alertaErrorPago && typeof alertaErrorPago === "object" && conversacion) {
    const a = alertaErrorPago as Record<string, unknown>;
    const vis =
      visitante && typeof visitante === "object"
        ? (visitante as Record<string, unknown>)
        : {};
    const codigoOrden = String(a.codigoOrden || "").trim().slice(0, 60);
    const totalUsd = Number(a.totalUsd || 0);
    const itemsResumen = String(a.itemsResumen || "").trim().slice(0, 260);
    const detalleTecnico = String(a.detalleTecnico || "Error al conectar con PLUX")
      .trim()
      .slice(0, 300);
    const whatsappCliente = String(a.whatsapp || vis.telefono || "").trim().slice(0, 40);
    const nombreCliente = String(a.nombre || vis.nombre || "").trim().slice(0, 120);
    const correoCliente = String(a.correo || vis.correo || "").trim().slice(0, 120);

    const textoAlertaStaff = [
      `⚠️ Intento de pago con tarjeta (PLUX) con error en la tienda web.`,
      codigoOrden ? `Pedido: ${codigoOrden}` : null,
      totalUsd > 0 ? `Monto: $${totalUsd.toFixed(2)} USD` : null,
      whatsappCliente ? `WhatsApp cliente: ${whatsappCliente}` : null,
      itemsResumen ? `Productos: ${itemsResumen}` : null,
      `Detalle técnico: ${detalleTecnico}`,
    ]
      .filter(Boolean)
      .join(" · ");

    const textoRespuestaMia =
      `Hola 👋 Noté que hubo un inconveniente al intentar completar tu pago con tarjeta` +
      `${codigoOrden ? ` (${codigoOrden})` : ""}${totalUsd > 0 ? ` por $${totalUsd.toFixed(2)} USD` : ""}. ` +
      `Para que no pierdas tu pedido, puedes pagar de inmediato por Transferencia Bancaria / QR DeUna en la caja de pago, ` +
      `o escribirnos directo por WhatsApp y te ayudamos en este momento.`;

    try {
      await registrarInteraccionChatWebAction({
        negocio: NEGOCIO,
        claveHilo: conversacion,
        fase: "ENTRADA_CLIENTE",
        contenido: textoAlertaStaff,
        metadatos: {
          tipo_evento: "alerta_error_pago_plux",
          codigo_orden: codigoOrden || undefined,
          monto_usd: totalUsd > 0 ? totalUsd : undefined,
          detalle_tecnico: detalleTecnico,
          ...(nombreCliente ? { nombre_cliente: nombreCliente } : {}),
          ...(whatsappCliente ? { telefono: whatsappCliente } : {}),
          ...(correoCliente ? { correo: correoCliente } : {}),
        },
      });
      await registrarInteraccionChatWebAction({
        negocio: NEGOCIO,
        claveHilo: conversacion,
        fase: "RESPUESTA_ARIA",
        contenido: textoRespuestaMia,
        metadatos: {
          nombre_agente: "Carolina (Asistente Web)",
          tipo_evento: "alerta_error_pago_plux",
        },
      });
    } catch {
      // No interrumpir flujo público si falla registro auxiliar
    }
    return NextResponse.json({ ok: true });
  }

  if (typeof respuestaRespaldo === "string" && respuestaRespaldo.trim() && conversacion) {
    try {
      await registrarInteraccionChatWebAction({
        negocio: NEGOCIO,
        claveHilo: conversacion,
        fase: "RESPUESTA_ARIA",
        contenido: respuestaRespaldo.trim().slice(0, LARGO_MAXIMO_PROMPT),
        metadatos: {
          nombre_agente: "Carolina (Catálogo Web)",
        },
      });
    } catch {
      // No interrumpir el flujo público
    }
    return NextResponse.json({ ok: true });
  }

  if (typeof prompt !== "string" || !prompt.trim()) {
    return NextResponse.json({ error: "prompt vacío" }, { status: 400 });
  }
  if (prompt.length > LARGO_MAXIMO_PROMPT) {
    return NextResponse.json({ error: "Mensaje demasiado largo" }, { status: 413 });
  }

  const textoLimpio = prompt.trim();
  const urlEnMensaje = extraerPrimeraUrlDeTexto(textoLimpio);
  const coordDirecta = extraerCoordenadasDeTextoOUrl(textoLimpio);
  const tieneUbicacionMapa =
    Boolean(coordDirecta) || Boolean(urlEnMensaje && PATRON_DOMINIO_MAPA.test(urlEnMensaje));

  let cotizacionEnvio:
    | {
        etiquetaResumen: string;
        costoTotalEnvio: number;
        dentroCobertura: boolean;
        zonaDetectadaNombre?: string;
        distanciaVialKm?: number;
        direccionReferencial?: string;
        callePrincipal?: string;
        sectorBarrio?: string;
        parroquia?: string;
        enlaceMapa: string;
        lat: number;
        lng: number;
      }
    | undefined;

  const origenTienda = (
    req.nextUrl?.origin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://www.tinkay.net"
  ).replace(/\/+$/, "");

  const consultaEntregaInmediata = PATRON_ENTREGA_INMEDIATA.test(textoLimpio);
  let bloqueEntregaInmediata = "";
  if (consultaEntregaInmediata) {
    try {
      const resInm = await listarEntregaInmediataAction(NEGOCIO, false);
      if (resInm.ok && resInm.items.length > 0) {
        const resumenInm = resInm.items
          .slice(0, 3)
          .map((i) => `"${i.nombre}" $${Number(i.precio).toFixed(2)}`)
          .join("; ");
        bloqueEntregaInmediata = `[ENTREGA INMEDIATA 1-2H: ${resumenInm}. Sin URL por producto.]`;
      }
    } catch {
      // Continuar sin bloquear chat
    }
  }

  const guiaEnlacesTienda = `[ENLACES TINKAY: NO incluyas URL por producto. Comparte el link filtrado ${origenTienda}/?buscar={palabras_con_mas} (ej. girasoles+aniversario, rosas+rojas, condolencias) SOLO 1 VEZ tras mostrar opciones.]`;

  const atribucionVisitante =
    atribucion && typeof atribucion === "object"
      ? (atribucion as Partial<AtribucionPublicitariaVisitante>)
      : null;
  const bloqueAtribucion = construirBloqueAtribucionParaAria(atribucionVisitante);

  let bloqueEnvioAria = "";

  if (tieneUbicacionMapa) {
    try {
      const [cfg, resCot] = await Promise.all([
        obtenerConfiguracionLogisticaAction(NEGOCIO),
        cotizarEnvioDesdeEntradaAction({
          negocio: NEGOCIO,
          enlaceOTexto: urlEnMensaje ?? textoLimpio,
        }),
      ]);
      if (resCot.ok) {
        const c = resCot.cotizacion;
        const detGeo = c.detalleDireccion;
        const direccionRef = detGeo?.resumenDireccion || resCot.direccionDetectada;
        const costoFinalWeb = aplicarTarifaMinimaAdicionalEnvio(c.costoTotalEnvio);
        const etiquetaSinKm = c.etiquetaResumen
          .replace(/\s*\(\s*\d+(?:[.,]\d+)?\s*km\s*\)/gi, "")
          .trim();
        const fraseEnvioWeb = construirRespuestaEnvioClienteSinKm({
          direccionReferencial: direccionRef,
          costoEnvioUsd: costoFinalWeb,
          dentroCobertura: c.dentroCobertura,
        });
        const enlaceFinal =
          urlEnMensaje && /^https?:\/\//i.test(urlEnMensaje)
            ? urlEnMensaje
            : c.urlGoogleMapsDestino;
        cotizacionEnvio = {
          etiquetaResumen: etiquetaSinKm,
          costoTotalEnvio: costoFinalWeb,
          dentroCobertura: c.dentroCobertura,
          zonaDetectadaNombre: c.zonaDetectada?.nombre,
          distanciaVialKm: c.distanciaVialKm,
          ...(direccionRef ? { direccionReferencial: direccionRef } : {}),
          ...(detGeo?.callePrincipal ? { callePrincipal: detGeo.callePrincipal } : {}),
          ...(detGeo?.sectorBarrio ? { sectorBarrio: detGeo.sectorBarrio } : {}),
          ...(detGeo?.parroquia ? { parroquia: detGeo.parroquia } : {}),
          enlaceMapa: enlaceFinal,
          lat: c.destino.lat,
          lng: c.destino.lng,
        };

        bloqueEnvioAria =
          `[ENVÍO GPS TINKAY (PROHIBIDO mencionar km al cliente, es dato interno): Responde exactamente: "${fraseEnvioWeb}"]`;
      }
    } catch {
      // Si falla la resolución externa de mapas no bloqueamos la conversación con ARIA
    }
  }

  const cfgCheckoutWeb = await obtenerConfiguracionTiendaCheckoutAction(NEGOCIO).catch(() => null);
  const bloqueLinkUnicoWeb = esLinkUnicoPagoTarjetaActivo(cfgCheckoutWeb)
    ? `\n[PAGO CON TARJETA — LINK ÚNICO PAGOPLUX ACTIVO: Si el cliente elige o pregunta cómo pagar con tarjeta de crédito/débito, presenta el siguiente enlace único de producción (monto editable): ${cfgCheckoutWeb!.linkUnicoPagoTarjeta!.url.trim()} junto con la guía visual ![Guía pago con tarjeta](${construirUrlGuiaLinkUnicoPago("https://www.tinkay.net")}). Indícale claramente el valor a pagar, que debe ingresar ese monto en el campo "Valor con impuestos" (dejando "Valor sin impuestos" en $0.00), pulsar Aceptar y adjuntar/enviar su comprobante de pago para validar y proceder con su orden.]`
    : "";

  // Precios de temporada (San Valentín, flores amarillas…) para cotizar según la fecha de entrega
  let bloqueTemporadaWeb = "";
  try {
    const reglasTemporada = await obtenerPreciosTemporadaTiendaAction(NEGOCIO, { cacheSegundos: 60 });
    const hoyEc = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const bloque = describirPreciosTemporadaParaAria(reglasTemporada, hoyEc);
    bloqueTemporadaWeb = bloque ? `\n${bloque}` : "";
  } catch {
    bloqueTemporadaWeb = "";
  }

  const promptParaAria = construirPromptAcotadoParaAria({
    textoCliente: textoLimpio,
    bloqueEnvio: bloqueEnvioAria,
    bloqueHorarios: `${construirReglasHorariosYBotonesParaAria(new Date(), "web")}${bloqueLinkUnicoWeb}${bloqueTemporadaWeb}`,
    bloqueEntregaInmediata,
    guiaEnlaces: guiaEnlacesTienda,
    bloqueAtribucion,
  });

  const claveHiloOmnicanal = conversacion ?? `web-anon-${Date.now()}`;
  let silenciarAriaPorHumano = false;
  let asesoraNombreActiva: string | null = null;
  let conversacionOmnicanalId: string | null = null;

  const datosVisitante =
    visitante && typeof visitante === "object" ? (visitante as Record<string, unknown>) : {};
  const nombreVisitante =
    typeof datosVisitante.nombre === "string" ? datosVisitante.nombre.trim().slice(0, 90) : "";
  const correoVisitante =
    typeof datosVisitante.correo === "string" ? datosVisitante.correo.trim().slice(0, 120) : "";
  const telefonoVisitante =
    typeof datosVisitante.telefono === "string" ? datosVisitante.telefono.trim().slice(0, 32) : "";

  try {
    const trazaEntrada = await registrarInteraccionChatWebAction({
      negocio: NEGOCIO,
      claveHilo: claveHiloOmnicanal,
      fase: "ENTRADA_CLIENTE",
      contenido: textoLimpio,
      metadatos: {
        origen_url: origenTienda,
        ...(nombreVisitante ? { nombre_cliente: nombreVisitante } : {}),
        ...(correoVisitante ? { correo: correoVisitante } : {}),
        ...(telefonoVisitante ? { telefono: telefonoVisitante } : {}),
        ...(cotizacionEnvio ? { cotizacion_envio: cotizacionEnvio } : {}),
        ...(atribucionVisitante ? { atribucion_publicitaria: atribucionVisitante } : {}),
      },
    });
    silenciarAriaPorHumano = trazaEntrada.silenciarAria;
    asesoraNombreActiva = trazaEntrada.asesoraNombre ?? null;
    conversacionOmnicanalId = trazaEntrada.conversacionId ?? null;

    // Sincronizar últimos datos de ubicación en Campos de Venta y generar alerta >10 km si aplica
    if (cotizacionEnvio && conversacionOmnicanalId) {
      const supera10KmWeb = evaluarAlertaDistanciaEntregaKm({
        distanciaVialKm: cotizacionEnvio.distanciaVialKm,
        dentroCobertura: cotizacionEnvio.dentroCobertura,
      });
      const dirRefWeb = cotizacionEnvio.direccionReferencial || cotizacionEnvio.etiquetaResumen;
      const distTxt =
        cotizacionEnvio.distanciaVialKm != null
          ? `${cotizacionEnvio.distanciaVialKm.toFixed(1)} km`
          : ">10 km";
      const motivoWeb = supera10KmWeb
        ? `Entrega a ${distTxt} (> ${UMBRAL_ALERTA_DISTANCIA_HUMANA_KM} km) — ${dirRefWeb}`
        : null;
      try {
        const { crearClienteAdmin } = await import("@eco/supabase/servidor");
        const adminWeb: any = crearClienteAdmin();
        if (adminWeb) {
          const { data: cnvRow } = await adminWeb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_detalle_conversacion")
            .eq("cnv_id", conversacionOmnicanalId)
            .maybeSingle();
          const detAct =
            cnvRow?.cnv_detalle_conversacion && typeof cnvRow.cnv_detalle_conversacion === "object"
              ? { ...(cnvRow.cnv_detalle_conversacion as Record<string, unknown>) }
              : {};
          const dvAct =
            detAct.datos_venta && typeof detAct.datos_venta === "object"
              ? { ...(detAct.datos_venta as Record<string, unknown>) }
              : {};
          detAct.datos_venta = {
            ...dvAct,
            ubicacionUrl: cotizacionEnvio.enlaceMapa,
            costoEnvio: cotizacionEnvio.costoTotalEnvio,
            sector: cotizacionEnvio.zonaDetectadaNombre || cotizacionEnvio.parroquia || cotizacionEnvio.etiquetaResumen,
            direccionReferencia: dirRefWeb,
            distanciaVialKm: cotizacionEnvio.distanciaVialKm ?? null,
            alertaRevisionHumanaKm: supera10KmWeb,
            alertaRevisionHumanaMotivo: motivoWeb,
            alertaRevisionHumanaRevisada: false,
          };
          await adminWeb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .update({ cnv_detalle_conversacion: detAct, cnv_actualizado_en: new Date().toISOString() })
            .eq("cnv_id", conversacionOmnicanalId);
          if (supera10KmWeb) {
            await adminWeb
              .schema("comun_agentes")
              .from("agc_mensaje")
              .insert({
                msg_negocio: NEGOCIO,
                msg_conversacion_id: conversacionOmnicanalId,
                msg_origen: "NOTA_INTERNA",
                msg_autor_nombre: "Alerta Logística (>10 km)",
                msg_contenido: `⚠️ Alerta logística (>10 km): dirección del cliente web a ${distTxt} (${dirRefWeb}). Requiere revisión de un asesor humano.`,
                msg_tipo_contenido: "TEXTO",
                msg_estado_entrega: "ENTREGADO",
                msg_detalle_mensaje: {
                  tipo_nota: "ALERTA_ENTREGA_LEJANA_10KM",
                  distancia_vial_km: cotizacionEnvio.distanciaVialKm ?? null,
                  direccion: dirRefWeb,
                  enlace_mapa: cotizacionEnvio.enlaceMapa,
                },
              })
              .catch(() => {});
          }
        }
      } catch {
        // No bloquear el chat web si falla la actualización auxiliar
      }
    }

    // Si el cliente web solicita una hora específica/fija, alertar en Chat de Ventas para revisión humana
    if (conversacionOmnicanalId && detectarSolicitudHorarioEspecifico(textoLimpio)) {
      try {
        const { crearClienteAdmin } = await import("@eco/supabase/servidor");
        const adminHoraWeb: any = crearClienteAdmin();
        if (adminHoraWeb) {
          const motivoHoraWeb = `El cliente solicitó horario específico ("${textoLimpio.slice(0, 80)}") — requiere confirmación humana.`;
          const { data: cnvHora } = await adminHoraWeb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_detalle_conversacion")
            .eq("cnv_id", conversacionOmnicanalId)
            .maybeSingle();
          const detHora =
            cnvHora?.cnv_detalle_conversacion && typeof cnvHora.cnv_detalle_conversacion === "object"
              ? { ...(cnvHora.cnv_detalle_conversacion as Record<string, unknown>) }
              : {};
          const dvHora =
            detHora.datos_venta && typeof detHora.datos_venta === "object"
              ? { ...(detHora.datos_venta as Record<string, unknown>) }
              : {};
          detHora.datos_venta = {
            ...dvHora,
            alertaAtencionHumana: true,
            alertaAtencionHumanaTipo: "HORARIO_ESPECIFICO",
            alertaAtencionHumanaMotivo: motivoHoraWeb,
            alertaAtencionHumanaRevisada: false,
          };
          await adminHoraWeb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .update({ cnv_detalle_conversacion: detHora, cnv_actualizado_en: new Date().toISOString() })
            .eq("cnv_id", conversacionOmnicanalId);
          await adminHoraWeb
            .schema("comun_agentes")
            .from("agc_mensaje")
            .insert({
              msg_negocio: NEGOCIO,
              msg_conversacion_id: conversacionOmnicanalId,
              msg_origen: "NOTA_INTERNA",
              msg_autor_nombre: "Alerta Horario Específico",
              msg_contenido: `⏰ ${motivoHoraWeb}`,
              msg_tipo_contenido: "TEXTO",
              msg_estado_entrega: "ENTREGADO",
              msg_detalle_mensaje: { tipo_nota: "ALERTA_HORARIO_ESPECIFICO" },
            })
            .catch(() => {});
        }
      } catch {
        // Ignorar
      }
    }
  } catch {
    // No interrumpir la venta en vivo si la bitácora omnicanal tarda
  }

  if (silenciarAriaPorHumano) {
    return NextResponse.json({
      response: null,
      modoHumano: true,
      asesoraNombre: asesoraNombreActiva ?? "Asesora Tinkay",
      conversacionOmnicanalId,
      cotizacionEnvio,
    });
  }

  // Si el cliente pregunta si somos un chatbot/IA, responder con el mensaje oficial de equipo
  // de ventas + propuesta telefónica, activar alerta visual de Atención Humana y escalar a humano.
  if (detectarPreguntaSiEsBotOIA(textoLimpio)) {
    const motivoBotIaWeb = `Cliente en Chat Web preguntó si somos un chatbot/IA ("${textoLimpio.slice(
      0,
      90
    )}") — se respondió que somos un equipo de ventas con herramientas de automatización y se ofreció contacto telefónico.`;
    try {
      await registrarInteraccionChatWebAction({
        negocio: NEGOCIO,
        claveHilo: claveHiloOmnicanal,
        fase: "RESPUESTA_ARIA",
        contenido: RESPUESTA_CONSULTA_BOT_O_IA,
        metadatos: {
          origen_respuesta: "RESPUESTA_RAPIDA_SISTEMA",
          escalado_humano: true,
          tipo_alerta: "CONSULTA_BOT_O_IA",
        },
      });
      if (conversacionOmnicanalId) {
        const { crearClienteAdmin } = await import("@eco/supabase/servidor");
        const adminBotWeb: any = crearClienteAdmin();
        if (adminBotWeb) {
          const { data: cnvRow } = await adminBotWeb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_detalle_conversacion, cnv_no_leidos_asesora")
            .eq("cnv_id", conversacionOmnicanalId)
            .maybeSingle();
          const detAct =
            cnvRow?.cnv_detalle_conversacion &&
            typeof cnvRow.cnv_detalle_conversacion === "object"
              ? { ...(cnvRow.cnv_detalle_conversacion as Record<string, unknown>) }
              : {};
          const dvAct =
            detAct.datos_venta && typeof detAct.datos_venta === "object"
              ? { ...(detAct.datos_venta as Record<string, unknown>) }
              : {};
          detAct.datos_venta = {
            ...dvAct,
            alertaAtencionHumana: true,
            alertaAtencionHumanaTipo: "CONSULTA_BOT_O_IA",
            alertaAtencionHumanaMotivo: motivoBotIaWeb,
            alertaAtencionHumanaRevisada: false,
          };
          await adminBotWeb
            .schema("comun_agentes")
            .from("agc_conversacion")
            .update({
              cnv_estado_atencion: "ESCALADO_HUMANO",
              cnv_motivo_escalamiento: motivoBotIaWeb,
              cnv_detalle_conversacion: detAct,
              cnv_no_leidos_asesora: Math.max(Number(cnvRow?.cnv_no_leidos_asesora || 0), 1),
              cnv_actualizado_en: new Date().toISOString(),
            })
            .eq("cnv_id", conversacionOmnicanalId);
          await adminBotWeb
            .schema("comun_agentes")
            .from("agc_mensaje")
            .insert({
              msg_negocio: NEGOCIO,
              msg_conversacion_id: conversacionOmnicanalId,
              msg_origen: "NOTA_INTERNA",
              msg_autor_nombre: "Alerta Atención Humana",
              msg_contenido: `📞 ${motivoBotIaWeb}`,
              msg_tipo_contenido: "TEXTO",
              msg_estado_entrega: "ENTREGADO",
              msg_detalle_mensaje: { tipo_nota: "ALERTA_CONSULTA_BOT_O_IA", canal: "web" },
            })
            .catch(() => {});
        }
      }
    } catch {
      // Responder al cliente aunque falle la actualización auxiliar
    }
    return NextResponse.json({
      response: RESPUESTA_CONSULTA_BOT_O_IA,
      conversacionOmnicanalId,
      cotizacionEnvio,
    });
  }

  // Si el cliente consulta por servicio a domicilio o costos generales de envío en Web Chat,
  // responder con la plantilla reutilizable (envío gratuito Centro-Norte + solicitud de ubicación)
  // adjuntando la foto del auto de reparto acorde al tipo de arreglo.
  if (detectarPreguntaServicioDomicilio(textoLimpio) && !tieneUbicacionMapa) {
    const tipoVentaWeb = clasificarTipoVentaOmnicanal({ textoAdicional: textoLimpio });
    const domWeb = construirRespuestaServicioDomicilioChat({
      tipoVenta: tipoVentaWeb,
      dominioWeb: origenTienda,
    });
    const respuestaConFoto = `${domWeb.texto}\n\n![Servicio a domicilio Tinkay](${domWeb.imagenUrl})`;
    try {
      await registrarInteraccionChatWebAction({
        negocio: NEGOCIO,
        claveHilo: claveHiloOmnicanal,
        fase: "RESPUESTA_ARIA",
        contenido: respuestaConFoto,
        metadatos: {
          nombre_agente: "Carolina — Asesora Floral",
          origen_respuesta: "RESPUESTA_RAPIDA_SISTEMA",
          imagen_url: domWeb.imagenUrl,
        },
      });
    } catch {
      // No interrumpir respuesta pública
    }
    return NextResponse.json({
      response: respuestaConFoto,
      conversacionOmnicanalId,
      cotizacionEnvio,
    });
  }

  try {
    const inicioAriaMs = Date.now();
    const data = await invocarAgentePorNegocio(NEGOCIO, promptParaAria, {
      conversationId: conversacion,
      tiempoMaximoMs: ESPERA_ARIA_MS,
    });

    if (data.response) {
      // Ritmo humano de escritura en Chat Web (5 a 10 s según longitud, descontando tiempo real de ARIA)
      const longitud = data.response.trim().length;
      const objetivoMs = Math.min(10000, Math.max(5000, Math.round(5000 + (longitud / 65) * 1000)));
      const transcurridoMs = Date.now() - inicioAriaMs;
      const restanteMs = objetivoMs - transcurridoMs;
      if (restanteMs >= 400) {
        await new Promise((r) => setTimeout(r, restanteMs));
      }

      try {
        await registrarInteraccionChatWebAction({
          negocio: NEGOCIO,
          claveHilo: claveHiloOmnicanal,
          fase: "RESPUESTA_ARIA",
          contenido: data.response,
          metadatos: {
            nombre_agente: "Carolina — Asesora Floral",
            ...(cotizacionEnvio ? { cotizacion_envio: cotizacionEnvio } : {}),
          },
        });
      } catch {
        // Ignorar fallo de bitácora secundaria
      }
    }

    return NextResponse.json({
      response: data.response,
      conversacionOmnicanalId,
      cotizacionEnvio,
    });
  } catch (e) {
    if (e instanceof ErrorSinConfiguracionAria) {
      return NextResponse.json({ error: e.message, cotizacionEnvio }, { status: 503 });
    }
    return NextResponse.json(
      { error: String((e as Error).message ?? e), cotizacionEnvio },
      { status: 502 }
    );
  }
}
