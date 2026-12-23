import { describe, expect, it } from "vitest";
import { calcularParticipacionChatOmnicanal } from "./comisiones";
import {
  coincideBusquedaOmnicanal,
  agruparConversacionesPorClienteOmnicanal,
  analizarContextoCatalogoEnChat,
  anexarParametroRefUrl,
  aplicarTarifaMinimaAdicionalEnvio,
  autoCompletarDatosVentaDesdeMensajes,
  calcularFechaRecordatorioRapido,
  calcularMetricasOmnicanal,
  calcularProgresoDatosVenta,
  calcularTotalDatosVenta,
  clasificarTipoVentaOmnicanal,
  clienteSolicitaCambiarOCancelarArreglo,
  clienteSolicitaMasOpcionesCatalogo,
  construirBloquePrioridadEntregaInmediataParaAria,
  construirBloqueReglasTipoVentaParaAria,
  construirFraseCatalogoWebVariada,
  construirNotaVisitaWebDesdeWhatsapp,
  construirHrefRetornoChatCliente,
  construirLineasLogDatosPedido,
  construirMemoriaVisualChat,
  construirMensajeProductoCatalogoOmnicanal,
  construirReglasHorariosYBotonesParaAria,
  construirRespuestaEnvioClienteSinKm,
  construirRespuestaIncluirTarjetaChat,
  construirRespuestaIntroduccionEventosChat,
  construirRespuestaServicioDomicilioChat,
  construirResumenEstadoChatParaReanudacion,
  construirSaludoInicialSinIntencionEcuador,
  construirSaludoPresentacionCarolinaEcuador,
  construirUrlCatalogoFiltradaPorConsulta,
  yaMostroIntroduccionEventosEnChat,
  describirCalificacionCliente,
  detectarIntencionExplicitaChat,
  detectarPagoYaSolicitadoEnChat,
  filtrarRespuestasRapidasOmnicanal,
  detectarPreguntaComoPagar,
  detectarPreguntaIncluirTarjeta,
  detectarPreguntaRepetidaCliente,
  detectarPreguntaServicioDomicilio,
  detectarPreguntaSiEsBotOIA,
  RESPUESTA_CONSULTA_BOT_O_IA,
  detectarSeleccionMetodoPagoBoton,
  detectarSolicitudHorarioEspecifico,
  eliminarSaludoRedundanteInicio,
  emparejarComprasConConversacion,
  DEBOUNCE_RAFAGA_CLIENTE_MS,
  consolidarRafagaMensajesCliente,
  esCanalRedSocialOmnicanal,
  esRespuestaBotDuplicada,
  esSaludoSimpleSinIntencion,
  esSeleccionProductoPorCitaCorta,
  estaEsperandoRespuestaClienteChat,
  esUserAgentBotPreview,
  etiquetaCanalMensajeria,
  evaluarAlertaDistanciaEntregaKm,
  extraerBotonUrlMensaje,
  evaluarAutoRespuestaComentarioMeta,
  evaluarDisponibilidadEntregaHoyEcuador,
  evaluarRequiereAtencionHumanaConversacion,
  evaluarRespuestaSimpleRedSocial,
  evaluarSaludoRetornoPorInactividad,
  extraerCodigoRefWebDeTexto,
  extraerCodigoRefWhatsappDeUrl,
  extraerDatosEntregaYTarjetaEspontaneos,
  extraerProductoYPrecioDeTexto,
  extraerRafagaPendienteClienteDesdeMensajes,
  extraerSegmentosMultimediaMensaje,
  extraerTodasLasImagenesMensaje,
  filtrarArreglosEntregaInmediataParaConsulta,
  formatearEtiquetaEnlaceVisible,
  formatearTelefonoEstandarOmnicanal,
  limpiarNombreProductoConversacional,
  limpiarNombreProductoDesdeBoton,
  generarCodigoRefVisitanteWeb,
  generarCodigoRefWhatsapp,
  interpolarRespuestaRapida,
  limpiarVistaPreviaMensajeOmnicanal,
  normalizarHandleMencion,
  normalizarTelefonoOmnicanal,
  obtenerBotonesHorarioVigentesEcuador,
  obtenerDefinicionMotivoCierre,
  obtenerFrasesRetomarConversacionIa,
  PALABRAS_CLAVE_COMENTARIOS_META_DEFECTO,
  parsearRetornoCompraWebWhatsapp,
  resolverConversacionPorContextoReenvio,
  resolverEstadoAtencionMetaEntrante,
  resolverRespuestaRapidaPorAtajo,
  resolverSiguientePasoFlujoGuiadoChat,
  ultimoMensajeBotYaPidioPaso,
  type ContactoUnificadoOmnicanal,
  type ConversacionOmnicanal,
} from "./omnicanal";
import type { PedidoTiendaRegistrado } from "./acciones-logistica";

describe("omnicanal — normalización, plantillas y cruce cliente-compras", () => {
  it("normaliza números celulares de Ecuador (09..., 9..., +593...) a formato canónico", () => {
    expect(normalizarTelefonoOmnicanal("099 123 4567")).toBe("593991234567");
    expect(normalizarTelefonoOmnicanal("+593 99-123-4567")).toBe("593991234567");
    expect(normalizarTelefonoOmnicanal("991234567")).toBe("593991234567");
    expect(normalizarTelefonoOmnicanal("")).toBe("");
  });

  it("interpola variables en mensajes predeterminados limpiando nombres genéricos", () => {
    expect(
      interpolarRespuestaRapida("¡Hola {{nombre}}! Te atiende {{asesor}}.", {
        nombre: "Diego Veintimilla",
        asesor: "Johanna Solórzano",
      })
    ).toBe("¡Hola Diego! Te atiende Johanna Solórzano.");

    expect(
      interpolarRespuestaRapida("¡Hola {{nombre}}! Te atiende {{asesor}}.", {
        nombre: "Visitante Web #A1B2",
        asesor: "Josselyn",
      })
    ).toBe("¡Hola! Te atiende Josselyn.");
  });

  it("empareja compras web por correo o por teléfono ecuatoriano normalizado", () => {
    const pedidos = [
      {
        id: "p1",
        codigoOrden: "TNK-ORD-0001",
        compradorNombre: "Diego",
        compradorCorreo: "diego@correo.ec",
        compradorTelefono: "0991234567",
        total: 65,
        estado: "APROBADA",
      },
      {
        id: "p2",
        codigoOrden: "TNK-ORD-0002",
        compradorNombre: "Otro",
        compradorCorreo: "otro@correo.ec",
        compradorTelefono: "0980000000",
        total: 40,
        estado: "PENDIENTE_PAGO",
      },
    ] as unknown as PedidoTiendaRegistrado[];

    const coincidencias = emparejarComprasConConversacion(
      {
        remitenteNombre: "Diego V.",
        remitenteCorreo: null,
        remitenteTelefono: "+593 99 123 4567",
      },
      pedidos
    );

    expect(coincidencias).toHaveLength(1);
    expect(coincidencias[0]?.codigoOrden).toBe("TNK-ORD-0001");
  });

  it("calcula métricas diferenciando respuestas IA ARIA vs intervenciones humanas y registrados vs invitados", () => {
    const conversaciones: ConversacionOmnicanal[] = [
      {
        id: "c1",
        negocio: "tinkay",
        canal: "web",
        claveHilo: "w1",
        remitenteId: "w1",
        remitenteNombre: "Candy Abad",
        estadoAtencion: "BOT_ACTIVO",
        ultimoMensajeEn: "2026-11-15T10:00:00Z",
        noLeidosAsesora: 0,
        mensajesClienteConteo: 3,
        mensajesIaConteo: 3,
        mensajesHumanoConteo: 0,
        creadoEn: "2026-11-15T09:50:00Z",
        etiquetasIds: [],
      },
      {
        id: "c2",
        negocio: "tinkay",
        canal: "web",
        claveHilo: "w2",
        remitenteId: "w2",
        remitenteNombre: "Gaby Díaz",
        estadoAtencion: "EN_ATENCION_ASESORA",
        asesoraAsignadaId: "u-johanna",
        ultimoMensajeEn: "2026-11-15T10:15:00Z",
        noLeidosAsesora: 1,
        mensajesClienteConteo: 4,
        mensajesIaConteo: 2,
        mensajesHumanoConteo: 2,
        creadoEn: "2026-11-15T09:55:00Z",
        etiquetasIds: [],
      },
    ];

    const pedidos = [
      { id: "o1", total: 55, estado: "APROBADA", esUsuarioRegistrado: true },
      { id: "o2", total: 80, estado: "PENDIENTE_PAGO", esUsuarioRegistrado: false },
    ] as unknown as Array<PedidoTiendaRegistrado & { esUsuarioRegistrado?: boolean }>;

    const contactos: ContactoUnificadoOmnicanal[] = [
      {
        claveUnica: "usu:1",
        tipoCuenta: "USUARIO_REGISTRADO",
        nombre: "Candy Abad",
        autorizaWhatsapp: true,
        rolNegocio: "CLIENTE",
        totalCompras: 1,
        montoAcumulado: 55,
        creadoEn: "2026-11-15T08:00:00Z",
        etiquetasIds: [],
      },
    ];

    const m = calcularMetricasOmnicanal(conversaciones, pedidos, contactos);
    expect(m.totalRespuestasAria).toBe(5);
    expect(m.totalIntervencionesHumanas).toBe(2);
    expect(m.porcentajeResolucionIa).toBe(50);
    expect(m.comprasUsuariosRegistrados).toBe(1);
    expect(m.comprasInvitadosNoRegistrados).toBe(1);
    expect(m.montoTotalVentasUsd).toBe(135);
    expect(m.totalUsuariosRegistradosWeb).toBe(1);
  });

  it("extrae imágenes Markdown (incluyendo URLs con paréntesis) y limpia vistas previas", () => {
    const respuestaMia =
      "Para condolencias tengo estos arreglos solemnes:\n\n" +
      "1. Abanico/Canasta XL $45.00\n" +
      "![Abanico Canasta XL](https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/catalogo/abanico_blanco_ok.jpg)\n\n" +
      "2. Abanico/Canasta L $38.00\n" +
      "![Abanico Canasta L](https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/catalogo/abanico_m_(2).jpg)\n\n" +
      "¿Prefieres que reservemos alguno?";

    const segmentos = extraerSegmentosMultimediaMensaje(respuestaMia);
    expect(segmentos).toHaveLength(5);
    expect(segmentos[1]).toEqual({
      tipo: "imagen",
      alt: "Abanico Canasta XL",
      url: "https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/catalogo/abanico_blanco_ok.jpg",
    });
    expect(segmentos[3]).toEqual({
      tipo: "imagen",
      alt: "Abanico Canasta L",
      url: "https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/catalogo/abanico_m_(2).jpg",
    });

    const previa = limpiarVistaPreviaMensajeOmnicanal(
      "![Abanico Canasta XL](https://oaybbpdxhlxjbpwnoymy.supabase.co/abanico.jpg)"
    );
    expect(previa).toBe("📷 Abanico Canasta XL");
  });

  it("extrae fotos enviadas por el cliente (detalle.imagen_url o formato histórico) y fotos de Mía con salto entre ] y (", () => {
    const clienteMsg = extraerSegmentosMultimediaMensaje(
      "Quiero uno parecido a este",
      { imagen_url: "https://cdn.ycloud.com/whatsapp/media/inbound-abc123" }
    );
    expect(clienteMsg).toEqual([
      { tipo: "texto", texto: "Quiero uno parecido a este" },
      {
        tipo: "imagen",
        alt: "",
        url: "https://cdn.ycloud.com/whatsapp/media/inbound-abc123",
      },
    ]);

    const historicoCliente = extraerSegmentosMultimediaMensaje(
      "📷 Imagen adjunta por el cliente: https://api.ycloud.com/v2/media/xyz999"
    );
    expect(historicoCliente).toEqual([
      {
        tipo: "imagen",
        alt: "Foto enviada por el cliente",
        url: "https://api.ycloud.com/v2/media/xyz999",
      },
    ]);

    const miaConSaltoYEspacio = extraerTodasLasImagenesMensaje({
      contenido:
        "![Abanico Blanco]\n(https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/abanico m (2).jpg)",
    });
    expect(miaConSaltoYEspacio).toEqual([
      {
        tipo: "imagen",
        alt: "Abanico Blanco",
        url: "https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/abanico%20m%20(2).jpg",
      },
    ]);

    expect(normalizarHandleMencion("Kléber")).toBe("kleber");
  });

  it("no bloquea ni hace backtracking catastrófico ante URLs truncadas a 280 caracteres sin paréntesis de cierre", () => {
    const truncado280 =
      "Para condolencias tengo estos arreglos:\n" +
      "1. Abanico XL ![Abanico XL](https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/catalogo/abanico_ok.jpg)\n" +
      "2. Abanico L ![Abanico L](https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/catalogo/" +
      "x".repeat(600);

    const t0 = Date.now();
    const previa = limpiarVistaPreviaMensajeOmnicanal(truncado280);
    const segmentos = extraerSegmentosMultimediaMensaje(truncado280);
    const duracionMs = Date.now() - t0;

    expect(duracionMs).toBeLessThan(35);
    expect(previa).toContain("📷 Abanico XL");
    expect(previa).toContain("📷 Abanico L");
    expect(segmentos.some((s) => s.tipo === "imagen")).toBe(true);
  });

  it("calcula el total de campos de venta y autocompleta links GPS y orden desde mensajes", () => {
    expect(
      calcularTotalDatosVenta({
        precioProducto: 38,
        precioExtras: 7.5,
        costoEnvio: 3.5,
      })
    ).toBe(49);

    const autocompletado = autoCompletarDatosVentaDesdeMensajes(
      null,
      [
        {
          id: "m1",
          origen: "CLIENTE",
          contenido:
            "Mi pedido es TNK-ORD-0042 y esta es la ubicación https://maps.app.goo.gl/FX4qzrVRdJSLck5c9",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENVIADO",
          creadoEn: new Date().toISOString(),
        },
      ],
      { remitenteNombre: "Martín Toapanta" }
    );

    expect(autocompletado.nombreCliente).toBe("Martín Toapanta");
    expect(autocompletado.ubicacionUrl).toBe("https://maps.app.goo.gl/FX4qzrVRdJSLck5c9");
    expect(autocompletado.codigoPedido).toBe("TNK-ORD-0042");
    expect(autocompletado.estadoCobro).toBe("COTIZANDO");
  });

  it("programa recordatorios rápidos, tipifica motivos de cierre y resuelve el enlace de retorno desde Chat Grupal", () => {
    const base = new Date("2026-11-17T10:00:00.000Z");
    expect(calcularFechaRecordatorioRapido("20m", base)).toBe("2026-11-17T10:20:00.000Z");
    expect(calcularFechaRecordatorioRapido("6h", base)).toBe("2026-11-17T16:00:00.000Z");

    const defVenta = obtenerDefinicionMotivoCierre("VENTA_COMPLETADA");
    expect(defVenta.etiqueta).toBe("Venta completada");

    const href = construirHrefRetornoChatCliente({
      conversacionId: "cnv-123",
      mensajeId: "msg-999",
      clienteNombre: "Tinkay",
      clienteTelefono: "+593984583280",
      textoOriginal: "Si tengo la copia",
    });
    expect(href).toContain("/panel/conversaciones?");
    expect(href).toContain("chat=cnv-123");
    expect(href).toContain("msg=msg-999");

    const convSimulada = {
      id: "cnv-real-1",
      remitenteNombre: "Tinkay",
      remitenteTelefono: "0984583280",
    } as ConversacionOmnicanal;

    // Incluso si un mensaje previo no tenía conversacionId, lo encuentra por teléfono normalizado
    const resuelta = resolverConversacionPorContextoReenvio([convSimulada], {
      conversacionId: null,
      clienteNombre: "Otro",
      clienteTelefono: "+593984583280",
    });
    expect(resuelta?.id).toBe("cnv-real-1");
  });

  it("evita fugas de URLs firmadas JWT crudas en burbujas móviles y compacta enlaces extensos", () => {
    const urlJwt =
      "https://api.ycloud.com/v2/whatsapp/media/6894d3b3d1947622cef?token=eyJpZCI6IjQ2OTQ4NzMzMXNjc0NjE1Iiwid2FtIjpbXSwiZmlsZSI6ImFwcGxpY2F0aW9uIn0.WNE9KRWhrWTQ3cmdQ";

    // Caso 1: corchetes anidados o URL firmada envuelta en paréntesis + detalle.imagen_url duplicada
    const segs = extraerSegmentosMultimediaMensaje(
      `![Fotografía [WhatsApp]\nen chat](${urlJwt})`,
      { imagen_url: urlJwt }
    );
    expect(segs).toHaveLength(1);
    expect(segs[0]).toEqual({
      tipo: "imagen",
      alt: "Fotografía [WhatsApp] en chat",
      url: urlJwt,
    });

    // Caso 2: URL firmada suelta entre paréntesis sin Markdown
    const segsSuelta = extraerSegmentosMultimediaMensaje(
      `Adjunto comprobante (${urlJwt})`,
      { imagen_url: urlJwt }
    );
    expect(segsSuelta.filter((s) => s.tipo === "imagen")).toHaveLength(1);
    expect(
      segsSuelta.some((s) => s.tipo === "texto" && s.texto.includes("eyJpZCI6"))
    ).toBe(false);

    // Caso 3: Formateo compacto de enlaces extensos con paréntesis de cierre externo
    const enlaceCompacto = formatearEtiquetaEnlaceVisible(
      "(https://www.google.com/maps/place/Quito+Ecuador/@-0.1806532,-78.4678382,15z/data=!4m6!3m5)"
        .slice(1)
    );
    expect(enlaceCompacto.sufijo).toBe(")");
    expect(enlaceCompacto.href.endsWith("3m5")).toBe(true);
    expect(enlaceCompacto.etiqueta).toContain("🔗 google.com/");
  });

  it("extrae segmentos de nota de voz / documento y formatea el envío de productos del catálogo (foto + link web + álbum)", () => {
    const segsAudio = extraerSegmentosMultimediaMensaje(
      "🎤 Nota de voz recibida por WhatsApp",
      {
        audio_url: "https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/comun-publico/omnicanal-media/tinkay/voz-1.ogg",
        audio_mime: "audio/ogg",
        transcripcion: "Hola, cuánto cuesta el ramo coreano",
      }
    );
    expect(segsAudio.some((s) => s.tipo === "audio")).toBe(true);
    expect(segsAudio.some((s) => s.tipo === "imagen")).toBe(false);

    const ficha = construirMensajeProductoCatalogoOmnicanal({
      negocio: "tinkay",
      nombreProducto: "Bouquet Coreano Real",
      slugProducto: "bouquet-coreano-real",
      nombreVariante: "24 Rosas",
      skuVariante: "TNK-COR-24",
      precioUsd: 45,
      imagenUrl: "/imagenes/catalogo/coreano.jpg",
      albumFotosUrl: "https://photos.app.goo.gl/RhTxny2frDaV1XTv5",
      incluirFotoPrincipal: true,
      incluirLinkWeb: true,
      incluirLinkAlbum: true,
    });

    expect(ficha.imagenPrincipalUrl).toBe(
      "https://tinkay-web.vercel.app/imagenes/catalogo/coreano.jpg"
    );
    expect(ficha.textoMensaje).toContain(
      "🌐 Revisar en la web: https://tinkay-web.vercel.app/producto/bouquet-coreano-real?variante=TNK-COR-24"
    );
    expect(ficha.textoMensaje).toContain(
      "📸 Álbum del producto: https://photos.app.goo.gl/RhTxny2frDaV1XTv5"
    );
    expect(ficha.cuerpoConMarkdown).toContain(
      "![Bouquet Coreano Real (24 Rosas)](https://tinkay-web.vercel.app/imagenes/catalogo/coreano.jpg)"
    );
  });

  it("correlaciona bidireccionalmente clientes Web <-> WhatsApp y describe calificación con estrellas", () => {
    const refWeb = generarCodigoRefVisitanteWeb("conv-web-uuid-987654", "tinkay");
    expect(refWeb).toMatch(/^TNK-[A-Z0-9]{6}$/);
    expect(generarCodigoRefVisitanteWeb("conv-web-uuid-987654", "tinkay")).toBe(refWeb);

    const urlConRef = anexarParametroRefUrl(
      "https://tinkay-web.vercel.app/producto/arreglo-frutal?variante=CANASTA",
      "ref",
      refWeb
    );
    expect(urlConRef).toBe(
      `https://tinkay-web.vercel.app/producto/arreglo-frutal?variante=CANASTA&ref=${refWeb}`
    );
    expect(
      extraerCodigoRefWebDeTexto(
        `Hola Tinkay, vengo de la web y deseo más información: ${urlConRef}`
      )
    ).toBe(refWeb);

    const wref = generarCodigoRefWhatsapp("39fb7c10-1234-4a5b-9999-abcdef012345");
    expect(wref).toMatch(/^WA-[A-Z0-9]{6}$/);

    const fichaConWref = construirMensajeProductoCatalogoOmnicanal({
      negocio: "tinkay",
      nombreProducto: "Arreglo Frutal",
      slugProducto: "arreglo-frutal",
      skuVariante: "CANASTA",
      precioUsd: 40,
      wref,
    });
    expect(fichaConWref.urlWebProducto).toContain(`wref=${wref}`);
    expect(extraerCodigoRefWhatsappDeUrl(fichaConWref.urlWebProducto)).toBe(wref);

    // Regreso desde Tienda Web mediante botón "Comprar [WhatsApp]" con detalle y extras seleccionados
    expect(
      parsearRetornoCompraWebWhatsapp(
        "Hola, deseo comprar: *Corona XXL (Solo Rosas)* — $155.00 💐\n• Detalle: Rosas blancas · Mismos colores de la foto\n• Extras: Cinta condolencias personalizada ($5.00)\n🔗 https://www.tinkay.net/producto/corona?variante=TIN-CORONA-XXL&ref=TNK-123456"
      )
    ).toEqual({
      producto: "Corona XXL (Solo Rosas)",
      precioProducto: 150,
      preferenciasDetalle: "Rosas blancas · Mismos colores de la foto",
      extras: "Cinta condolencias personalizada ($5.00)",
      precioExtras: 5,
    });
    expect(
      parsearRetornoCompraWebWhatsapp(
        "Hola, deseo comprar: *Bouquet de Girasoles* — $25 💐\n🔗 https://www.tinkay.net/producto/bouquet-de-girasoles"
      )
    ).toEqual({
      producto: "Bouquet de Girasoles",
      precioProducto: 25,
    });
    expect(
      parsearRetornoCompraWebWhatsapp(
        "Hola, deseo comprar: *Bouquet Coreano — Mediano (M) — Disponible Hoy (1–2h)* — $27 💐\n🔗 https://www.tinkay.net/producto/inmediato-bouquet-coreano-mediano-m-7ea959?ref=TNK-1EKOYR"
      )
    ).toEqual({
      producto: "Bouquet Coreano — Mediano (M) — Disponible Hoy (1–2h)",
      precioProducto: 27,
    });
    expect(
      parsearRetornoCompraWebWhatsapp("Hola, deseo comprar: Box Floral (L) — $50")
    ).toEqual({
      producto: "Box Floral (L)",
      precioProducto: 50,
    });
    expect(parsearRetornoCompraWebWhatsapp("Hola, quiero ver precios")).toBeNull();

    // Trazabilidad legible cuando cliente de WhatsApp abre el catálogo o inspecciona un producto via ?wref=
    expect(
      construirNotaVisitaWebDesdeWhatsapp({
        urlPagina: "https://www.tinkay.net/?buscar=cumpleanos&wref=WA-2R33RG",
      })
    ).toBe('🔗 El cliente abrió el catálogo web (búsqueda: "cumpleanos")');
    expect(
      construirNotaVisitaWebDesdeWhatsapp({
        urlPagina: "https://www.tinkay.net/categoria/condolencias?wref=WA-2R33RG",
      })
    ).toBe("🔗 El cliente abrió el catálogo web (categoría: condolencias)");
    expect(
      construirNotaVisitaWebDesdeWhatsapp({
        urlPagina: "https://www.tinkay.net/?wref=WA-2R33RG",
      })
    ).toBe("🔗 El cliente abrió el catálogo web");
    expect(
      construirNotaVisitaWebDesdeWhatsapp({
        productoNombre: "Bouquet Coreano",
        varianteNombre: "Mediano (M)",
        pvp: 27,
        urlPagina: "https://www.tinkay.net/producto/bouquet-coreano",
      })
    ).toBe("🛍️ El cliente vio en la Tienda Web: Bouquet Coreano (Mediano (M)) — $27.00");

    expect(describirCalificacionCliente(5)).toContain("VIP");
    expect(describirCalificacionCliente(1)).toContain("alerta");
  });

  it("agrupa conversaciones del mismo cliente con distinto formato telefónico (09... vs +593...) manteniendo canales diferenciados", () => {
    expect(formatearTelefonoEstandarOmnicanal("0996438873")).toBe("+593996438873");
    expect(formatearTelefonoEstandarOmnicanal("+593 99 643 8873")).toBe("+593996438873");

    const baseConv = {
      negocio: "tinkay",
      remitenteId: "x",
      estadoAtencion: "EN_ATENCION_ASESORA" as const,
      mensajesClienteConteo: 1,
      mensajesIaConteo: 0,
      mensajesHumanoConteo: 2,
      creadoEn: "2026-11-22T10:00:00.000Z",
      etiquetasIds: [],
    };

    const convWa: ConversacionOmnicanal = {
      ...baseConv,
      id: "conv-wa-1",
      canal: "whatsapp",
      claveHilo: "wa:593996438873",
      remitenteNombre: "Martín Sebastián",
      remitenteTelefono: "+593996438873",
      ultimoMensajeTexto: "Hola Martín, aquí tienes tu enlace",
      ultimoMensajeEn: "2026-11-22T18:30:00.000Z",
      noLeidosAsesora: 1,
    };

    const convWeb: ConversacionOmnicanal = {
      ...baseConv,
      id: "conv-web-1",
      canal: "web",
      claveHilo: "web:martin-1",
      remitenteNombre: "Martin Toapanta",
      remitenteTelefono: "0996438873",
      remitenteCorreo: "tinkay.uio@gmail.com",
      ultimoMensajeTexto: "Orden Web TNK-ORD-0012",
      ultimoMensajeEn: "2026-11-22T14:00:00.000Z",
      noLeidosAsesora: 2,
    };

    const convOtro: ConversacionOmnicanal = {
      ...baseConv,
      id: "conv-wa-2",
      canal: "whatsapp",
      claveHilo: "wa:593987654321",
      remitenteNombre: "Jesús",
      remitenteTelefono: "+593987654321",
      ultimoMensajeTexto: "Hola",
      ultimoMensajeEn: "2026-11-22T13:00:00.000Z",
      noLeidosAsesora: 0,
    };

    const grupos = agruparConversacionesPorClienteOmnicanal([convWa, convWeb, convOtro]);
    expect(grupos).toHaveLength(2);

    const grupoMartin = grupos[0]!;
    expect(grupoMartin.conversaciones).toHaveLength(2);
    expect(grupoMartin.canalesActivos).toEqual(["whatsapp", "web"]);
    expect(grupoMartin.telefonoEstandar).toBe("+593996438873");
    expect(grupoMartin.correo).toBe("tinkay.uio@gmail.com");
    expect(grupoMartin.noLeidosTotal).toBe(3);
    expect(grupoMartin.conversacionPrincipal.id).toBe("conv-wa-1");
  });

  it("mantiene modo Manual por defecto en Facebook/Instagram y activa IA ARIA solo en chats individuales con BOT_ACTIVO", () => {
    expect(etiquetaCanalMensajeria("facebook")).toBe("Facebook Messenger");
    expect(etiquetaCanalMensajeria("instagram")).toBe("Instagram Direct");

    // 1. Chat nuevo con modo manual por defecto -> entra en EN_ATENCION_ASESORA y NO dispara ARIA
    expect(
      resolverEstadoAtencionMetaEntrante({
        modoManualDefecto: true,
        canalHabilitado: true,
        estadoPrevio: null,
      })
    ).toEqual({
      estadoAtencion: "EN_ATENCION_ASESORA",
      debeInvocarAria: false,
    });

    // 2. Chat individual donde la asesora pulsó "Activar IA" (BOT_ACTIVO) -> ARIA SÍ responde
    expect(
      resolverEstadoAtencionMetaEntrante({
        modoManualDefecto: true,
        canalHabilitado: true,
        estadoPrevio: "BOT_ACTIVO",
      })
    ).toEqual({
      estadoAtencion: "BOT_ACTIVO",
      debeInvocarAria: true,
    });

    // 3. Chat cerrado que se reabre con modo manual por defecto -> regresa a Manual
    expect(
      resolverEstadoAtencionMetaEntrante({
        modoManualDefecto: true,
        canalHabilitado: true,
        estadoPrevio: "CERRADO",
      })
    ).toEqual({
      estadoAtencion: "EN_ATENCION_ASESORA",
      debeInvocarAria: false,
    });

    // 4. Si el cliente en un chat con IA activa pide atención humana -> escala y silencia IA
    expect(
      resolverEstadoAtencionMetaEntrante({
        modoManualDefecto: true,
        canalHabilitado: true,
        pideHumano: true,
        estadoPrevio: "BOT_ACTIVO",
      })
    ).toEqual({
      estadoAtencion: "ESCALADO_HUMANO",
      debeInvocarAria: false,
    });

    // 5. Si el canal está apagado (solo monitoreo) -> nunca dispara ARIA aunque estuviera BOT_ACTIVO
    expect(
      resolverEstadoAtencionMetaEntrante({
        modoManualDefecto: false,
        canalHabilitado: false,
        estadoPrevio: "BOT_ACTIVO",
      })
    ).toEqual({
      estadoAtencion: "BOT_ACTIVO",
      debeInvocarAria: false,
    });
  });

  it("evalúa auto-respuesta corta a comentarios en Posts/Reels respetando anti-bucle, palabras clave y tono sobrio en condolencias", () => {
    const reglaBase = {
      habilitado: true,
      modo: "PALABRAS_CLAVE" as const,
      soloRaiz: true,
      palabrasClave: PALABRAS_CLAVE_COMENTARIOS_META_DEFECTO,
      urlTienda: "https://www.tinkay.net",
      respuestaCorta:
        "¡Hola {{nombre}}! Mira modelos y precios en {{url_tienda}}",
      respuestaCondolencias:
        "Hola {{nombre}}, revisa nuestros arreglos de condolencias aquí: {{url_tienda}}/categoria/condolencias",
      respuestaEventos:
        "¡Hola {{nombre}}! Cotiza tu evento en línea aquí: {{url_tienda}}",
      enviarDm: true,
      plantillaDm: "¡Hola {{nombre}}! Te comparto el catálogo: {{url_tienda}}",
    };

    // 1. Comentario con palabra clave -> responde corto redirigiendo a la web + DM opcional
    const rPrecio = evaluarAutoRespuestaComentarioMeta({
      textoComentario: "Hola precio por favor?",
      autorNombre: "María Pérez",
      regla: reglaBase,
    });
    expect(rPrecio.debeResponder).toBe(true);
    expect(rPrecio.motivo).toBe("PALABRA_CLAVE");
    expect(rPrecio.respuestaPublica).toBe(
      "¡Hola María! Mira modelos y precios en https://www.tinkay.net"
    );
    expect(rPrecio.respuestaDm).toContain("https://www.tinkay.net");

    // 2. Comentario de condolencias sin "?" ni "precio" -> dispara igual la plantilla sobria
    const rCond = evaluarAutoRespuestaComentarioMeta({
      textoComentario: "Necesito una corona de condolencias para un velorio hoy",
      autorNombre: "@carlos_uio",
      regla: { ...reglaBase, palabrasClave: "precio, ?" },
    });
    expect(rCond.debeResponder).toBe(true);
    expect(rCond.motivo).toBe("CONDOLENCIAS");
    expect(rCond.respuestaPublica).toContain("/categoria/condolencias");
    expect(rCond.respuestaDm).toContain("/categoria/condolencias");
    expect(rCond.respuestaDm).not.toContain("🌿");

    // 3. Comentario propio de la página -> JAMÁS responde (anti-bucle)
    const rPropio = evaluarAutoRespuestaComentarioMeta({
      textoComentario: "Precio en tinkay.net",
      esCuentaPropia: true,
      regla: reglaBase,
    });
    expect(rPropio.debeResponder).toBe(false);
    expect(rPropio.motivo).toBe("CUENTA_PROPIA");

    // 4. Subcomentario anidado con soloRaiz=true -> ignorado
    const rSub = evaluarAutoRespuestaComentarioMeta({
      textoComentario: "Precio?",
      esSubcomentario: true,
      regla: reglaBase,
    });
    expect(rSub.debeResponder).toBe(false);
    expect(rSub.motivo).toBe("IGNORADO_SUBCOMENTARIO");

    // 5. Comentario sin palabra clave en modo PALABRAS_CLAVE -> ignorado
    const rSinKw = evaluarAutoRespuestaComentarioMeta({
      textoComentario: "Qué hermosas fotos 😍",
      regla: reglaBase,
    });
    expect(rSinKw.debeResponder).toBe(false);
    expect(rSinKw.motivo).toBe("SIN_PALABRA_CLAVE");
  });

  it("coincide búsqueda telefónica eliminando separadores (+, espacios, guiones) y normalizando prefijo Ecuador", () => {
    const textos = ["Eventos Tinkay", "+593999727844"];
    const tels = ["+593999727844"];

    expect(coincideBusquedaOmnicanal("+593 99 972 7844", textos, tels)).toBe(true);
    expect(coincideBusquedaOmnicanal("+593 999727844", textos, tels)).toBe(true);
    expect(coincideBusquedaOmnicanal("+593 99972", textos, tels)).toBe(true);
    expect(coincideBusquedaOmnicanal("099-972-7844", textos, tels)).toBe(true);
    expect(coincideBusquedaOmnicanal("0999727844", textos, tels)).toBe(true);
    expect(coincideBusquedaOmnicanal("999727844", textos, tels)).toBe(true);
    expect(coincideBusquedaOmnicanal("(099) 972 7844", textos, tels)).toBe(true);
    expect(coincideBusquedaOmnicanal("099 111 2222", textos, tels)).toBe(false);
  });

  it("genera reglas dinámicas de horario (cortes A 12:00, B 16:00, C 17:30, prep 2h, inmediata 1-2h, condolencias hasta 20:00) y mensaje simple", () => {
    // Ecuador es UTC-5: 10:00 EC = 15:00 UTC
    const rManana = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-09T15:00:00.000Z"),
      "whatsapp"
    );
    expect(rManana).toContain("Hora Ecuador 10:00");
    expect(rManana).toContain("9:00am a 1:00pm");
    expect(rManana).toContain("1:00pm a 5:00pm");
    expect(rManana).toContain("5:00pm a 8:00pm");
    expect(rManana).toContain("No manejamos horarios fijos, sino rangos de horarios");
    expect(rManana).toContain("mínimo 2 horas");
    expect(rManana).toContain("NUNCA menciones kilómetros");
    expect(rManana).toContain("SOLO necesitas 4 datos");
    expect(rManana).toContain("tarjeta-ejemplo/condolencias");

    // 14:30 EC = 19:30 UTC -> Rango A cerrado (corte 12:00); quedan B y C
    const rTarde = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-09T19:30:00.000Z"),
      "whatsapp"
    );
    expect(rTarde).toContain("Rango A (9:00am a 1:00pm) YA CERRADO");
    expect(rTarde).toContain("1:00pm a 5:00pm | 5:00pm a 8:00pm");

    // 16:30 EC = 21:30 UTC -> Rangos A y B cerrados (cortes 12:00 y 16:00); solo C
    const rTardeAvanzada = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-09T21:30:00.000Z"),
      "whatsapp"
    );
    expect(rTardeAvanzada).toContain("Rangos A y B YA CERRADOS");
    expect(rTardeAvanzada).toContain("5:00pm a 8:00pm | Para mañana");

    // 18:15 EC = 23:15 UTC -> Corte 17:30 alcanzado, excepción condolencias hasta 20:00
    const rDespues1730 = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-09T23:15:00.000Z"),
      "whatsapp"
    );
    expect(rDespues1730).toContain("CORTE 17:30 ALCANZADO");
    expect(rDespues1730).toContain("EXCEPCIÓN CONDOLENCIAS");

    // 21:00 EC = 02:00 UTC del día siguiente -> Entregas hoy cerradas
    const rNoche = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-10T02:00:00.000Z"),
      "whatsapp"
    );
    expect(rNoche).toContain("ENTREGAS DE HOY CERRADAS");

    // Modo web compacto dentro de presupuesto seguro
    const rWeb = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-09T23:15:00.000Z"),
      "web"
    );
    expect(rWeb).toContain("CORTE 17:30 ALCANZADO");
    expect(rWeb).toContain("Sin km al cliente");
    // Incluye la regla compacta de vendedora única (nunca IA ni traspasos a "asesoras").
    expect(rWeb).toContain("VENDEDORA ÚNICA");
    expect(rWeb.length).toBeLessThan(650);
  });

  it("confirma envío sin mencionar km con tarifa mínima adicional de $1, detecta pregunta repetida, horario específico y alerta visual humana", () => {
    // 1. Envío sin km y tarifa mínima adicional de $1
    expect(aplicarTarifaMinimaAdicionalEnvio(0)).toBe(0);
    expect(aplicarTarifaMinimaAdicionalEnvio(0.75)).toBe(1);
    expect(aplicarTarifaMinimaAdicionalEnvio(3.5)).toBe(3.5);

    const msgGratis = construirRespuestaEnvioClienteSinKm({
      direccionReferencial: "Funeraria Memorial, Av. América, Iñaquito, Quito",
      costoEnvioUsd: 0,
      dentroCobertura: true,
    });
    expect(msgGratis).toBe(
      'A la dirección indicada "Funeraria Memorial, Av. América, Iñaquito, Quito", el servicio de entrega es *gratuito*.'
    );
    expect(msgGratis.toLowerCase()).not.toContain("km");

    const msgPagadoMin = construirRespuestaEnvioClienteSinKm({
      direccionReferencial: "Av. Naciones Unidas, Iñaquito, Quito",
      costoEnvioUsd: 0.75,
      dentroCobertura: true,
    });
    expect(msgPagadoMin).toBe(
      'A la dirección indicada "Av. Naciones Unidas, Iñaquito, Quito", el costo de envío es de *$1*.'
    );
    expect(msgPagadoMin.toLowerCase()).not.toContain("km");

    // 2. Detección de horario específico (alerta humana) vs rangos estándar (no alerta)
    expect(detectarSolicitudHorarioEspecifico("9:00am a 1:00pm")).toBe(false);
    expect(detectarSolicitudHorarioEspecifico("1:00pm a 5:00pm")).toBe(false);
    expect(detectarSolicitudHorarioEspecifico("Necesito entrega a las 10:30am por favor")).toBe(true);
    expect(detectarSolicitudHorarioEspecifico("Puede ser exactamente a las 3pm?")).toBe(true);
    expect(detectarSolicitudHorarioEspecifico("Quiero hora fija para la ceremonia")).toBe(true);

    // 3. Anti-repetición de pregunta del cliente y respuesta duplicada del bot
    const rep = detectarPreguntaRepetidaCliente(
      "¿Cuánto cuesta el envío a Cumbayá?",
      ["¿Cuánto cuesta el envío a Cumbayá?"],
      ['A la dirección indicada "Cumbayá", el costo de envío es de $3.50.']
    );
    expect(rep.repetida).toBe(true);

    const noRepConfirm = detectarPreguntaRepetidaCliente(
      "Hoy",
      ["Hoy"],
      ["*😊💐No manejamos horarios fijos, sino rangos de horarios:⏳*"]
    );
    expect(noRepConfirm.repetida).toBe(false);

    expect(
      esRespuestaBotDuplicada(
        "Elija horario [BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]",
        ["*😊💐No manejamos horarios fijos* [BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]"]
      )
    ).toBe(true);

    // 4. Alerta visual unificada de Atención Humana
    const alertaRep = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "BOT_ACTIVO",
      datosVenta: {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "PREGUNTA_REPETIDA",
        alertaAtencionHumanaMotivo: "Pregunta repetida",
        alertaAtencionHumanaRevisada: false,
      },
    });
    expect(alertaRep.requiere).toBe(true);
    expect(alertaRep.etiquetaCorta).toContain("Repetida");

    const alertaRevisada = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "BOT_ACTIVO",
      datosVenta: {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "PREGUNTA_REPETIDA",
        alertaAtencionHumanaRevisada: true,
      },
    });
    expect(alertaRevisada.requiere).toBe(false);

    // 5. Bloqueo estricto de reenvío de catálogo cuando el cliente ya vio opciones y consultó por un arreglo específico
    const respCatalogoInicial =
      "Para un funeral:\n![Detalle Floral](https://cdn.test/detalle.jpg)\nDetalle $25\n![Corona L](https://cdn.test/corona.jpg)\nCorona $70";
    const respConfirmacion =
      "Le confirmo que el Pedestal Floral XXL para condolencias que mostró está en nuestro catálogo a $80.00.";
    const ctxCat = analizarContextoCatalogoEnChat([respCatalogoInicial, respConfirmacion]);
    expect(ctxCat.yaMostroCatalogoOpciones).toBe(true);
    expect(ctxCat.productoYaIdentificado).toContain("Pedestal Floral XXL");
    expect(clienteSolicitaMasOpcionesCatalogo("para hoy ...tiene entrega a domicilio ?")).toBe(false);
    expect(clienteSolicitaMasOpcionesCatalogo("¿tienen otras opciones más económicas?")).toBe(true);

    // Si ARIA intenta reenviar las mismas fotos del catálogo, se detecta como duplicado y se bloquea
    const respCatalogoRepetido =
      "Sí, tenemos entrega a domicilio.\n![Detalle Floral](https://cdn.test/detalle.jpg)\nDetalle $25";
    expect(esRespuestaBotDuplicada(respCatalogoRepetido, [respCatalogoInicial, respConfirmacion])).toBe(
      true
    );

    const alertaCatRep = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "BOT_ACTIVO",
      datosVenta: {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "CATALOGO_REPETIDO",
        alertaAtencionHumanaMotivo: "ARIA intentó reenviar catálogo ya mostrado",
        alertaAtencionHumanaRevisada: false,
      },
    });
    expect(alertaCatRep.requiere).toBe(true);
    expect(alertaCatRep.etiquetaCorta).toContain("Catálogo rep.");
  });

  it("actualiza SIEMPRE con la última ubicación GPS y horario entregados por el cliente, evalúa alerta >10 km y calcula barra de progreso", () => {
    const actualizado = autoCompletarDatosVentaDesdeMensajes(
      {
        ubicacionUrl: "https://maps.app.goo.gl/ssj411Viejo",
        franjaHora: "C) 17:00 - 20:00",
        producto: "Bouquet de Girasoles",
      },
      [
        {
          id: "m1",
          origen: "CLIENTE",
          contenido: "https://maps.app.goo.gl/HN3Qd9jJ7t8FGE2d9",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENVIADO",
          creadoEn: "2026-12-09T11:43:00.000Z",
        },
        {
          id: "m2",
          origen: "CLIENTE",
          contenido: "https://maps.app.goo.gl/aU1ihN8GrRSbDD9YA esa es la ubicación correcta",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENVIADO",
          creadoEn: "2026-12-09T12:27:00.000Z",
        },
        {
          id: "m3",
          origen: "CLIENTE",
          contenido: "Mejor para hoy en 09:00 - 13:00",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENVIADO",
          creadoEn: "2026-12-09T12:28:00.000Z",
        },
      ]
    );

    expect(actualizado.ubicacionUrl).toBe("https://maps.app.goo.gl/aU1ihN8GrRSbDD9YA");
    expect(actualizado.franjaHora).toBe("A) 09:00 - 13:00");
    expect(actualizado.fechaEntrega).toBe("2026-12-09");

    // Ignorar mensajes marcados como eliminados por el cliente (`eliminado_por_cliente: true`)
    const sinEliminados = autoCompletarDatosVentaDesdeMensajes(
      {},
      [
        {
          id: "m-del-1",
          origen: "CLIENTE",
          contenido: "https://maps.app.goo.gl/BorradoErroneo",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENTREGADO",
          creadoEn: "2026-12-10T16:00:00.000Z",
          detalle: { eliminado_por_cliente: true, eliminado_en: "2026-12-10T16:01:00.000Z" },
        },
      ]
    );
    expect(sinEliminados.ubicacionUrl).toBeUndefined();

    // Progreso: los 4 datos clave de cierre completos => 100% listo para cobro
    const progCompleto = calcularProgresoDatosVenta(actualizado);
    expect(progCompleto.cierreCompletados).toBe(4);
    expect(progCompleto.cierreTotal).toBe(4);
    expect(progCompleto.porcentajeCierre).toBe(100);
    expect(progCompleto.listoParaCobro).toBe(true);

    // Progreso parcial (solo producto y fecha => 50%)
    const progParcial = calcularProgresoDatosVenta({
      producto: "Rosas Rojas",
      fechaEntrega: "2026-12-10",
    });
    expect(progParcial.cierreCompletados).toBe(2);
    expect(progParcial.porcentajeCierre).toBe(50);
    expect(progParcial.listoParaCobro).toBe(false);

    // Alerta >10 km para revisión humana
    expect(evaluarAlertaDistanciaEntregaKm({ distanciaVialKm: 3.8, dentroCobertura: true })).toBe(false);
    expect(evaluarAlertaDistanciaEntregaKm({ distanciaVialKm: 10.0, dentroCobertura: true })).toBe(false);
    expect(evaluarAlertaDistanciaEntregaKm({ distanciaVialKm: 10.1, dentroCobertura: true })).toBe(true);
    expect(evaluarAlertaDistanciaEntregaKm({ distanciaVialKm: 5.0, dentroCobertura: false })).toBe(true);
  });

  it("resuelve citas a fotos de WhatsApp, construye memoria visual, detecta pago por botones y genera resumen de reanudación IA", () => {
    // 1) Extracción de producto y precio desde caption citado
    expect(extraerProductoYPrecioDeTexto("Corona (L), $70.00.")).toEqual({
      producto: "Corona (L)",
      precioProducto: 70,
    });
    expect(
      extraerProductoYPrecioDeTexto("Detalle Floral en base de cerámica con rosas crema, $25.00.")
    ).toEqual({
      producto: "Detalle Floral en base de cerámica con rosas crema",
      precioProducto: 25,
    });

    // 2) Auto-completado de Campos de Venta desde cita a foto (`detalle.respuesta_a`)
    const datosDesdeCita = autoCompletarDatosVentaDesdeMensajes(
      {},
      [
        {
          id: "m-cita-1",
          origen: "CLIENTE",
          contenido: "Quiero este . Cómo pago ?",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENTREGADO",
          creadoEn: "2026-12-09T18:41:00.000Z",
          detalle: {
            respuesta_a: {
              wamid: "wamid.test123",
              texto: "Corona (L), $70.00.",
              imagen_url: "https://cdn.test/corona-l.jpg",
              autor: "Mía — Asesora Floral",
            },
          },
        },
      ]
    );
    expect(datosDesdeCita.producto).toBe("Corona (L)");
    expect(datosDesdeCita.precioProducto).toBe(70);

    // 2b) Limpieza de frases conversacionales en producto y detección explícita de envío gratuito ($0)
    expect(
      extraerProductoYPrecioDeTexto("Muy bien, ha seleccionado la Corona (L) por $70.00.")
    ).toEqual({
      producto: "Corona (L)",
      precioProducto: 70,
    });
    const datosConGratis = autoCompletarDatosVentaDesdeMensajes(
      { producto: "Muy bien, ha seleccionado la Corona (L)" },
      [
        {
          id: "m-btn-1",
          origen: "CLIENTE",
          contenido: "👆Comprar $70",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENTREGADO",
          creadoEn: "2026-12-09T18:40:00.000Z",
          detalle: { button_reply_id: "sel_prod::Corona (L)::70.00" },
        },
        {
          id: "m-bot-gratis",
          origen: "BOT_ARIA",
          contenido:
            'A la dirección indicada "Funeraria Memorial", el servicio de entrega es *gratuito*.',
          tipoContenido: "TEXTO",
          estadoEntrega: "ENVIADO",
          creadoEn: "2026-12-09T18:41:00.000Z",
        },
      ]
    );
    expect(datosConGratis.producto).toBe("Corona (L)");
    expect(datosConGratis.precioProducto).toBe(70);
    expect(datosConGratis.costoEnvio).toBe(0);

    // 3) Memoria visual y de citas del chat
    const memVisual = construirMemoriaVisualChat([
      {
        origen: "CLIENTE",
        contenido: "vi este",
        detalle: { imagen_url: "https://cdn.test/foto-cliente.jpg" },
      },
      {
        origen: "BOT_ARIA",
        contenido: "Le confirmo que el Pedestal Floral XXL está en $80.00.",
      },
      {
        origen: "CLIENTE",
        contenido: "Quiero este . Cómo pago ?",
        detalle: {
          respuesta_a: {
            texto: "Corona (L), $70.00.",
            imagen_url: "https://cdn.test/corona-l.jpg",
          },
        },
      },
    ]);
    expect(memVisual).toContain("MEMORIA VISUAL Y CITAS DEL CHAT");
    expect(memVisual).toContain("Corona (L), $70.00.");
    expect(memVisual).toContain("Pedestal Floral XXL");

    // 4) Detección de pregunta "¿Cómo pago?" y botones de pago (sin falsos positivos con tarjeta dedicatoria)
    expect(detectarPreguntaComoPagar("Quiero este . Cómo pago ?")).toBe(true);
    expect(detectarPreguntaComoPagar("¿Cómo realizo el pago?")).toBe(true);
    expect(detectarPreguntaComoPagar("como hago la compra")).toBe(true);
    expect(detectarPreguntaComoPagar("Hola, qué arreglos tienen?")).toBe(false);

    expect(detectarSeleccionMetodoPagoBoton("Vía Transferencia")).toBe("TRANSFERENCIA");
    expect(detectarSeleccionMetodoPagoBoton("Tarjeta Crédito")).toBe("TARJETA");
    expect(
      detectarSeleccionMetodoPagoBoton("En la tarjeta escribe Feliz cumpleaños mamá")
    ).toBeNull();

    // 5) Resumen ejecutivo al reanudar IA tras pausa humana (incluye mensaje pendiente del cliente)
    const resumen = construirResumenEstadoChatParaReanudacion({
      remitenteNombre: "Familia TG",
      datosVenta: {
        producto: "Corona (L)",
        precioProducto: 70,
        fechaEntrega: "2026-12-09",
        franjaHora: "B) 13:00 - 17:00",
      },
      mensajes: [
        {
          origen: "ASESORA_HUMANA",
          contenido: "Con gusto le ayudo con la Corona (L) para hoy.",
          creadoEn: "2026-12-09T18:42:00.000Z",
        },
        {
          origen: "CLIENTE",
          contenido: "Perfecto, ¿me pasa el link de tarjeta?",
          creadoEn: "2026-12-09T18:45:00.000Z",
        },
      ],
    });
    expect(resumen.productoDetectado).toBe("Corona (L)");
    expect(resumen.totalEstimadoUsd).toBe(70);
    expect(resumen.hayMensajePendienteCliente).toBe(true);
    expect(resumen.ultimoMensajeCliente).toContain("link de tarjeta");
    expect(resumen.faltantesCierre).toContain("Ubicación");
    expect(resumen.resumenEjecutivo).toContain("Corona (L)");
    expect(resumen.contextoParaAria).toContain("CONTEXTO DE REANUDACIÓN TRAS PAUSA HUMANA");

    // 6) Respuestas rápidas operativas editables (/SolicitarPago, /FechaEntrega, /HorarioEntrega, /QuienRecibe) + estado de pago
    expect(detectarPagoYaSolicitadoEnChat({}, [])).toBe("PENDIENTE");
    expect(
      detectarPagoYaSolicitadoEnChat({}, [
        {
          origen: "ASESORA_HUMANA",
          contenido: "Para agendar su pedido se requiere la confirmación de pago ( $30 ) y los datos de entrega 🙏😇",
        },
      ])
    ).toBe("SOLICITADO");
    expect(detectarPagoYaSolicitadoEnChat({ estadoCobro: "PAGADO" }, [])).toBe("PAGADO");

    const rPago = resolverRespuestaRapidaPorAtajo("/SolicitarPago", []);
    expect(rPago?.atajo).toBe("/SolicitarPago");
    expect(interpolarRespuestaRapida(rPago!.contenido, { total: 30 })).toBe(
      "Para agendar su pedido se requiere la confirmación de pago ( $30 ) y los datos de entrega 🙏😇"
    );
    expect(resolverRespuestaRapidaPorAtajo("/RecordarPago", [])?.contenido).toBe(
      "Quedo pendiente de la confirmación del pago para agendar su pedido 😊"
    );
    expect(resolverRespuestaRapidaPorAtajo("/FechaEntrega", [])?.contenido).toContain(
      "[BOTONES: Hoy | Deseo Reservar]"
    );
    expect(resolverRespuestaRapidaPorAtajo("/HorarioEntrega", [])?.contenido).toContain(
      "9:00am a 1:00pm"
    );
    expect(resolverRespuestaRapidaPorAtajo("/QuienRecibe", [])?.contenido).toContain("quién recibe");

    // /ConfirmarDireccion bajo demanda presenta Sector, Calles y URL de ubicación
    const confDir = resolverRespuestaRapidaPorAtajo("/ConfirmarDireccion", []);
    expect(
      interpolarRespuestaRapida(confDir!.contenido, {
        sector: "Monteserrín / Iñaquito",
        direccion: "Camposanto Monteolivo, Av. Simón Bolívar",
        ubicacionUrl: "https://maps.app.goo.gl/LoTFSCP7ecWjNJsS6",
      })
    ).toBe(
      "Entonces el lugar de entrega es Monteserrín / Iñaquito: Camposanto Monteolivo, Av. Simón Bolívar y https://maps.app.goo.gl/LoTFSCP7ecWjNJsS6, ¿me confirma por favor? 📍"
    );

    // /QuienRecibe y /DatosTarjeta incluyen link de llenado online si existe pedido vinculado y lo omiten limpiamente si no
    const rRec = resolverRespuestaRapidaPorAtajo("/QuienRecibe", [])!;
    expect(
      interpolarRespuestaRapida(rRec.contenido, {
        linkDatos: "https://www.tinkay.net/tarjeta-editar/abc123",
      })
    ).toContain("https://www.tinkay.net/tarjeta-editar/abc123");
    expect(interpolarRespuestaRapida(rRec.contenido, { linkDatos: null })).not.toContain(
      "directamente aquí"
    );

    const rTarj = resolverRespuestaRapidaPorAtajo("/DatosTarjeta", [])!;
    expect(
      interpolarRespuestaRapida(rTarj.contenido, {
        linkDatos: "https://www.tinkay.net/tarjeta-editar/abc123",
      })
    ).toContain("https://www.tinkay.net/tarjeta-editar/abc123");
    expect(interpolarRespuestaRapida(rTarj.contenido, { linkDatos: null })).not.toContain(
      "directamente aquí"
    );

    // 7) Máquina de estados guiada (Fecha -> Hora -> Ubicación -> Confirmar y Pedir Pago -> Post-pago) + urgencia + alerta 5 min
    expect(detectarSolicitudHorarioEspecifico("Lo necesito urgente para ya mismo")).toBe(true);
    expect(detectarSolicitudHorarioEspecifico("Lo antes posible por favor")).toBe(true);

    const pasoFecha = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: { producto: "Corona (L)", precioProducto: 70 },
      ahora: new Date("2026-12-09T16:00:00.000Z"), // 11:00 AM Ecuador
    });
    expect(pasoFecha?.paso).toBe("PEDIR_FECHA");
    expect(pasoFecha?.mensaje).toContain("[BOTONES: Hoy | Deseo Reservar]");

    const pasoHora = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: { producto: "Corona (L)", precioProducto: 70, fechaEntrega: "2026-12-09" },
      ahora: new Date("2026-12-09T19:00:00.000Z"), // 14:00 Ecuador
    });
    expect(pasoHora?.paso).toBe("PEDIR_HORARIO");
    expect(pasoHora?.mensaje).toContain("1:00pm a 5:00pm");
    expect(pasoHora?.mensaje).not.toContain("9:00am a 1:00pm");

    const pasoUbic = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Corona (L)",
        precioProducto: 70,
        fechaEntrega: "2026-12-09",
        franjaHora: "B) 13:00 - 17:00",
      },
    });
    expect(pasoUbic?.paso).toBe("PEDIR_UBICACION");

    // Si el cliente elige Fecha y Horario ANTES de elegir producto, debe pedir Ubicación (NUNCA inventar envío gratuito ni pedir pago)
    const pasoSinProdTrasFecha = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "CONDOLENCIAS",
        fechaEntrega: "2026-12-10",
      },
      ahora: new Date("2026-12-10T19:16:00.000Z"), // 14:16 Ecuador
    });
    expect(pasoSinProdTrasFecha?.paso).toBe("PEDIR_HORARIO");
    expect(pasoSinProdTrasFecha?.mensaje).toContain("1:00pm a 5:00pm");

    const pasoSinProdTrasHora = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "CONDOLENCIAS",
        fechaEntrega: "2026-12-10",
        franjaHora: "B) 13:00 - 17:00",
      },
      ahora: new Date("2026-12-10T19:18:00.000Z"),
    });
    expect(pasoSinProdTrasHora?.paso).toBe("PEDIR_UBICACION");
    expect(pasoSinProdTrasHora?.mensaje).toContain("Jueves 10 de diciembre, entre 1:00pm y 5:00pm");
    expect(pasoSinProdTrasHora?.mensaje).toContain("Google Maps");
    expect(pasoSinProdTrasHora?.mensaje.toLowerCase()).not.toContain("escribirla");
    expect(pasoSinProdTrasHora?.mensaje.toLowerCase()).not.toContain("funeraria");
    expect(pasoSinProdTrasHora?.mensaje.toLowerCase()).not.toContain("gratuito");
    expect(pasoSinProdTrasHora?.mensaje.toLowerCase()).not.toContain("transferencia");

    // Si ya tiene fecha, horario y ubicación pero todavía NO eligió producto -> pide el producto (NO cobrar todavía)
    const pasoSinProdConUbic = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "CONDOLENCIAS",
        fechaEntrega: "2026-12-10",
        franjaHora: "B) 13:00 - 17:00",
        sector: "Monteolivo",
        costoEnvio: 1,
      },
    });
    expect(pasoSinProdConUbic?.paso).toBe("PEDIR_PRODUCTO");
    expect(pasoSinProdConUbic?.marcarPagoSolicitado).toBeUndefined();

    const pasoPago = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Corona (L)",
        precioProducto: 70,
        costoEnvio: 1,
        fechaEntrega: "2026-12-09",
        franjaHora: "B) 13:00 - 17:00",
        sector: "Camposanto Monteolivo",
      },
      ahora: new Date("2026-12-09T20:00:00.000Z"),
    });
    expect(pasoPago?.paso).toBe("CONFIRMAR_Y_PEDIR_PAGO");
    expect(pasoPago?.marcarPagoSolicitado).toBe(true);
    expect(pasoPago?.mensaje).toContain("*total $71*");
    expect(pasoPago?.mensaje).toContain("*Corona (L)*");
    expect(pasoPago?.mensaje).not.toContain("Confirmamos su pedido:");
    expect(pasoPago?.mensaje).not.toContain("• Entrega:");
    expect(pasoPago?.mensaje).toContain("[BOTONES: Vía Transferencia | Tarjeta Crédito]");

    // Nunca sobrescribir el nombre del producto con mensajes operativos de horarios o envío
    expect(
      extraerProductoYPrecioDeTexto("*😊💐No manejamos horarios fijos, sino rangos de horarios:⏳*")
    ).toBeNull();
    expect(
      extraerProductoYPrecioDeTexto("A la dirección indicada \"Monteolivo\", el costo de envío es de *$1*.")
    ).toBeNull();

    // Extraer producto y precio al pulsar "👆Comprar $25" sobre ficha de "Más información"
    expect(
      extraerProductoYPrecioDeTexto(
        "🌸 *Bouquet de Girasoles (Bouquet de Girasoles (Tarifa Estándar))* — *$25* Regala luz, alegría y distinción..."
      )
    ).toEqual({
      producto: "Bouquet de Girasoles",
      precioProducto: 25,
    });

    // Si el bot ya preguntó la fecha ([Hoy | Deseo Reservar]), detectar que no debe repetirla ("Listo 👍🏼")
    expect(
      ultimoMensajeBotYaPidioPaso(
        [
          "La tarjeta de dedicatoria no tiene costo adicional. ¿Para cuándo desea realizar su pedido? [BOTONES: Hoy | Deseo Reservar]",
        ],
        "PEDIR_FECHA"
      )
    ).toBe(true);
    expect(
      ultimoMensajeBotYaPidioPaso(["Le muestro algunas opciones disponibles."], "PEDIR_FECHA")
    ).toBe(false);

    // Saludo de retorno tras >= 3 horas de desconexión o cambio de fecha (ej. 9:10 PM -> 4:16 AM en Ecuador)
    const retornoMadrugada = evaluarSaludoRetornoPorInactividad({
      ultimoMensajeBotEn: "2026-12-10T02:10:04.022Z", // 21:10 del 9 dic Ecuador
      ahora: new Date("2026-12-10T09:16:21.000Z"), // 04:16 del 10 dic Ecuador
    });
    expect(retornoMadrugada.debeSaludarRetorno).toBe(true);
    expect(retornoMadrugada.cambioFecha).toBe(true);
    expect(retornoMadrugada.saludoCorto).toBe("Muy buenos días 😊");

    const mismoDiaReciente = evaluarSaludoRetornoPorInactividad({
      ultimoMensajeBotEn: "2026-12-10T15:00:00.000Z", // 10:00 Ecuador
      ahora: new Date("2026-12-10T15:45:00.000Z"), // 10:45 Ecuador (45 min)
    });
    expect(mismoDiaReciente.debeSaludarRetorno).toBe(false);

    const mismoDia4Horas = evaluarSaludoRetornoPorInactividad({
      ultimoMensajeBotEn: "2026-12-10T15:00:00.000Z", // 10:00 Ecuador
      ahora: new Date("2026-12-10T19:30:00.000Z"), // 14:30 Ecuador (4.5 h)
    });
    expect(mismoDia4Horas.debeSaludarRetorno).toBe(true);
    expect(mismoDia4Horas.saludoCorto).toBe("Muy buenas tardes 😊");

    // Clasificación automática de los 3 tipos de venta (Condolencias, Pedidos generales, Eventos) y flujo post-pago diferenciado
    expect(
      clasificarTipoVentaOmnicanal({
        datosVenta: { producto: "Corona (L)" },
      })
    ).toBe("CONDOLENCIAS");
    expect(
      clasificarTipoVentaOmnicanal({
        datosVenta: { producto: "Bouquet de Girasoles" },
        mensajes: [{ origen: "CLIENTE", contenido: "Hola, busco algo para cumpleaños" }],
      })
    ).toBe("FLORISTERIA_OCASIONES");
    expect(
      clasificarTipoVentaOmnicanal({
        datosVenta: { producto: "Arco floral y centros de mesa" },
        mensajes: [{ origen: "CLIENTE", contenido: "Necesito decoración para una boda en iglesia" }],
      })
    ).toBe("EVENTOS");

    // 1) Condolencias: post-pago pide datos de entrega DE FORMA INDIVIDUAL (1° persona fallecida -> 2° sala -> confirmado + link editable)
    const pasoPostPagoCond1 = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Corona (L)",
        estadoCobro: "PAGADO",
        urlTarjetaVirtual: "https://www.tinkay.net/tarjeta-editar/tok-cond-1",
      },
    });
    expect(pasoPostPagoCond1?.paso).toBe("PEDIR_RECEPTOR");
    expect(pasoPostPagoCond1?.mensaje).toContain("nombre de la persona fallecida");
    expect(pasoPostPagoCond1?.mensaje).not.toContain("sala");
    expect(pasoPostPagoCond1?.mensaje.toLowerCase()).not.toContain("tarjeta de dedicatoria");

    const pasoPostPagoCond2 = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Corona (L)",
        estadoCobro: "PAGADO",
        quienRecibe: "Juan Carlos Pérez",
        urlTarjetaVirtual: "https://www.tinkay.net/tarjeta-editar/tok-cond-1",
      },
    });
    expect(pasoPostPagoCond2?.paso).toBe("PEDIR_RECEPTOR");
    expect(pasoPostPagoCond2?.mensaje).toContain("número o nombre de la sala");

    const pasoPostPagoCondolenciasOk = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Corona (L)",
        estadoCobro: "PAGADO",
        salaServicio: "Sala 2",
        quienRecibe: "Juan Carlos Pérez",
        urlTarjetaVirtual: "https://www.tinkay.net/tarjeta-editar/tok-cond-1",
      },
    });
    expect(pasoPostPagoCondolenciasOk?.paso).toBe("CONFIRMAR_COORDINACION");
    expect(pasoPostPagoCondolenciasOk?.mensaje).toContain("/tarjeta-editar/tok-cond-1");

    // 2) Pedidos en general: post-pago pide de forma individual quién recibe -> confirmado + link editable
    const pasoPostPagoGeneral = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Bouquet de Girasoles",
        estadoCobro: "PAGADO",
        urlTarjetaVirtual: "https://www.tinkay.net/tarjeta-editar/tok-ded-1",
      },
    });
    expect(pasoPostPagoGeneral?.paso).toBe("PEDIR_RECEPTOR");
    expect(pasoPostPagoGeneral?.mensaje).toContain("persona que recibe");

    const pasoPostPagoGeneralOk = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Bouquet de Girasoles",
        estadoCobro: "PAGADO",
        quienRecibe: "María Pérez 0991112222",
        urlTarjetaVirtual: "https://www.tinkay.net/tarjeta-editar/tok-ded-1",
      },
    });
    expect(pasoPostPagoGeneralOk?.paso).toBe("CONFIRMAR_COORDINACION");
    expect(pasoPostPagoGeneralOk?.mensaje).toContain("/tarjeta-editar/tok-ded-1");

    // 3) Eventos: post-pago pide únicamente contacto para coordinar decoración (sin tarjeta de dedicatoria ni sala)
    const pasoPostPagoEvento = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "EVENTOS",
        producto: "Decoración floral de boda",
        estadoCobro: "PAGADO",
      },
    });
    expect(pasoPostPagoEvento?.paso).toBe("PEDIR_RECEPTOR");
    expect(pasoPostPagoEvento?.mensaje.toLowerCase()).toContain("coordinar la decoración");
    expect(pasoPostPagoEvento?.mensaje.toLowerCase()).not.toContain("tarjeta de dedicatoria");

    const pasoPostPagoEventoOk = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "EVENTOS",
        producto: "Decoración floral de boda",
        estadoCobro: "PAGADO",
        quienRecibe: "Ana López 0993334444",
      },
    });
    expect(pasoPostPagoEventoOk?.paso).toBe("CONFIRMAR_COORDINACION");

    // 4) Respuesta exacta para preguntas de tarjeta/mensaje + captura espontánea de datos de entrega y tarjeta
    expect(detectarPreguntaIncluirTarjeta("Listo.. y pide.os incluir una tarjeta")).toBe(true);
    expect(detectarPreguntaIncluirTarjeta("Me puede incluir una tarjeta con el mensaje de condolencias??")).toBe(true);
    expect(detectarPreguntaIncluirTarjeta("La tarjeta de dedicatoria tiene algún costo adicional?")).toBe(true);
    expect(detectarPreguntaIncluirTarjeta("Quiero pagar con tarjeta de crédito")).toBe(false);
    expect(detectarPreguntaIncluirTarjeta("En la tarjeta pon: Feliz aniversario mi amor")).toBe(false);

    expect(
      construirRespuestaIncluirTarjetaChat({ tipoVenta: "CONDOLENCIAS", estadoCobro: "COTIZANDO" })
    ).toBe(
      "Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. Le comparto un ejemplo:\nhttps://www.tinkay.net/tarjeta-ejemplo/condolencias"
    );
    expect(
      construirRespuestaIncluirTarjetaChat({ tipoVenta: "FLORISTERIA_OCASIONES", estadoCobro: "COTIZANDO" })
    ).toBe(
      "Claro que sí, todos nuestros arreglos incluyen una tarjeta impresa. Le comparto un ejemplo:\nhttps://www.tinkay.net/tarjeta-ejemplo/dedicatoria"
    );
    expect(
      construirRespuestaIncluirTarjetaChat({
        tipoVenta: "CONDOLENCIAS",
        estadoCobro: "PAGADO",
        urlTarjetaVirtual: "https://www.tinkay.net/tarjeta-editar/tok-real-99",
      })
    ).toContain("/tarjeta-editar/tok-real-99");

    // Captura espontánea (pre-pago o post-pago) sin haberlo solicitado
    expect(
      extraerDatosEntregaYTarjetaEspontaneos(
        "Es para el fallecido: Carlos Andrade en la sala 4. Mensaje de pesar: Que descanse en paz. Atte: Familia López"
      )
    ).toEqual({
      salaServicio: "Sala 4",
      quienRecibe: "Carlos Andrade",
      dedicatoriaTarjeta: "Que descanse en paz",
      firmaTarjeta: "Familia López",
    });

    // Respuesta directa a pregunta individual post-pago
    expect(
      extraerDatosEntregaYTarjetaEspontaneos("3", {
        yaPagado: true,
        ultimoMensajeBot:
          "¡Gracias! 🤍 Por favor indícanos el *número o nombre de la sala* donde se realiza la velación.",
      })
    ).toEqual({ salaServicio: "Sala 3" });

    // Bloque ARIA por tipo de venta
    expect(
      construirBloqueReglasTipoVentaParaAria({
        tipoVenta: "CONDOLENCIAS",
        estadoCobro: "PAGADO",
      })
    ).toContain("DE FORMA INDIVIDUAL");
    expect(
      construirBloqueReglasTipoVentaParaAria({
        tipoVenta: "CONDOLENCIAS",
        estadoCobro: "COTIZANDO",
      })
    ).toContain("PROHIBIDO pedir nombre de la persona fallecida");

    // Alerta 5 min sin pago
    const hace6Min = new Date(Date.now() - 6 * 60_000).toISOString();
    const alerta5m = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "BOT_ACTIVO",
      ultimoMensajeOrigen: "BOT_ARIA",
      ultimoMensajeEn: hace6Min,
      datosVenta: { estadoCobro: "PAGO_SOLICITADO", pagoSolicitadoEn: hace6Min },
    });
    expect(alerta5m.requiere).toBe(true);
    expect(alerta5m.tipo).toBe("PAGO_SIN_RESPUESTA_5MIN");

    // 8) Saludo simple sin intención -> NO volcar catálogo, preguntar en qué servir + logs ✅ + Más información NO fija compra + variaciones link
    expect(esSaludoSimpleSinIntencion("Hola")).toBe(true);
    expect(esSaludoSimpleSinIntencion("Buenas tardes!")).toBe(true);
    expect(esSaludoSimpleSinIntencion("Hola .. quiero información")).toBe(true);
    expect(esSaludoSimpleSinIntencion("Buenas noches, necesito info por favor")).toBe(true);
    expect(esSaludoSimpleSinIntencion("Hola quiero información de condolencias")).toBe(false);
    expect(esSaludoSimpleSinIntencion("Hola busco algo para un funeral")).toBe(false);
    expect(
      construirSaludoInicialSinIntencionEcuador(new Date("2026-12-10T20:00:00.000Z")) // 15:00 Ecuador
    ).toBe("¡Hola, buenas tardes! Soy Carolina de Tinkay Floristería en Quito. ¿En qué le puedo servir? ☺️");

    // Bloqueo de doble saludo / presentación repetida en turnos siguientes
    expect(
      eliminarSaludoRedundanteInicio(
        "¡Hola, buenas noches! Soy Carolina de Tinkay Floristería en Quito, le atiendo con gusto.\n\nPara funeral, le muestro opciones sobrias:"
      )
    ).toBe("Para funeral, le muestro opciones sobrias:");

    // "Quedo pendiente a cualquier consulta." del sistema no debe inflar participacion.mensajesIa
    const partChat = calcularParticipacionChatOmnicanal([
      { origen: "CLIENTE", creadoEn: "2026-12-11T01:07:41Z" },
      { origen: "BOT_ARIA", creadoEn: "2026-12-11T01:07:42Z", contenido: "¡Hola, buenas noches!" },
      { origen: "CLIENTE", creadoEn: "2026-12-11T01:08:08Z" },
      { origen: "BOT_ARIA", creadoEn: "2026-12-11T01:08:10Z", contenido: "Para funeral..." },
      {
        origen: "BOT_ARIA",
        creadoEn: "2026-12-11T01:08:44Z",
        contenido: "Quedo pendiente a cualquier consulta.",
        detalle: { origen_respuesta: "RESPUESTA_RAPIDA_SISTEMA" },
      },
    ]);
    expect(partChat.mensajesIa).toBe(2);
    expect(partChat.totalMensajesAtencion).toBe(2);

    expect(detectarIntencionExplicitaChat("Hola")).toBeNull();
    expect(detectarIntencionExplicitaChat("Tienes algo de condolencias")).toBe("CONDOLENCIAS");
    expect(detectarIntencionExplicitaChat("Decoración de boda en iglesia")).toBe("EVENTOS");
    expect(detectarIntencionExplicitaChat("Busco un bouquet de girasoles")).toBe("FLORISTERIA_OCASIONES");

    expect(
      construirLineasLogDatosPedido({
        anterior: {},
        parcial: {
          clasificacionPedido: "EVENTOS",
          franjaHora: "A) 09:00 - 13:00",
        },
        tipoVenta: "EVENTOS",
      })
    ).toEqual(["✅ Intención: Eventos", "✅ Hora: A) 09:00 - 13:00"]);

    expect(clienteSolicitaCambiarOCancelarArreglo("Ya no deseo ese arreglo quiero cambiar")).toBe(true);
    expect(clienteSolicitaCambiarOCancelarArreglo("Esa ya no cancelala")).toBe(true);
    expect(clienteSolicitaMasOpcionesCatalogo("Quiero más ejemplos de arreglos de condolencias")).toBe(true);
    expect(clienteSolicitaMasOpcionesCatalogo("Tienes algo de condolencias")).toBe(true);

    // Variaciones naturales del enlace web
    const v0 = construirFraseCatalogoWebVariada("https://www.tinkay.net/?buscar=condolencias", 0);
    const v1 = construirFraseCatalogoWebVariada("https://www.tinkay.net/?buscar=condolencias", 1);
    const v2 = construirFraseCatalogoWebVariada("https://www.tinkay.net/?buscar=condolencias", 2);
    expect(v0).not.toBe(v1);
    expect(v1).not.toBe(v2);

    // Pulsar "Más información" (info_prod::) NO debe fijar el producto como comprado en Campos de Venta
    const soloInfo = autoCompletarDatosVentaDesdeMensajes(
      {},
      [
        {
          id: "m-info-1",
          origen: "CLIENTE",
          contenido: "Más información",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENTREGADO",
          creadoEn: "2026-12-10T23:43:43.000Z",
          detalle: {
            button_reply_id: "info_prod::Arreglo Listo #2::25.00",
            respuesta_a: {
              texto: "Arreglo Listo #2, bouquet estilo coreano con girasoles, $25.00.",
              imagen_url: "https://cdn.test/listo2.jpg",
            },
          },
        },
      ]
    );
    expect(soloInfo.producto).toBeUndefined();

    // 9) Corte horario real Ecuador (20:34 EC no puede ofrecer "Hoy" ni los 3 rangos del día) + tono sobrio Condolencias
    const noche2034Ec = new Date("2026-12-11T01:34:00.000Z"); // 20:34 Quito del 2026-12-10
    expect(obtenerBotonesHorarioVigentesEcuador("2026-12-10", noche2034Ec, "CONDOLENCIAS")).toEqual([]);
    expect(obtenerBotonesHorarioVigentesEcuador("2026-12-11", noche2034Ec, "CONDOLENCIAS")).toEqual([
      "9:00am a 1:00pm",
      "1:00pm a 5:00pm",
      "5:00pm a 8:00pm",
    ]);

    const pasoFechaNocheCond = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "CONDOLENCIAS",
        producto: "Corona XL (Solo Rosas)",
        precioProducto: 120,
      },
      ahora: noche2034Ec,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(pasoFechaNocheCond?.paso).toBe("PEDIR_FECHA");
    expect(pasoFechaNocheCond?.mensaje).toContain("[BOTONES: Mañana | Otra fecha]");
    expect(pasoFechaNocheCond?.mensaje).not.toContain("Hoy");
    expect(pasoFechaNocheCond?.mensaje).not.toContain("😊");

    // Si por algún motivo llega fechaEntrega = hoy a las 20:34 -> redirige a Mañana | Otra fecha (NUNCA rangos vencidos)
    const pasoHoraHoyVencido = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "CONDOLENCIAS",
        producto: "Corona XL (Solo Rosas)",
        precioProducto: 120,
        fechaEntrega: "2026-12-10",
      },
      ahora: noche2034Ec,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(pasoHoraHoyVencido?.paso).toBe("PEDIR_FECHA");
    expect(pasoHoraHoyVencido?.mensaje).toContain("[BOTONES: Mañana | Otra fecha]");
    expect(pasoHoraHoyVencido?.mensaje).not.toContain("9:00am a 1:00pm");

    // Para mañana sí muestra los 3 rangos con encabezado sobrio para Condolencias
    const pasoHoraMananaCond = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        clasificacionPedido: "CONDOLENCIAS",
        producto: "Corona XL (Solo Rosas)",
        precioProducto: 120,
        fechaEntrega: "2026-12-11",
      },
      ahora: noche2034Ec,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(pasoHoraMananaCond?.paso).toBe("PEDIR_HORARIO");
    expect(pasoHoraMananaCond?.mensaje).toContain("*No manejamos horarios fijos, sino rangos de horarios:*");
    expect(pasoHoraMananaCond?.mensaje).toContain("[BOTONES: 9:00am a 1:00pm | 1:00pm a 5:00pm | 5:00pm a 8:00pm]");

    // A las 18:30 EC: cerrado para pedidos generales, pero abierto solo entrega inmediata para Condolencias
    const tarde1830Ec = new Date("2026-12-10T23:30:00.000Z"); // 18:30 Quito
    expect(evaluarDisponibilidadEntregaHoyEcuador(tarde1830Ec, "FLORISTERIA_OCASIONES").disponibleHoy).toBe(false);
    const disp1830Cond = evaluarDisponibilidadEntregaHoyEcuador(tarde1830Ec, "CONDOLENCIAS");
    expect(disp1830Cond.disponibleHoy).toBe(true);
    expect(disp1830Cond.soloInmediataCondolencias).toBe(true);

    // 10) Captura de dedicatoria con "póngale:", reglas anti-cobro cuando ya está PAGADO y catálogo inicial sin botones de horario
    expect(detectarPreguntaIncluirTarjeta("En la tarjeta póngale: nuestras sentidas condolencias")).toBe(false);
    const extTarjPongale = extraerDatosEntregaYTarjetaEspontaneos(
      "En la tarjeta póngale: nuestras sentidas condolencias",
      { tipoVenta: "CONDOLENCIAS", yaPagado: true }
    );
    expect(extTarjPongale.dedicatoriaTarjeta).toBe("nuestras sentidas condolencias");

    const reglasPagado = construirReglasHorariosYBotonesParaAria(noche2034Ec, "whatsapp", {
      yaPagado: true,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(reglasPagado).toContain("PROHIBIDO VOLVER A COBRAR");
    expect(reglasPagado).not.toContain("SOLICITA EL PAGO DE INMEDIATO");

    const reglasCatIni = construirReglasHorariosYBotonesParaAria(noche2034Ec, "whatsapp", {
      esCatalogoInicial: true,
      tipoVenta: "CONDOLENCIAS",
    });
    expect(reglasCatIni).toContain("REGLA DE CATÁLOGO INICIAL");
    expect(reglasCatIni).not.toContain("MENSAJE SIMPLE DE HORARIOS Y BOTONES");
  });
});

describe("filtrarRespuestasRapidasOmnicanal", () => {
  const muestras = [
    {
      id: "1",
      atajo: "/album-box-corazon",
      titulo: "Box Corazón",
      categoria: "Álbumes",
      contenido:
        "Le comparto algunos ejemplos de Box Corazón en el enlace 🔗 👉 https://photos.app.goo.gl/kALzL7U41T7qDKNaA",
    },
    {
      id: "2",
      atajo: "/album-exequiales-iess-35",
      titulo: "Exequiales IESS $35",
      categoria: "Álbumes",
      contenido:
        "Le comparto algunos ejemplos de Exequiales IESS $35 en el enlace 🔗 👉 https://photos.app.goo.gl/DVAJJV3sQtcdJyZB8",
    },
    {
      id: "3",
      atajo: "/album-cumpleanos-2",
      titulo: "Cumpleaños (2)",
      categoria: "Álbumes",
      contenido:
        "Le comparto algunos ejemplos de Cumpleaños (2) en el enlace 🔗 👉 https://photos.app.goo.gl/MTSCzXQGWQBVSuRq9",
    },
    {
      id: "4",
      atajo: "/ayuda",
      titulo: "Ayuda rápida",
      categoria: "Ventas",
      contenido: "Hola {{nombre}}, ¿cómo puedo ayudarte hoy?",
    },
  ];

  it("filtra sin distinguir tildes, slash inicial o múltiples palabras", () => {
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "/box corazon").map((r) => r.id)).toEqual(["1"]);
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "cumpleanos").map((r) => r.id)).toEqual(["3"]);
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "iess 35").map((r) => r.id)).toEqual(["2"]);
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "/").length).toBe(4);
  });

  it("respeta filtro por categoría tolerante a tildes y caso TODAS", () => {
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "", "Álbumes").length).toBe(3);
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "", "albumes").length).toBe(3);
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "ayuda", "Álbumes")).toEqual([]);
    expect(filtrarRespuestasRapidasOmnicanal(muestras, "", "TODAS").length).toBe(4);
  });
});

describe("extraerBotonUrlMensaje y esUserAgentBotPreview", () => {
  it("extrae botón CTA URL, respeta límite de 20 caracteres y limpia el texto", () => {
    const res = extraerBotonUrlMensaje(
      "Le comparto ejemplos 👇\n[BOTON_URL: Ver todos los ejemplos ahora | https://photos.app.goo.gl/abc123]"
    );
    expect(res.textoLimpio).toBe("Le comparto ejemplos 👇");
    expect(res.botonUrl).toEqual({
      texto: "Ver todos los ejempl",
      url: "https://photos.app.goo.gl/abc123",
    });

    const sinBoton = extraerBotonUrlMensaje("Mensaje normal sin enlace");
    expect(sinBoton.textoLimpio).toBe("Mensaje normal sin enlace");
    expect(sinBoton.botonUrl).toBeNull();

    const invalido = extraerBotonUrlMensaje("Hola [BOTON_URL: Ver | ftp://invalido]");
    expect(invalido.botonUrl).toBeNull();
  });

  it("distingue bots de previsualización frente a navegadores móviles reales", () => {
    expect(esUserAgentBotPreview("WhatsApp/2.23.20.0 A")).toBe(true);
    expect(esUserAgentBotPreview("facebookexternalhit/1.1")).toBe(true);
    expect(esUserAgentBotPreview("curl/8.4.0")).toBe(true);
    expect(esUserAgentBotPreview("")).toBe(true);
    expect(
      esUserAgentBotPreview(
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/128.0.0.0 Mobile Safari/537.36"
      )
    ).toBe(false);
    expect(
      esUserAgentBotPreview(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"
      )
    ).toBe(false);
  });
});

describe("priorización de Entrega Inmediata en taller para ARIA", () => {
  const muestraInmediata = [
    {
      nombre: "Abanico/Canasta L",
      precio: 33,
      descripcion: "Diseño monumental en abanico para ceremonias religiosas.",
      tiempoEntregaTexto: "1 a 2 horas",
      imagenUrl: "https://ejemplo.test/inmediata/abanico-l.jpg",
      stockDisponible: 1,
      activo: true,
      usos: ["condolencias"],
    },
    {
      nombre: "Abanico/Canasta XL",
      precio: 45,
      descripcion: "Abanico blanco XL para velación.",
      tiempoEntregaTexto: "1 a 2 horas",
      imagenUrl: "https://ejemplo.test/inmediata/abanico-xl.jpg",
      stockDisponible: 1,
      activo: true,
      usos: ["condolencias"],
    },
    {
      nombre: "Pedestal Floral (XXL)",
      precio: 50,
      descripcion: "Pedestal imponente con rosas blancas.",
      tiempoEntregaTexto: "1 a 2 horas",
      imagenUrl: "https://ejemplo.test/inmediata/pedestal-xxl.jpg",
      stockDisponible: 1,
      activo: true,
      usos: ["condolencias", "corporativo"],
    },
    {
      nombre: "Corona Extra (L)",
      precio: 65,
      descripcion: "Corona de condolencias.",
      tiempoEntregaTexto: "1 a 2 horas",
      imagenUrl: "https://ejemplo.test/inmediata/corona-l.jpg",
      stockDisponible: 1,
      activo: true,
      usos: ["condolencias"],
    },
    {
      nombre: "Bouquet de Girasoles Listo",
      precio: 25,
      descripcion: "Bouquet estilo coreano con girasoles frescos.",
      tiempoEntregaTexto: "1 a 2 horas",
      imagenUrl: "https://ejemplo.test/inmediata/girasoles.jpg",
      stockDisponible: 2,
      activo: true,
      usos: ["cumpleanos", "aniversario"],
    },
  ];

  it("prioriza máximo 3 arreglos de condolencias listos en taller y nunca mezcla girasoles", () => {
    const res = filtrarArreglosEntregaInmediataParaConsulta(muestraInmediata, {
      textoCliente: "Hola, busco algo para un funeral hoy",
      tipoVenta: "CONDOLENCIAS",
    });
    expect(res.length).toBe(3);
    expect(res.every((i) => i.usos?.includes("condolencias"))).toBe(true);
    expect(res.some((i) => i.nombre.includes("Girasoles"))).toBe(false);
  });

  it("no ofrece arreglos de condolencias cuando el cliente pide cumpleaños o girasoles", () => {
    const resGirasol = filtrarArreglosEntregaInmediataParaConsulta(muestraInmediata, {
      textoCliente: "Quiero un ramo de girasoles para cumpleaños",
      tipoVenta: "FLORISTERIA_OCASIONES",
    });
    expect(resGirasol.map((i) => i.nombre)).toEqual(["Bouquet de Girasoles Listo"]);

    const resTulipan = filtrarArreglosEntregaInmediataParaConsulta(muestraInmediata, {
      textoCliente: "Busco tulipanes para aniversario",
      tipoVenta: "FLORISTERIA_OCASIONES",
    });
    expect(resTulipan).toEqual([]);
  });

  it("excluye fotos ya mostradas y construye el bloque obligatorio con enlace al catálogo completo", () => {
    const restantes = filtrarArreglosEntregaInmediataParaConsulta(muestraInmediata, {
      textoCliente: "¿Tiene otra opción de condolencias?",
      tipoVenta: "CONDOLENCIAS",
      urlsYaEnviadas: [
        "https://ejemplo.test/inmediata/abanico-l.jpg",
        "https://ejemplo.test/inmediata/abanico-xl.jpg",
        "https://ejemplo.test/inmediata/pedestal-xxl.jpg",
      ],
    });
    expect(restantes.map((i) => i.nombre)).toEqual(["Corona Extra (L)"]);

    const bloque = construirBloquePrioridadEntregaInmediataParaAria({
      itemsCoincidentes: restantes,
      canal: "whatsapp",
      urlCatalogoCompletoPlantilla: "https://www.tinkay.net/?buscar=condolencias&wref=WA-TEST",
      tipoVenta: "CONDOLENCIAS",
      ahora: new Date("2026-12-09T15:00:00.000Z"), // 10:00 Ecuador
    });
    expect(bloque).toContain("PRIORIDAD OBLIGATORIA");
    expect(bloque).toContain("listos en nuestro taller y se entregan hoy mismo");
    expect(bloque).not.toContain("(listo en taller");
    expect(bloque).toContain("![Corona Extra (L)](https://ejemplo.test/inmediata/corona-l.jpg)");
    expect(bloque).toContain("*Corona Extra (L)* — $65.00");
    expect(bloque).toContain("sin modificar ni agregar filtros");
    expect(bloque).toContain("catálogo web");
    expect(bloque).toContain("¿Me podría indicar en dónde se realizarán los servicios funerarios?");

    // Frases de reactivación para condolencias NO incluyen "Hola 😊"
    const frasesCond = obtenerFrasesRetomarConversacionIa("CONDOLENCIAS");
    expect(frasesCond.every((f) => !f.mensaje.includes("Hola 😊"))).toBe(true);
    expect(frasesCond.some((f) => f.mensaje.includes("servicios funerarios"))).toBe(true);

    // Indicador de espera de respuesta del cliente
    expect(
      estaEsperandoRespuestaClienteChat({
        estadoAtencion: "BOT_ACTIVO",
        ultimoMensajeOrigen: "BOT_ARIA",
      })
    ).toBe(true);
    expect(
      estaEsperandoRespuestaClienteChat({
        estadoAtencion: "BOT_ACTIVO",
        ultimoMensajeOrigen: "CLIENTE",
      })
    ).toBe(false);
    expect(
      estaEsperandoRespuestaClienteChat({
        estadoAtencion: "CERRADO",
        ultimoMensajeOrigen: "BOT_ARIA",
      })
    ).toBe(false);
    expect(
      estaEsperandoRespuestaClienteChat(
        { estadoAtencion: "BOT_ACTIVO", ultimoMensajeOrigen: "BOT_ARIA" },
        [{ origen: "BOT_ARIA" }, { origen: "NOTA_INTERNA" }]
      )
    ).toBe(true);
    expect(
      estaEsperandoRespuestaClienteChat(
        { estadoAtencion: "BOT_ACTIVO", ultimoMensajeOrigen: "BOT_ARIA" },
        [{ origen: "BOT_ARIA" }, { origen: "CLIENTE" }, { origen: "NOTA_INTERNA" }]
      )
    ).toBe(false);
  });

  it("detecta preguntas sobre chatbot/IA (incluyendo errores tipográficos) y activa etiqueta visual de atención humana", () => {
    expect(detectarPreguntaSiEsBotOIA("Es un chatboot ?? Quiero hablar con un humano")).toBe(true);
    expect(detectarPreguntaSiEsBotOIA("¿Eres una IA?")).toBe(true);
    expect(detectarPreguntaSiEsBotOIA("es un bot?")).toBe(true);
    expect(detectarPreguntaSiEsBotOIA("¿Estoy hablando con un robot o inteligencia artificial?")).toBe(true);
    expect(detectarPreguntaSiEsBotOIA("¿Hablo con una persona real?")).toBe(true);
    expect(detectarPreguntaSiEsBotOIA("¿Son respuestas automáticas?")).toBe(true);

    // Negativos (sin falsos positivos)
    expect(detectarPreguntaSiEsBotOIA("Hola, busco rosas para hoy")).toBe(false);
    expect(detectarPreguntaSiEsBotOIA("¿Para qué día tienen disponible?")).toBe(false);
    expect(detectarPreguntaSiEsBotOIA("¿Podría enviarme fotos del arreglo?")).toBe(false);
    expect(detectarPreguntaSiEsBotOIA("Quiero incluir una botella de vino")).toBe(false);
    expect(detectarPreguntaSiEsBotOIA("El botón de comprar no abre")).toBe(false);

    expect(RESPUESTA_CONSULTA_BOT_O_IA).toContain("equipo de ventas con herramientas de automatización");
    expect(RESPUESTA_CONSULTA_BOT_O_IA).toContain("contacto telefónicamente");

    const alerta = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "ESCALADO_HUMANO",
      motivoEscalamiento: "Cliente preguntó si somos un chatbot/IA.",
      datosVenta: {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "CONSULTA_BOT_O_IA",
        alertaAtencionHumanaMotivo:
          "Cliente preguntó si somos chatbot/IA — se ofreció contacto telefónico.",
        alertaAtencionHumanaRevisada: false,
      },
    });
    expect(alerta.requiere).toBe(true);
    expect(alerta.tipo).toBe("CONSULTA_BOT_O_IA");
    expect(alerta.etiquetaCorta).toBe("📞 Bot/IA · Llamar");
  });

  it("detecta preguntas de servicio a domicilio, responde sin mencionar funeraria adjuntando la foto del auto acorde al tipo y exige identidad Carolina", () => {
    // Positivos
    expect(detectarPreguntaServicioDomicilio("Tiene servicio domicilio ?")).toBe(true);
    expect(detectarPreguntaServicioDomicilio("¿Hacen envíos a domicilio?")).toBe(true);
    expect(detectarPreguntaServicioDomicilio("¿Cuánto cuesta el envío?")).toBe(true);
    expect(detectarPreguntaServicioDomicilio("¿Tienen delivery?")).toBe(true);

    // Negativos
    expect(detectarPreguntaServicioDomicilio("¿Cómo puedo pagar con tarjeta?")).toBe(false);
    expect(detectarPreguntaServicioDomicilio("¿Dónde queda el local?")).toBe(false);
    expect(detectarPreguntaServicioDomicilio("https://www.google.com/maps?q=-0.18,-78.48")).toBe(false);

    // Arreglo general / Box -> auto con box de rosas + balloon
    const respGeneral = construirRespuestaServicioDomicilioChat({
      tipoVenta: "FLORISTERIA_OCASIONES",
    });
    expect(respGeneral.atajo).toBe("/Domicilio");
    expect(respGeneral.imagenUrl).toBe(
      "https://www.tinkay.net/img/entregas/auto-reparto-arreglos.jpg"
    );
    expect(respGeneral.texto.toLowerCase()).toContain("centro-norte");
    expect(respGeneral.texto.toLowerCase()).toContain("gratuito");
    expect(respGeneral.texto.toLowerCase()).toContain("ubicación de entrega");
    expect(respGeneral.texto.toLowerCase()).not.toContain("funeraria");

    // Condolencias -> auto con pedestal fúnebre, sin mencionar "funeraria"
    const respCond = construirRespuestaServicioDomicilioChat({
      tipoVenta: "CONDOLENCIAS",
    });
    expect(respCond.atajo).toBe("/DomicilioCondolencias");
    expect(respCond.imagenUrl).toBe(
      "https://www.tinkay.net/img/entregas/auto-reparto-condolencias.jpg"
    );
    expect(respCond.texto.toLowerCase()).toContain("centro-norte");
    expect(respCond.texto.toLowerCase()).toContain("gratuito");
    expect(respCond.texto.toLowerCase()).toContain("ubicación de entrega");
    expect(respCond.texto.toLowerCase()).not.toContain("funeraria");

    // Respeta ediciones guardadas en BD / Consola de Respuestas Rápidas
    const respCustom = construirRespuestaServicioDomicilioChat({
      tipoVenta: "FLORISTERIA_OCASIONES",
      respuestaGuardada: {
        contenido: "Texto personalizado de domicilio",
        imagenUrl: "https://cdn.tinkay.net/custom-van.jpg",
      },
    });
    expect(respCustom.texto).toBe("Texto personalizado de domicilio");
    expect(respCustom.imagenUrl).toBe("https://cdn.tinkay.net/custom-van.jpg");

    // Reglas dinámicas: sin "funeraria" y siempre con identidad Carolina
    const reglasWa = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-16T15:00:00.000Z"),
      "whatsapp"
    );
    expect(reglasWa.toLowerCase()).not.toContain("funeraria");
    expect(reglasWa).toContain("Carolina");

    const reglasWeb = construirReglasHorariosYBotonesParaAria(
      new Date("2026-12-16T15:00:00.000Z"),
      "web"
    );
    expect(reglasWeb).toContain("Carolina");
  });

  it("construye URL exacta del catálogo sin inventar filtros y limpia nombres en buttonId WhatsApp", () => {
    // Caso real cumpleaños: NO inventa `bouquet`, filtra únicamente `cumpleanos`
    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Necesito algo para cumpleaños",
        tipoVenta: "FLORISTERIA_OCASIONES",
        wref: "WA-1E9CF9",
      })
    ).toBe("https://www.tinkay.net/?buscar=cumpleanos&wref=WA-1E9CF9");

    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Busco girasoles para aniversario",
        tipoVenta: "FLORISTERIA_OCASIONES",
        wref: "WA-1E9CF9",
      })
    ).toBe("https://www.tinkay.net/?buscar=aniversario&wref=WA-1E9CF9");

    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Quiero un box de rosas rojas",
        tipoVenta: "FLORISTERIA_OCASIONES",
        wref: "WA-1E9CF9",
      })
    ).toBe("https://www.tinkay.net/?buscar=box&wref=WA-1E9CF9");

    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Necesito un arreglo de condolencias",
        tipoVenta: "CONDOLENCIAS",
        wref: "WA-1E9CF9",
      })
    ).toBe("https://www.tinkay.net/categoria/condolencias?wref=WA-1E9CF9");

    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Quiero una corona de condolencias",
        tipoVenta: "CONDOLENCIAS",
        wref: "WA-1E9CF9",
      })
    ).toBe("https://www.tinkay.net/?buscar=condolencias+corona&wref=WA-1E9CF9");

    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Necesito decoración para una boda",
        tipoVenta: "EVENTOS",
        wref: "WA-1E9CF9",
      })
    ).toBe("https://www.tinkay.net/?buscar=eventos+boda&wref=WA-1E9CF9");

    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Muéstrame opciones",
        tipoVenta: "FLORISTERIA_OCASIONES",
        wref: "WA-1E9CF9",
      })
    ).toBe("https://www.tinkay.net/categoria/arreglos-florales?wref=WA-1E9CF9");

    // Limpieza defensiva de `buttonId` heredado con descripción truncada
    expect(
      limpiarNombreProductoDesdeBoton(
        "Bouquet Coreano — Mediano (M), No requiere florero; incluye base y espuma floral para un fácil cuidado de tus "
      )
    ).toBe("Bouquet Coreano — Mediano (M)");
    expect(limpiarNombreProductoDesdeBoton("Box Floral (L)")).toBe("Box Floral (L)");
  });

  it("limpia 'Hola, deseo comprar:' del producto, infiere fecha 'hoy' al confirmar rango y muestra desglose natural al cobrar", () => {
    // 1. Retorno web: nunca debe contaminar `producto` con "Hola, deseo comprar: *"
    expect(
      extraerProductoYPrecioDeTexto("Hola, deseo comprar: *Bouquet Mix Floral* — $23 💐")
    ).toEqual({
      producto: "Bouquet Mix Floral",
      precioProducto: 23,
    });
    expect(limpiarNombreProductoConversacional("Hola, deseo comprar: *Bouquet Mix Floral")).toBe(
      "Bouquet Mix Floral"
    );

    // 2. Fluidez de fecha/horario: cliente pregunta "hasta el mediodía", bot confirma "entrega hoy"
    // y al pulsar "9:00am a 1:00pm" ya queda inferida la fecha de hoy (no vuelve a pedir fecha)
    const completadoHoy = autoCompletarDatosVentaDesdeMensajes(
      {
        producto: "Hola, deseo comprar: *Bouquet Mix Floral",
        precioProducto: 23,
      },
      [
        {
          id: "m1",
          origen: "CLIENTE",
          autorNombre: "Familia TG",
          contenido: "Lo tiene podemos entregar hasta el medio día ??",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENTREGADO",
          creadoEn: "2026-12-16T12:55:58.575Z",
        },
        {
          id: "m2",
          origen: "BOT_ARIA",
          autorNombre: "Carolina — Asesora Floral",
          contenido:
            "El Bouquet Mix Floral sí está disponible para entrega hoy hasta el mediodía, dentro del rango A (9:00am a 1:00pm).",
          tipoContenido: "TEXTO",
          estadoEntrega: "LEIDO",
          creadoEn: "2026-12-16T12:56:02.031Z",
        },
        {
          id: "m3",
          origen: "CLIENTE",
          autorNombre: "Familia TG",
          contenido: "9:00am a 1:00pm",
          tipoContenido: "TEXTO",
          estadoEntrega: "ENTREGADO",
          creadoEn: "2026-12-16T12:56:23.578Z",
        },
      ]
    );
    expect(completadoHoy.producto).toBe("Bouquet Mix Floral");
    expect(completadoHoy.franjaHora).toBe("A) 09:00 - 13:00");
    expect(completadoHoy.fechaEntrega).toBe("2026-12-16");

    // 3. Cobro natural con desglose claro y sin asteriscos rotos
    const pasoCobro = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Hola, deseo comprar: *Bouquet Mix Floral",
        precioProducto: 23,
        costoEnvio: 1.5,
        fechaEntrega: "2026-12-16",
        franjaHora: "A) 09:00 - 13:00",
        sector: "Toronto",
      },
      ahora: new Date("2026-12-16T12:57:21.000Z"),
    });
    expect(pasoCobro?.paso).toBe("CONFIRMAR_Y_PEDIR_PAGO");
    expect(pasoCobro?.mensaje).toContain(
      "Le confirmo su pedido: *Bouquet Mix Floral* para Toronto, el *miércoles 16 de diciembre entre 9:00 am y 1:00 pm*."
    );
    expect(pasoCobro?.mensaje).toContain("arreglo $23 + envío $1.50: *total $24.50*.");
    expect(pasoCobro?.mensaje).not.toContain("Hola, deseo comprar:");
    expect(pasoCobro?.mensaje).toContain("[BOTONES: Vía Transferencia | Tarjeta Crédito]");
  });

  it("en Facebook, Instagram y TikTok responde consultas simples con catálogo web + WhatsApp y escala repreguntas a humano", () => {
    expect(esCanalRedSocialOmnicanal("facebook")).toBe(true);
    expect(esCanalRedSocialOmnicanal("instagram")).toBe(true);
    expect(esCanalRedSocialOmnicanal("tiktok")).toBe(true);
    expect(esCanalRedSocialOmnicanal("whatsapp")).toBe(false);
    expect(esCanalRedSocialOmnicanal("web")).toBe(false);

    // 1. Ubicación en Instagram: responde conciso sin volcar fotos de catálogo, siempre con web + WhatsApp
    const rUbicacion = evaluarRespuestaSimpleRedSocial({
      canal: "instagram",
      texto: "¿Donde estan ubicados?",
      respuestasPreviasIa: 0,
      ahora: new Date("2026-12-16T15:00:00.000Z"),
    });
    expect(rUbicacion.accion).toBe("RESPONDER_SIMPLE");
    expect(rUbicacion.temasDetectados).toContain("UBICACION");
    expect(rUbicacion.respuesta).toContain("Av. De los Granados E14-619");
    expect(rUbicacion.respuesta).toContain("https://www.tinkay.net");
    expect(rUbicacion.respuesta).toContain("+593 99 292 2343");
    expect(rUbicacion.respuesta).toContain("https://wa.me/593992922343");
    expect(rUbicacion.respuesta).not.toContain("![");

    // 2. Consulta combinada (domicilio + tarjeta) en Facebook
    const rCombinada = evaluarRespuestaSimpleRedSocial({
      canal: "facebook",
      texto: "Hola, tienen servicio a domicilio y puedo pagar con tarjeta?",
      respuestasPreviasIa: 0,
      ahora: new Date("2026-12-16T15:00:00.000Z"),
    });
    expect(rCombinada.accion).toBe("RESPONDER_SIMPLE");
    expect(rCombinada.temasDetectados).toEqual(
      expect.arrayContaining(["DOMICILIO", "PAGO_TARJETA"])
    );
    expect(rCombinada.respuesta).toContain("servicio a domicilio");
    expect(rCombinada.respuesta).toContain("tarjeta de crédito o débito");
    expect(rCombinada.respuesta).toContain("https://www.tinkay.net");
    expect(rCombinada.respuesta).toContain("https://wa.me/593992922343");

    // 3. Si el cliente vuelve a consultar después de la 1ra respuesta automática -> escala silenciosamente a humano
    const rSeguimiento = evaluarRespuestaSimpleRedSocial({
      canal: "instagram",
      texto: "Cuanto cuesta el envio a Cumbaya?",
      respuestasPreviasIa: 1,
    });
    expect(rSeguimiento.accion).toBe("ESCALAR_HUMANO");
    expect(rSeguimiento.motivoEscalamiento).toContain("Instagram");

    // 4. Si envía foto o archivo en TikTok -> escala a humano
    const rFoto = evaluarRespuestaSimpleRedSocial({
      canal: "tiktok",
      texto: "",
      tieneAdjuntoVisual: true,
      respuestasPreviasIa: 0,
    });
    expect(rFoto.accion).toBe("ESCALAR_HUMANO");
    expect(rFoto.motivoEscalamiento).toContain("TikTok");

    // 5. Alerta visual en consola para tipo SEGUIMIENTO_RED_SOCIAL
    const alerta = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "ESCALADO_HUMANO",
      datosVenta: {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "SEGUIMIENTO_RED_SOCIAL",
        alertaAtencionHumanaMotivo: "Cliente realizó consulta adicional en Instagram",
        alertaAtencionHumanaRevisada: false,
      },
    });
    expect(alerta.requiere).toBe(true);
    expect(alerta.etiquetaCorta).toBe("📱 Red social");
  });

  it("detecta alerta de atención humana cuando el contacto escribió a más de un número WhatsApp", () => {
    const alertaMulti = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "EN_ATENCION_ASESORA",
      datosVenta: {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "MULTIPLES_LINEAS_WHATSAPP",
        alertaAtencionHumanaMotivo:
          "Este contacto escribió a 2 números de WhatsApp (Kleber, Nan) — coordinar entre asesoras para no duplicar la atención.",
        alertaAtencionHumanaRevisada: false,
      },
    });
    expect(alertaMulti.requiere).toBe(true);
    expect(alertaMulti.etiquetaCorta).toBe("📱 +1 WhatsApp");
    expect(alertaMulti.tipo).toBe("MULTIPLES_LINEAS_WHATSAPP");

    const alertaMultiRevisada = evaluarRequiereAtencionHumanaConversacion({
      estadoAtencion: "EN_ATENCION_ASESORA",
      datosVenta: {
        alertaAtencionHumana: true,
        alertaAtencionHumanaTipo: "MULTIPLES_LINEAS_WHATSAPP",
        alertaAtencionHumanaRevisada: true,
      },
    });
    expect(alertaMultiRevisada.requiere).toBe(false);
  });

  it("consolida ráfagas de mensajes cortos del cliente (>= 5s), detecta primer contacto pausado y reconoce 'Este' citando producto", () => {
    expect(DEBOUNCE_RAFAGA_CLIENTE_MS).toBeGreaterThanOrEqual(5000);

    // 1. Consolidar ráfaga fragmentada ("Saludos" -> "busco" -> "algo para un cumpleaños")
    const rafaga = consolidarRafagaMensajesCliente([
      { contenido: "Saludos" },
      { contenido: "busco" },
      { contenido: "busco" }, // duplicado consecutivo
      { contenido: "algo para un cumpleaños" },
    ]);
    expect(rafaga.cantidadMensajes).toBe(4);
    expect(rafaga.textoConsolidado).toBe("Saludos\nbusco\nalgo para un cumpleaños");

    // 2. Extraer ráfaga pendiente desde historial de chat que inició pausado (mensajesIaPrevios === 0)
    const pendPausado = extraerRafagaPendienteClienteDesdeMensajes([
      { origen: "CLIENTE", contenido: "Saludos" },
      { origen: "NOTA_INTERNA", contenido: "⚠️ Multi-WhatsApp" },
      { origen: "CLIENTE", contenido: "Busco algo para un cumpleaños" },
    ]);
    expect(pendPausado.hayPendiente).toBe(true);
    expect(pendPausado.mensajesIaPrevios).toBe(0);
    expect(pendPausado.cantidadMensajes).toBe(2);
    expect(pendPausado.textoConsolidado).toBe("Saludos\nBusco algo para un cumpleaños");

    // 3. Si el bot ya respondió después, NO hay pendiente (previene doble disparo al reanudar)
    const yaRespondido = extraerRafagaPendienteClienteDesdeMensajes([
      { origen: "CLIENTE", contenido: "Busco algo para funeral" },
      { origen: "BOT_ARIA", contenido: "Aquí tiene opciones..." },
    ]);
    expect(yaRespondido.hayPendiente).toBe(false);
    expect(yaRespondido.mensajesIaPrevios).toBe(1);

    // 4. Confirmaciones cortas citando foto de producto ("Este", "Esta", "Ese", "Quiero este")
    expect(esSeleccionProductoPorCitaCorta("Este")).toBe(true);
    expect(esSeleccionProductoPorCitaCorta("Esta!")).toBe(true);
    expect(esSeleccionProductoPorCitaCorta("ese")).toBe(true);
    expect(esSeleccionProductoPorCitaCorta("Quiero este")).toBe(true);
    expect(esSeleccionProductoPorCitaCorta("👆Comprar $50")).toBe(true);
    expect(esSeleccionProductoPorCitaCorta("¿Cuánto mide este arreglo?")).toBe(false);
  });

  it("despacha clientes con crédito sin pedir pago ni emitir botones de cobro en flujo guiado", () => {
    const pasoSinReceptor = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Box Floral (L)",
        precioProducto: 50,
        fechaEntrega: "2026-12-19",
        franjaHora: "A) 09:00 - 13:00",
        sector: "La Carolina",
        costoEnvio: 0,
      },
      esClienteCredito: true,
    });
    expect(pasoSinReceptor?.paso).toBe("PEDIR_RECEPTOR");
    expect(pasoSinReceptor?.marcarCreditoPendiente).toBe(true);
    expect(pasoSinReceptor?.marcarPagoSolicitado).toBeUndefined();
    expect(pasoSinReceptor?.mensaje).not.toContain("Vía Transferencia");

    const pasoListo = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Box Floral (L)",
        precioProducto: 50,
        fechaEntrega: "2026-12-19",
        franjaHora: "A) 09:00 - 13:00",
        sector: "La Carolina",
        costoEnvio: 0,
        quienRecibe: "María Pérez 0991234567",
      },
      esClienteCredito: true,
    });
    expect(pasoListo?.paso).toBe("CONFIRMAR_COORDINACION");
    expect(pasoListo?.marcarCreditoPendiente).toBe(true);
    expect(pasoListo?.mensaje).toContain("crédito");

    const pasoCondolenciasFallecido = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Pedestal Grande",
        precioProducto: 85,
        fechaEntrega: "2026-12-19",
        franjaHora: "A) 09:00 - 13:00",
        sector: "Camposanto Monteolivo",
        clasificacionPedido: "CONDOLENCIAS",
      },
      esClienteCredito: true,
    });
    expect(pasoCondolenciasFallecido?.paso).toBe("PEDIR_RECEPTOR");
    expect(pasoCondolenciasFallecido?.marcarCreditoPendiente).toBe(true);
    expect(pasoCondolenciasFallecido?.mensaje).toContain("persona fallecida");

    const pasoCondolenciasSala = resolverSiguientePasoFlujoGuiadoChat({
      datosVenta: {
        producto: "Pedestal Grande",
        precioProducto: 85,
        fechaEntrega: "2026-12-19",
        franjaHora: "A) 09:00 - 13:00",
        sector: "Camposanto Monteolivo",
        clasificacionPedido: "CONDOLENCIAS",
        quienRecibe: "Sr. Juan Pérez",
        estadoCobro: "CREDITO_PENDIENTE",
      },
      esClienteCredito: true,
    });
    expect(pasoCondolenciasSala?.paso).toBe("PEDIR_RECEPTOR");
    expect(pasoCondolenciasSala?.mensaje).toContain("sala");
  });

  it("detecta categoría Eventos ('Quiero decorar un evento'), bloquea Entrega Inmediata genérica y construye respuesta rápida /Eventos con imagen y catálogo", () => {
    // 1. Detección explícita y clasificación para frases reales de clientes
    expect(detectarIntencionExplicitaChat("Quiero decorar un evento")).toBe("EVENTOS");
    expect(detectarIntencionExplicitaChat("Hola\nQuiero decorar un evento")).toBe("EVENTOS");
    expect(detectarIntencionExplicitaChat("Necesito decoración floral para mi boda")).toBe("EVENTOS");
    expect(detectarIntencionExplicitaChat("Cotizar decoración de un bautizo")).toBe("EVENTOS");
    expect(detectarIntencionExplicitaChat("Arco floral y centros de mesa")).toBe("EVENTOS");
    expect(
      clasificarTipoVentaOmnicanal({
        mensajes: [
          { origen: "CLIENTE", contenido: "Hola" },
          { origen: "CLIENTE", contenido: "Quiero decorar un evento" },
        ],
      })
    ).toBe("EVENTOS");

    // Condolencias sigue teniendo prioridad sobre palabras genéricas
    expect(detectarIntencionExplicitaChat("Necesito algo para un funeral")).toBe("CONDOLENCIAS");

    // 2. URL de catálogo apunta a categoría Eventos (no arreglos-florales)
    expect(
      construirUrlCatalogoFiltradaPorConsulta({
        dominioWeb: "https://www.tinkay.net",
        textoCliente: "Quiero decorar un evento",
        wref: "WA-1373JK",
      })
    ).toBe("https://www.tinkay.net/categoria/eventos?wref=WA-1373JK");

    // 3. Nunca sugiere bouquets de Entrega Inmediata para solicitudes de Eventos
    const itemsInmediata = [
      {
        nombre: "Bouquet Coreano — Grande (L)",
        precio: 38,
        imagenUrl: "https://cdn.tinkay.net/bouquet-l.jpg",
        stockDisponible: 2,
        activo: true,
      },
      {
        nombre: "Orquídeas (2)",
        precio: 25,
        imagenUrl: "https://cdn.tinkay.net/orquideas.jpg",
        stockDisponible: 1,
        activo: true,
      },
    ];
    expect(
      filtrarArreglosEntregaInmediataParaConsulta(itemsInmediata, {
        textoCliente: "Quiero decorar un evento",
        tipoVenta: "EVENTOS",
      })
    ).toEqual([]);

    // 4. Respuesta rápida /Eventos con foto oficial, pregunta de tipo de evento y link con wref
    const saludo = construirSaludoPresentacionCarolinaEcuador(
      new Date("2026-12-19T17:23:00.000Z") // 12:23 Ecuador -> buenas tardes
    );
    expect(saludo).toContain("buenas tardes");
    expect(saludo).toContain("Carolina");

    const evResp = construirRespuestaIntroduccionEventosChat({
      dominioWeb: "https://www.tinkay.net",
      urlCatalogoEventos: "https://www.tinkay.net/categoria/eventos?wref=WA-1373JK",
      saludoInicial: saludo,
    });
    expect(evResp.atajo).toBe("/Eventos");
    expect(evResp.imagenUrl).toBe(
      "https://www.tinkay.net/img/eventos/decoracion-eventos-tinkay.jpg"
    );
    expect(evResp.texto).toContain("especialistas en decoración floral para eventos");
    expect(evResp.texto).toContain("¿Qué tipo de evento desea decorar?");
    expect(evResp.texto).toContain("https://www.tinkay.net/categoria/eventos?wref=WA-1373JK");
    expect(evResp.texto.toLowerCase()).toContain("armar su propia proforma");

    // 5. Evita repetir la introducción de Eventos una vez ya enviada
    expect(yaMostroIntroduccionEventosEnChat([])).toBe(false);
    expect(yaMostroIntroduccionEventosEnChat([evResp.texto])).toBe(true);

    // 6. Respeta personalización guardada en /Eventos y conserva wref
    const evCustom = construirRespuestaIntroduccionEventosChat({
      respuestaGuardada: {
        contenido:
          "Decoramos tu evento. Revisa https://www.tinkay.net/categoria/eventos y cuéntanos tu fecha.",
        imagenUrl: "https://cdn.tinkay.net/mi-foto-evento.jpg",
      },
      urlCatalogoEventos: "https://www.tinkay.net/categoria/eventos?wref=WA-XYZ",
    });
    expect(evCustom.texto).toContain("https://www.tinkay.net/categoria/eventos?wref=WA-XYZ");
    expect(evCustom.imagenUrl).toBe("https://cdn.tinkay.net/mi-foto-evento.jpg");
  });
});
