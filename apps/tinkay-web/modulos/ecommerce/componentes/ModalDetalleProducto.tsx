'use client';

import { BotonCompartirEnlace } from './BotonCompartirEnlace';
import React, { useRef, useState } from 'react';
import {
  TarjetaDedicatoriaDigitalInteractiva,
  calcularDescuentoColorOferta,
  calcularPrecioPorVolumen,
  capturarYPersistirAtribucionNavegador,
  combinarCaracteristicasConBeneficios,
  contarPalabrasMensajeCinta,
  crearCatalogoMensajesCintaPorDefecto,
  describirEscalaVolumen,
  dispararEventoPixelNavegador,
  esCintaDeCondolencias,
  esProductoExtraCinta,
  formatearComposicionCompletaCliente,
  formatearResumenPersonalizacionFloral,
  inferirTipoEnvoltorioPorColeccion,
  MAX_PALABRAS_CINTA_PERSONALIZADA,
  modoRequiereColoresRosas,
  obtenerCaracteristicasComposicionCliente,
  obtenerColoresOrquideasConInventario,
  obtenerColoresRosasConInventario,
  obtenerEstadoGirasolesInventario,
  obtenerEtiquetaTipoEnvoltorio,
  obtenerMaxColoresRosasParaModo,
  obtenerMensajesCintaPorTipo,
  obtenerModosFlorDisponibles,
  obtenerOpcionesColorEnvoltorio,
  resolverTipoEnvoltorioSeleccionable,
  obtenerResumenFloresReceta,
  resolverPersonalizacionFloralEfectiva,
  validarMensajeCintaPersonalizada,
  validarSeleccionPersonalizacionFloral,
  type ColorBasePapelId,
  type ModoFlorPersonalizacion,
  type SeleccionPersonalizacionFloral,
  type TipoEnvoltorioSeleccionado,
  avisoTemporadaParaColores,
  calcularTemporadaLineaPedido,
  coloresDeFoto,
  coloresDeSeleccionFloral,
  fechaCortaTemporada,
} from '@eco/comercio';
import { useCarrito } from '../contexto-carrito';
import { PRODUCTOS_TINKAY, FRASES_DEDICATORIAS } from '../datos-catalogo';
import {
  ProductoEcommerce,
  VarianteEcommerce,
  DedicatoriaArreglo,
  TipoTarjetaPedido,
} from '../tipos';
import { esProductoEntregaInmediata } from '../filtrado-catalogo';
import { obtenerNombreProductoIndividual } from './VitrinaCatalogoTinkay';
import {
  IconoWhatsappVector,
  abrirWhatsappTiendaConPuenteOmnicanal,
  comprarProductoRegresandoAWhatsapp,
  notificarVisitaProductoDesdeWhatsapp,
  useModoCompraWhatsapp,
} from '../puente-omnicanal-cliente';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  Sparkles,
  Truck,
  ShieldCheck,
  Plus,
  Minus,
  Gift,
  Sliders,
  Check,
  Eye,
  Link2,
  FileText,
  CreditCard,
  Heart,
  Palette,
  Camera,
  Images,
  ExternalLink,
  AlertTriangle,
  Clock,
  Tag,
  Bookmark,
  Zap,
} from 'lucide-react';

export function ModalDetalleProducto() {
  const {
    productoSeleccionadoModal,
    setProductoSeleccionadoModal,
    focoPersonalizacionModal,
    setFocoPersonalizacionModal,
    setDrawerAbierto,
    setCheckoutAbierto,
    agregarItem,
    agregarItemProforma,
    productos,
    obtenerEnlaceProducto,
    configTiendaCheckout,
    inventarioColores,
    reglasTemporada,
    entregaUnificada,
    esFavorito,
    obtenerMeGustaProducto,
    toggleFavorito,
  } = useCarrito();

  const modoWhatsapp = useModoCompraWhatsapp();
  const producto = productoSeleccionadoModal;
  const personalizacionRef = useRef<HTMLDivElement | null>(null);
  const dedicatoriaRef = useRef<HTMLDivElement | null>(null);
  const carruselExtrasRef = useRef<HTMLDivElement | null>(null);

  const [fotoActivaIndex, setFotoActivaIndex] = useState(0);
  const [cantidadModal, setCantidadModal] = useState<number>(1);
  const [modoCompraCombo, setModoCompraCombo] = useState<'set_completo' | 'personalizado'>('set_completo');
  const [seleccionCombo, setSeleccionCombo] = useState<
    Record<number, { sku: string; cantidad: number }>
  >({});
  const [varianteSeleccionada, setVarianteSeleccionada] = useState<VarianteEcommerce>(
    producto?.variantes[0] || {
      sku: '',
      nombre: '',
      pvp: 0,
      baseImponible: 0,
      tarifaIva: 0,
    }
  );

  React.useEffect(() => {
    if (producto && producto.variantes && producto.variantes.length > 0) {
      const varInicial =
        producto.variantes.find((v) => v.sku === producto.varianteInicialSku) ||
        producto.variantes[0]!;
      setVarianteSeleccionada(varInicial);
      setFotoActivaIndex(0);
      setCantidadModal(1);
      setModoCompraCombo('set_completo');

      if (producto.esCombo && Array.isArray(producto.comboComponentes)) {
        const catalogoRef = productos && productos.length > 0 ? productos : PRODUCTOS_TINKAY;
        const inicial: Record<number, { sku: string; cantidad: number }> = {};
        producto.comboComponentes.forEach((comp, idx) => {
          const prodHijo = catalogoRef.find(
            (item) =>
              item.proIdUuid === comp.producto_id ||
              item.id === comp.producto_id ||
              (comp.producto_slug && item.slug === comp.producto_slug)
          );
          const varDef =
            prodHijo?.variantes.find(
              (v) =>
                (comp.variante_id && v.varId === comp.variante_id) ||
                (comp.variante_sku && v.sku === comp.variante_sku)
            ) || prodHijo?.variantes[0];
          inicial[idx] = {
            sku: varDef?.sku || comp.variante_sku || '',
            cantidad: Math.max(1, comp.cantidad_base || 1),
          };
        });
        setSeleccionCombo(inicial);
      } else {
        setSeleccionCombo({});
      }

      setComplementosSeleccionados([]);
      setCantidadesExtras({});
      setRechazoExtras(false);
      setVerEjemploTarjeta(false);
      setIncluirDedicatoria(false);
      setDedicatoria({
        para: '',
        de: '',
        mensaje: '',
        musicaUrl: '',
        musicaTitulo: '',
        lyricsTexto: '',
      });

      // Reiniciar personalización floral según la configuración del producto
      const esRentaTmp = Boolean(
        producto.esRenta ||
          producto.tipoOferta?.toUpperCase().includes('RENTA') ||
          producto.tipoOferta?.toUpperCase().includes('ALQUILER')
      );
      const esEventoTmp = Boolean(
        !esRentaTmp &&
          !producto.esExtra &&
          !producto.esComplemento &&
          (producto.esEvento === true ||
            (producto.categoriaPrincipal || '').toLowerCase().includes('evento') ||
            (producto.categoriaNombre || '').toLowerCase().includes('evento') ||
            (producto.tipoOferta || '').toUpperCase() === 'SERVICIO')
      );
      const cfgPers = resolverPersonalizacionFloralEfectiva({
        configMaster: producto.personalizacionFloral,
        configVariante: varInicial.personalizacionFloral,
        modoVariante: varInicial.personalizacionFloralModo,
        habilitadaPorDefecto:
          !esRentaTmp && !esEventoTmp && !producto.esExtra && !producto.esComplemento,
        tipoEnvoltorioPorDefecto: inferirTipoEnvoltorioPorColeccion({
          categoriaNombre: producto.categoriaNombre,
          categoriaSlug: producto.categoriaPrincipal,
          productoNombre: producto.nombre,
          productoSlug: producto.slug,
        }),
      });
      const modosDisp = obtenerModosFlorDisponibles(cfgPers);
      setMismosColoresFoto(true);
      setModoFloresSel(modosDisp[0]?.id ?? 'solo_rosas');
      setColoresRosasSel([]);
      setCantidadOrquideasSel(cfgPers.orquideasMin);
      setColorOrquideaSel(null);
      setColorBasePapelSel(null);
      const catCintaInit =
        configTiendaCheckout?.catalogoMensajesCinta || crearCatalogoMensajesCintaPorDefecto();
      const usaCintaCondInit = Boolean(
        cfgPers.incluyeCintaCondolencias === true ||
          (!cfgPers.incluyeCintaDedicatoria && cfgPers.incluyeTarjetaCondolencias === true)
      );
      const frasesInit = obtenerMensajesCintaPorTipo(
        catCintaInit,
        usaCintaCondInit ? 'condolencias' : 'dedicatoria'
      );
      setModoMensajeCinta('catalogo');
      setMensajeCintaCatalogo(frasesInit[0] || '');
      setMensajeCintaPersonalizada('');
      setMensajesCintaExtras({});
      setIndicacionesAdicionales('');
      setErrorPersonalizacion(null);
    }
  }, [producto, productos]);

  // Cuando el cliente hace clic en "Comprar" desde la tarjeta, enfocar suavemente la personalización floral
  React.useEffect(() => {
    if (!producto || !focoPersonalizacionModal) return;
    const timer = window.setTimeout(() => {
      if (personalizacionRef.current) {
        personalizacionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      setFocoPersonalizacionModal(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [producto, focoPersonalizacionModal, setFocoPersonalizacionModal]);

  React.useEffect(() => {
    if (!producto || !varianteSeleccionada?.sku) return;
    capturarYPersistirAtribucionNavegador('tinkay', {
      productoVistoSlug: producto.slug || producto.id,
      productoVistoNombre: producto.nombre,
      varianteSku: varianteSeleccionada.sku,
      precioVista: varianteSeleccionada.pvp,
    });
    dispararEventoPixelNavegador('ViewContent', {
      content_ids: [varianteSeleccionada.sku],
      contents: [
        {
          id: varianteSeleccionada.sku,
          quantity: 1,
          item_price: varianteSeleccionada.pvp,
          title: producto.nombre,
        },
      ],
      content_name: `${producto.nombre} — ${varianteSeleccionada.nombre}`,
      content_category: producto.categoriaNombre || producto.categoriaPrincipal,
      content_type: 'product',
      value: varianteSeleccionada.pvp,
      currency: 'USD',
    });
    notificarVisitaProductoDesdeWhatsapp({
      productoNombre: producto.nombre,
      productoSlug: producto.slug || producto.id,
      varianteNombre: varianteSeleccionada.nombre,
      pvp: varianteSeleccionada.pvp,
      urlPagina: obtenerEnlaceProducto(producto, varianteSeleccionada.sku),
    });
  }, [
    producto,
    varianteSeleccionada.sku,
    varianteSeleccionada.nombre,
    varianteSeleccionada.pvp,
    obtenerEnlaceProducto,
  ]);

  // Estado para la tarjeta de dedicatoria
  const [incluirDedicatoria, setIncluirDedicatoria] = useState(false);
  const [tipoTarjetaSel, setTipoTarjetaSel] = useState<TipoTarjetaPedido>('IMPRESA_Y_DIGITAL');
  const [tabEjemploTarjeta, setTabEjemploTarjeta] = useState<
    'IMPRESA' | 'DIGITAL' | 'CONDOLENCIAS'
  >('IMPRESA');
  const [dedicatoria, setDedicatoria] = useState<DedicatoriaArreglo>({
    para: '',
    de: '',
    mensaje: '',
    musicaUrl: '',
    musicaTitulo: '',
    lyricsTexto: '',
  });

  // Estado para personalización floral (colores de rosas, combinación de flores, orquídeas, base/papel e indicaciones)
  const [mismosColoresFoto, setMismosColoresFoto] = useState(true);
  const [modoFloresSel, setModoFloresSel] = useState<ModoFlorPersonalizacion>('solo_rosas');
  const [coloresRosasSel, setColoresRosasSel] = useState<string[]>([]);
  const [cantidadOrquideasSel, setCantidadOrquideasSel] = useState<number>(0);
  const [colorOrquideaSel, setColorOrquideaSel] = useState<string | null>(null);
  const [muestraColorModal, setMuestraColorModal] = useState<{
    tipo: 'rosa' | 'orquidea';
    clave: string;
    etiqueta: string;
    imagenUrl: string;
  } | null>(null);
  const [colorBasePapelSel, setColorBasePapelSel] = useState<ColorBasePapelId | null>(null);
  const [modoMensajeCinta, setModoMensajeCinta] = useState<'catalogo' | 'personalizada'>('catalogo');
  const [mensajeCintaCatalogo, setMensajeCintaCatalogo] = useState<string>('Feliz Cumpleaños');
  const [mensajeCintaPersonalizada, setMensajeCintaPersonalizada] = useState<string>('');
  const [indicacionesAdicionales, setIndicacionesAdicionales] = useState('');
  const [errorPersonalizacion, setErrorPersonalizacion] = useState<string | null>(null);

  // Estado para complementos rápidos seleccionados
  const [complementosSeleccionados, setComplementosSeleccionados] = useState<string[]>([]);
  // Unidades elegidas de extras que permiten varias (ej. bombones); los demás van de a 1.
  const [cantidadesExtras, setCantidadesExtras] = useState<Record<string, number>>({});
  const [rechazoExtras, setRechazoExtras] = useState(false);
  const [verEjemploTarjeta, setVerEjemploTarjeta] = useState(false);
  // Estado para variantes específicas elegidas de complementos (ej. color cinta)
  const [variantesExtrasElegidas, setVariantesExtrasElegidas] = useState<Record<string, VarianteEcommerce>>({});
  const [mensajesCintaExtras, setMensajesCintaExtras] = useState<
    Record<string, { modo: 'catalogo' | 'personalizada'; mensaje: string }>
  >({});
  // Estado para inspección en foto grande y detalles de un extra
  const [extraParaInspeccionar, setExtraParaInspeccionar] = useState<ProductoEcommerce | null>(null);
  const [varianteExtraInspeccion, setVarianteExtraInspeccion] = useState<VarianteEcommerce | null>(null);
  const [fotoExtraActivaIdx, setFotoExtraActivaIdx] = useState(0);
  const [modoCintaExtraInspeccion, setModoCintaExtraInspeccion] = useState<'catalogo' | 'personalizada'>('catalogo');
  const [mensajeCintaExtraCatalogo, setMensajeCintaExtraCatalogo] = useState<string>('');
  const [mensajeCintaExtraPersonalizada, setMensajeCintaExtraPersonalizada] = useState<string>('');
  const [errorCintaExtraInspeccion, setErrorCintaExtraInspeccion] = useState<string | null>(null);

  // Detectar si el producto actual es de Renta de Mobiliario / Alquiler para Eventos
  const esProductoRenta = Boolean(
    producto?.esRenta ||
    producto?.tipoOferta?.toUpperCase().includes('RENTA') ||
    producto?.tipoOferta?.toUpperCase().includes('ALQUILER') ||
    (producto?.etiquetas || []).some(
      (e: string) => e.toLowerCase().includes('renta') || e.toLowerCase().includes('alquiler')
    )
  );

  // Detectar si el producto actual pertenece a Eventos y Ceremonias (flujo de Proforma)
  const esProductoEvento = React.useMemo(() => {
    if (!producto || esProductoRenta || producto.esExtra || producto.esComplemento) return false;
    const catPrincipal = (producto.categoriaPrincipal || '').toLowerCase();
    const catNombre = (producto.categoriaNombre || '').toLowerCase();
    const tipoOferta = (producto.tipoOferta || '').toUpperCase();
    return (
      producto.esEvento === true ||
      catPrincipal.includes('evento') ||
      catNombre.includes('evento') ||
      catNombre.includes('ceremonia') ||
      tipoOferta === 'SERVICIO'
    );
  }, [producto, esProductoRenta]);

  // Detectar si el producto actual es de Condolencias & Funerarios
  const esProductoCondolencias = React.useMemo(() => {
    if (!producto || esProductoRenta || esProductoEvento) return false;
    const catPrincipal = (producto.categoriaPrincipal || '').toLowerCase();
    const catNombre = (producto.categoriaNombre || '').toLowerCase();
    const secundarias = (producto.categoriasSecundarias || []).map((s: string) => s.toLowerCase());
    const etiquetas = (producto.etiquetas || []).map((e: string) => e.toLowerCase());
    const usos = (producto.usos || []).map((u: string) => u.toLowerCase());
    const nombre = (producto.nombre || '').toLowerCase();

    return (
      producto.esCondolencias === true ||
      catPrincipal.includes('condol') ||
      catNombre.includes('condol') ||
      secundarias.some((s: string) => s.includes('condol')) ||
      nombre.includes('abanico') ||
      nombre.includes('condolencia') ||
      nombre.includes('pésame') ||
      usos.some((u: string) => u.includes('condol') || u.includes('duelo') || u.includes('pesame')) ||
      etiquetas.some((e: string) => e.includes('condol') || e.includes('duelo') || e.includes('fúnebre') || e.includes('funebre'))
    );
  }, [producto, esProductoRenta, esProductoEvento]);

  // Helper para verificar si un producto Extra tiene uso "Condolencias"
  const tieneUsoCondolencias = (extra: ProductoEcommerce) => {
    const usos = (extra.usos || []).map((u: string) => u.toLowerCase());
    const nombre = (extra.nombre || '').toLowerCase();
    const slug = (extra.slug || '').toLowerCase();
    const catPrincipal = (extra.categoriaPrincipal || '').toLowerCase();
    const catNombre = (extra.categoriaNombre || '').toLowerCase();
    const etiquetas = (extra.etiquetas || []).map((e: string) => e.toLowerCase());

    return (
      usos.some((u: string) => u.includes('condol') || u.includes('duelo') || u.includes('pesame')) ||
      nombre.includes('condolencia') ||
      nombre.includes('pésame') ||
      nombre.includes('cinta') ||
      slug.includes('condol') ||
      slug.includes('cinta') ||
      catPrincipal.includes('condol') ||
      catNombre.includes('condol') ||
      etiquetas.some((e: string) => e.includes('condol') || e.includes('duelo') || e.includes('fúnebre'))
    );
  };

  const configPersonalizacionFloral = React.useMemo(() => {
    if (!producto) return null;
    const habilitadaDef =
      !esProductoRenta && !esProductoEvento && !producto.esExtra && !producto.esComplemento;
    return resolverPersonalizacionFloralEfectiva({
      configMaster: producto.personalizacionFloral,
      configVariante: varianteSeleccionada.personalizacionFloral,
      modoVariante: varianteSeleccionada.personalizacionFloralModo,
      habilitadaPorDefecto: habilitadaDef,
      esCondolenciasPorDefecto: esProductoCondolencias,
      tipoEnvoltorioPorDefecto: inferirTipoEnvoltorioPorColeccion({
        categoriaNombre: producto.categoriaNombre,
        categoriaSlug: producto.categoriaPrincipal,
        productoNombre: producto.nombre,
        productoSlug: producto.slug,
      }),
    });
  }, [producto, varianteSeleccionada, esProductoRenta, esProductoEvento, esProductoCondolencias]);

  const permiteTarjetaCondolencias = Boolean(
    !esProductoRenta &&
      !esProductoEvento &&
      (configPersonalizacionFloral
        ? configPersonalizacionFloral.incluyeTarjetaCondolencias === true
        : esProductoCondolencias)
  );
  const permiteTarjetaImpresa = Boolean(
    !esProductoRenta &&
      !esProductoEvento &&
      !permiteTarjetaCondolencias &&
      (configPersonalizacionFloral
        ? configPersonalizacionFloral.incluyeTarjetaImpresa !== false
        : !esProductoCondolencias)
  );
  const permiteTarjetaDigital = Boolean(
    !esProductoRenta &&
      !esProductoEvento &&
      !permiteTarjetaCondolencias &&
      configPersonalizacionFloral?.incluyeTarjetaDigital === true
  );
  const esTarjetaCondolenciasActiva = permiteTarjetaCondolencias;
  const tieneAlgunaTarjeta = Boolean(
    !esProductoRenta &&
      !esProductoEvento &&
      (permiteTarjetaCondolencias || permiteTarjetaImpresa || permiteTarjetaDigital)
  );
  // Si el cliente viene desde un chat de WhatsApp, la tarjeta se coordina en el chat (enlace de
  // edición después del pago): en el detalle no se muestra nada de la tarjeta.
  const mostrarTarjetaEnDetalle = tieneAlgunaTarjeta && !modoWhatsapp.activo;

  // Filtrar productos de sugerencias/complementos según la modalidad (Renta vs Venta floral estándar)
  const productosComplementos = React.useMemo(() => {
    if (!producto || producto.esComplemento || producto.esExtra) return [];

    const catalogo = productos && productos.length > 0 ? productos : PRODUCTOS_TINKAY;

    // REGLA ESTRICTA: Para la modalidad de renta, ÚNICAMENTE sugerir otros artículos de renta, NADA de extras.
    if (esProductoRenta) {
      return catalogo.filter((p) => {
        // Excluir el mismo producto que se está visualizando
        if (
          p.id === producto.id ||
          (producto.proIdUuid && p.proIdUuid === producto.proIdUuid) ||
          (producto.slug && p.slug === producto.slug)
        ) {
          return false;
        }

        // Cero extras ni complementos florales (sin cintas, chocolates, peluches, etc.)
        if (p.esExtra || p.esComplemento) return false;
        const catPrincipal = (p.categoriaPrincipal || '').toLowerCase();
        const catNombre = (p.categoriaNombre || '').toLowerCase();
        if (catPrincipal.includes('extra') || catNombre.includes('extra')) return false;

        // Únicamente productos en modalidad Renta
        const esRentaItem = Boolean(
          p.esRenta === true ||
          p.tipoOferta?.toUpperCase().includes('RENTA') ||
          p.tipoOferta?.toUpperCase().includes('ALQUILER') ||
          (p.etiquetas || []).some(
            (e: string) => e.toLowerCase().includes('renta') || e.toLowerCase().includes('alquiler')
          )
        );

        return esRentaItem;
      });
    }

    // REGLA ESTRICTA EVENTOS: Para productos de eventos, ÚNICAMENTE sugerir otros productos de eventos (cero extras, cero cintas funerarias, cero renta).
    if (esProductoEvento) {
      return catalogo.filter((p) => {
        if (
          p.id === producto.id ||
          (producto.proIdUuid && p.proIdUuid === producto.proIdUuid) ||
          (producto.slug && p.slug === producto.slug)
        ) {
          return false;
        }
        if (p.esExtra || p.esComplemento) return false;
        const catPrincipal = (p.categoriaPrincipal || '').toLowerCase();
        const catNombre = (p.categoriaNombre || '').toLowerCase();
        if (catPrincipal.includes('extra') || catNombre.includes('extra')) return false;

        const esRentaItem = Boolean(
          p.esRenta === true ||
            p.tipoOferta?.toUpperCase().includes('RENTA') ||
            p.tipoOferta?.toUpperCase().includes('ALQUILER') ||
            (p.etiquetas || []).some(
              (e: string) => e.toLowerCase().includes('renta') || e.toLowerCase().includes('alquiler')
            )
        );
        if (esRentaItem) return false;

        const esEventoItem = Boolean(
          p.esEvento === true ||
            catPrincipal.includes('evento') ||
            catNombre.includes('evento') ||
            catNombre.includes('ceremonia') ||
            (p.tipoOferta || '').toUpperCase() === 'SERVICIO'
        );
        return esEventoItem;
      });
    }

    // Modalidad venta floral estándar:
    const modoExtras = configPersonalizacionFloral?.extrasModo || 'automatico';
    if (modoExtras === 'ninguno') {
      return [];
    }

    const extras = catalogo.filter((p) => {
      // Excluir artículos de renta del listado de extras florales
      const esRentaItem = Boolean(
        p.esRenta === true ||
        p.tipoOferta?.toUpperCase().includes('RENTA') ||
        p.tipoOferta?.toUpperCase().includes('ALQUILER')
      );
      if (esRentaItem) return false;

      const catPrincipal = (p.categoriaPrincipal || '').toLowerCase();
      const catNombre = (p.categoriaNombre || '').toLowerCase();
      return (
        p.esExtra === true ||
        p.esComplemento === true ||
        catPrincipal.includes('extra') ||
        catNombre.includes('extra')
      );
    });

    if (modoExtras === 'seleccionados') {
      const idsPermitidos = configPersonalizacionFloral?.extrasDisponiblesIds || [];
      if (idsPermitidos.length === 0) return [];
      return extras.filter(
        (extra) =>
          idsPermitidos.includes(extra.id) ||
          (extra.proIdUuid ? idsPermitidos.includes(extra.proIdUuid) : false) ||
          (extra.slug ? idsPermitidos.includes(extra.slug) : false)
      );
    }

    const catProdSlug = (producto.categoriaPrincipal || '').trim().toLowerCase();
    const catProdNombre = (producto.categoriaNombre || '').trim().toLowerCase();
    const coincideCategoriaExtra = (extra: ProductoEcommerce): boolean => {
      const lista = extra.categoriasExtraVisibles;
      if (!lista || lista.length === 0) return true;
      return lista.some((raw) => {
        const key = raw.trim().toLowerCase();
        if (!key) return false;
        return (
          (catProdSlug && key === catProdSlug) ||
          (catProdNombre && key === catProdNombre) ||
          (producto.categoriaNombre ? key === producto.categoriaNombre.toLowerCase().replace(/\s+/g, '-') : false)
        );
      });
    };

    const extrasConCategoria = extras.filter((extra) => {
      const lista = extra.categoriasExtraVisibles;
      if (lista && lista.length > 0) {
        return coincideCategoriaExtra(extra);
      }
      if (esProductoCondolencias) {
        // Condolencias & Funerarios: presenta Extras con uso "Condolencias"
        return tieneUsoCondolencias(extra);
      }
      // Resto de productos: presenta Extras con uso DIFERENTE de "Condolencias"
      return !tieneUsoCondolencias(extra);
    });

    return extrasConCategoria;
  }, [
    producto,
    esProductoRenta,
    esProductoEvento,
    esProductoCondolencias,
    productos,
    configPersonalizacionFloral?.extrasModo,
    configPersonalizacionFloral?.extrasDisponiblesIds,
  ]);

  const toggleComplemento = (id: string) => {
    const yaSeleccionado = complementosSeleccionados.includes(id);
    if (!yaSeleccionado) {
      const compObj = productosComplementos.find((p) => p.id === id);
      if (
        compObj &&
        esProductoExtraCinta({ nombre: compObj.nombre, slug: compObj.slug }) &&
        !mensajesCintaExtras[id]
      ) {
        abrirInspeccionExtra(compObj);
        return;
      }
    }
    setComplementosSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  /** Unidades de un extra: 1, salvo los configurados con varias unidades (empiezan en la sugerida). */
  const cantidadDeExtra = (comp: ProductoEcommerce | null | undefined): number => {
    if (!comp?.extraCantidad?.multiple) return 1;
    const elegida = cantidadesExtras[comp.id] ?? comp.extraCantidad.sugerida ?? 3;
    return Math.max(1, Math.min(50, Math.floor(elegida)));
  };
  const cambiarCantidadExtra = (comp: ProductoEcommerce, delta: number) => {
    const nueva = Math.max(1, Math.min(50, cantidadDeExtra(comp) + delta));
    setCantidadesExtras((prev) => ({ ...prev, [comp.id]: nueva }));
  };
  /** Subtotal de un extra con su cantidad (aplica precio por volumen si la variante lo tiene). */
  const subtotalExtra = (varC: VarianteEcommerce | null | undefined, cantidad: number): number => {
    if (!varC) return 0;
    if (cantidad <= 1) return varC.pvp;
    return calcularPrecioPorVolumen({
      pvpUnitarioNominal: varC.pvpNominalSinVolumen ?? varC.pvp,
      tarifaIvaPorcentaje: varC.tarifaIva,
      cantidad,
      escalas: varC.escalasVolumen,
    }).subtotalLineaFinal;
  };
  const estiloBotonCantidadExtra: React.CSSProperties = {
    width: '26px',
    height: '26px',
    borderRadius: '999px',
    border: '1px solid #E4E4E7',
    background: '#FFFFFF',
    color: '#27272A',
    fontSize: '1rem',
    fontWeight: 700,
    lineHeight: 1,
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
  };

  const obtenerFotosExtraInspeccion = (extra: ProductoEcommerce): string[] => {
    const fotosVar = (extra.variantes || []).flatMap((v) => {
      const lista: string[] = [];
      if (v.foto) lista.push(v.foto);
      if (Array.isArray(v.fotos)) lista.push(...v.fotos);
      return lista;
    });
    return Array.from(
      new Set(
        [
          ...(extra.fotos || []),
          ...(extra.fotosModal || []),
          ...fotosVar,
        ]
          .map((u) => String(u || '').trim())
          .filter(Boolean)
      )
    );
  };

  const abrirInspeccionExtra = (extra: ProductoEcommerce, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setExtraParaInspeccionar(extra);
    const elegidaPrevia = variantesExtrasElegidas[extra.id];
    const def = elegidaPrevia || obtenerVarianteComplemento(extra) || extra.variantes[0] || null;
    setVarianteExtraInspeccion(def);
    const fotosUnificadas = obtenerFotosExtraInspeccion(extra);
    const fotoPreferida = def?.foto || def?.fotos?.[0] || '';
    const idxPreferido = fotoPreferida ? fotosUnificadas.indexOf(fotoPreferida) : -1;
    setFotoExtraActivaIdx(idxPreferido >= 0 ? idxPreferido : 0);
    setErrorCintaExtraInspeccion(null);

    if (esProductoExtraCinta({ nombre: extra.nombre, slug: extra.slug })) {
      const esCondExtra = esCintaDeCondolencias({
        nombre: extra.nombre,
        slug: extra.slug,
        esCondolencias: esProductoCondolencias || tieneUsoCondolencias(extra),
      });
      const catCinta =
        configTiendaCheckout?.catalogoMensajesCinta || crearCatalogoMensajesCintaPorDefecto();
      const frasesDisp = obtenerMensajesCintaPorTipo(
        catCinta,
        esCondExtra ? 'condolencias' : 'dedicatoria'
      );
      const guardado = mensajesCintaExtras[extra.id];
      if (guardado?.modo === 'personalizada') {
        setModoCintaExtraInspeccion('personalizada');
        setMensajeCintaExtraCatalogo(frasesDisp[0] || '');
        setMensajeCintaExtraPersonalizada(guardado.mensaje || '');
      } else {
        setModoCintaExtraInspeccion('catalogo');
        const inicial =
          guardado?.mensaje && frasesDisp.includes(guardado.mensaje)
            ? guardado.mensaje
            : frasesDisp[0] || '';
        setMensajeCintaExtraCatalogo(inicial);
        setMensajeCintaExtraPersonalizada('');
      }
    }
  };

  const cerrarInspeccionExtra = () => {
    setExtraParaInspeccionar(null);
    setErrorCintaExtraInspeccion(null);
  };

  const seleccionarVarianteExtraInspeccion = (v: VarianteEcommerce) => {
    setVarianteExtraInspeccion(v);
    if (extraParaInspeccionar) {
      setVariantesExtrasElegidas((prev) => ({ ...prev, [extraParaInspeccionar.id]: v }));
      const fotosUnificadas = obtenerFotosExtraInspeccion(extraParaInspeccionar);
      const candidato = v.foto || v.fotos?.[0] || '';
      if (candidato) {
        const fIdx = fotosUnificadas.indexOf(candidato);
        if (fIdx !== -1) setFotoExtraActivaIdx(fIdx);
      }
    }
  };

  const confirmarAgregarExtraDesdeInspeccion = (extra: ProductoEcommerce) => {
    if (esProductoExtraCinta({ nombre: extra.nombre, slug: extra.slug })) {
      if (modoCintaExtraInspeccion === 'personalizada') {
        const val = validarMensajeCintaPersonalizada(
          mensajeCintaExtraPersonalizada,
          MAX_PALABRAS_CINTA_PERSONALIZADA
        );
        if (!val.ok) {
          setErrorCintaExtraInspeccion(val.error);
          return;
        }
        setMensajesCintaExtras((prev) => ({
          ...prev,
          [extra.id]: { modo: 'personalizada', mensaje: val.mensajeLimpio },
        }));
      } else {
        const msgCat = mensajeCintaExtraCatalogo.trim();
        if (!msgCat) {
          setErrorCintaExtraInspeccion('Selecciona un mensaje para la cinta.');
          return;
        }
        setMensajesCintaExtras((prev) => ({
          ...prev,
          [extra.id]: { modo: 'catalogo', mensaje: msgCat },
        }));
      }
    }
    if (!complementosSeleccionados.includes(extra.id)) {
      setComplementosSeleccionados((prev) => [...prev, extra.id]);
    }
    if (varianteExtraInspeccion) {
      setVariantesExtrasElegidas((prev) => ({ ...prev, [extra.id]: varianteExtraInspeccion }));
    }
    cerrarInspeccionExtra();
  };

  const confirmarQuitarExtraDesdeInspeccion = (extra: ProductoEcommerce) => {
    setComplementosSeleccionados((prev) => prev.filter((id) => id !== extra.id));
    cerrarInspeccionExtra();
  };

  const aplicarFrase = (frase: string) => {
    setDedicatoria((prev) => ({ ...prev, mensaje: frase }));
  };

  const obtenerVarianteComplemento = (comp: ProductoEcommerce) => {
    return (
      comp.variantes.find((v: VarianteEcommerce) => v.nombre.toLowerCase().includes('cinta')) ||
      comp.variantes.find((v: VarianteEcommerce) => v.pvp > 0) ||
      comp.variantes[0]
    );
  };

  const nombreBaseProducto =
    producto?.nombreBase ||
    producto?.nombre.split(' — ')[0] ||
    producto?.nombre || '';

  const tituloModal =
    varianteSeleccionada?.nombre
      ? obtenerNombreProductoIndividual(nombreBaseProducto, varianteSeleccionada.nombre)
      : producto?.nombre || '';

  // Resolver elementos del Set / Combo Configurable (Hook de nivel superior)
  const componentesComboResueltos = React.useMemo(() => {
    if (!producto?.esCombo || !Array.isArray(producto.comboComponentes) || producto.comboComponentes.length === 0) {
      return [];
    }
    const catalogoRef = productos && productos.length > 0 ? productos : PRODUCTOS_TINKAY;

    return producto.comboComponentes
      .map((comp, idx) => {
        const prodHijo = catalogoRef.find(
          (item) =>
            item.proIdUuid === comp.producto_id ||
            item.id === comp.producto_id ||
            (comp.producto_slug && item.slug === comp.producto_slug)
        );
        if (!prodHijo || prodHijo.variantes.length === 0) return null;

        const varBaseSet =
          prodHijo.variantes.find(
            (v) =>
              (comp.variante_id && v.varId === comp.variante_id) ||
              (comp.variante_sku && v.sku === comp.variante_sku)
          ) || prodHijo.variantes[0]!;

        const selUsuario = seleccionCombo[idx];
        const varElegida =
          modoCompraCombo === 'personalizado' && selUsuario?.sku
            ? prodHijo.variantes.find((v) => v.sku === selUsuario.sku) || varBaseSet
            : varBaseSet;

        const cantidadElegida =
          modoCompraCombo === 'personalizado' && selUsuario !== undefined
            ? Math.max(0, selUsuario.cantidad)
            : Math.max(1, comp.cantidad_base);

        const pvpBaseSetUnit = varBaseSet.pvpNominalSinVolumen ?? varBaseSet.pvp;
        const subtotalBaseNominal = Number((pvpBaseSetUnit * comp.cantidad_base).toFixed(2));

        const calcPersonalizado = calcularPrecioPorVolumen({
          pvpUnitarioNominal: varElegida.pvpNominalSinVolumen ?? varElegida.pvp,
          tarifaIvaPorcentaje: varElegida.tarifaIva,
          cantidad: cantidadElegida,
          escalas: varElegida.escalasVolumen,
        });

        const miniatura =
          varElegida.foto ||
          varElegida.fotos?.[0] ||
          prodHijo.fotos[0] ||
          '/img/slide4_flores_amor.jpg';

        const esRentaHijo = Boolean(
          prodHijo.esRenta === true ||
            (prodHijo.tipoOferta || '').toUpperCase().includes('RENTA') ||
            (prodHijo.tipoOferta || '').toUpperCase().includes('ALQUILER') ||
            (prodHijo.categoriaNombre || '').toLowerCase().includes('renta') ||
            (prodHijo.categoriaPrincipal || '').toLowerCase().includes('renta') ||
            (prodHijo.categoriaNombre || '').toLowerCase().includes('mobiliario') ||
            (prodHijo.categoriaPrincipal || '').toLowerCase().includes('mobiliario')
        );

        return {
          idx,
          comp,
          prodHijo,
          varBaseSet,
          varElegida,
          cantidadElegida,
          pvpBaseSetUnit,
          subtotalBaseNominal,
          calcPersonalizado,
          miniatura,
          esRentaHijo,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort(
        (a, b) =>
          b.subtotalBaseNominal - a.subtotalBaseNominal ||
          b.pvpBaseSetUnit - a.pvpBaseSetUnit
      );
  }, [producto, productos, seleccionCombo, modoCompraCombo]);

  const esComboActivo = Boolean(producto?.esCombo && componentesComboResueltos.length > 0);

  const resumenFinancieroCombo = React.useMemo(() => {
    const sumaSetNominal = Number(
      componentesComboResueltos
        .reduce((acc, item) => acc + item.subtotalBaseNominal, 0)
        .toFixed(2)
    );
    const pvpSet = varianteSeleccionada.pvp;
    const ahorroSet = Math.max(0, Number((sumaSetNominal - pvpSet).toFixed(2)));
    const porcentajeDescuentoSet =
      sumaSetNominal > 0 && ahorroSet > 0 ? Math.round((ahorroSet / sumaSetNominal) * 100) : 0;

    const sumaPersonalizadaNominal = Number(
      componentesComboResueltos
        .reduce((acc, item) => acc + item.calcPersonalizado.subtotalLineaNominal, 0)
        .toFixed(2)
    );
    const sumaPersonalizadaFinal = Number(
      componentesComboResueltos
        .reduce((acc, item) => acc + item.calcPersonalizado.subtotalLineaFinal, 0)
        .toFixed(2)
    );
    const ahorroVolumenPersonalizado = Math.max(
      0,
      Number((sumaPersonalizadaNominal - sumaPersonalizadaFinal).toFixed(2))
    );
    const totalPiezasPersonalizadas = componentesComboResueltos.reduce(
      (acc, item) => acc + item.cantidadElegida,
      0
    );

    const coincideExactoConSetBase =
      componentesComboResueltos.length > 0 &&
      componentesComboResueltos.every(
        (item) =>
          item.varElegida.sku === item.varBaseSet.sku &&
          item.cantidadElegida === item.comp.cantidad_base
      );

    return {
      sumaSetNominal,
      pvpSet,
      ahorroSet,
      porcentajeDescuentoSet,
      sumaPersonalizadaNominal,
      sumaPersonalizadaFinal,
      ahorroVolumenPersonalizado,
      totalPiezasPersonalizadas,
      coincideExactoConSetBase,
    };
  }, [componentesComboResueltos, varianteSeleccionada.pvp]);

  const calculoVolumenIndividual = React.useMemo(() => {
    return calcularPrecioPorVolumen({
      pvpUnitarioNominal: varianteSeleccionada.pvpNominalSinVolumen ?? varianteSeleccionada.pvp,
      tarifaIvaPorcentaje: varianteSeleccionada.tarifaIva,
      cantidad: cantidadModal,
      escalas: varianteSeleccionada.escalasVolumen,
    });
  }, [varianteSeleccionada, cantidadModal]);

  // Al cambiar de tamaño/variante, ajustar límites de colores, modo, orquídeas, tarjeta y extras automáticamente
  React.useEffect(() => {
    if (!configPersonalizacionFloral) return;
    const modos = obtenerModosFlorDisponibles(configPersonalizacionFloral);
    const modoEfectivo = modos.some((m) => m.id === modoFloresSel)
      ? modoFloresSel
      : (modos[0]?.id ?? 'solo_rosas');
    if (modoEfectivo !== modoFloresSel) {
      setModoFloresSel(modoEfectivo);
    }
    const maxColEfectivo = obtenerMaxColoresRosasParaModo(
      configPersonalizacionFloral,
      modoEfectivo
    );
    if (maxColEfectivo <= 0 && coloresRosasSel.length > 0) {
      setColoresRosasSel([]);
    } else if (maxColEfectivo > 0 && coloresRosasSel.length > maxColEfectivo) {
      setColoresRosasSel((prev) => prev.slice(0, maxColEfectivo));
    }
    setCantidadOrquideasSel((prev) => {
      if (configPersonalizacionFloral.orquideasMax <= 0) return 0;
      return Math.max(
        configPersonalizacionFloral.orquideasMin,
        Math.min(configPersonalizacionFloral.orquideasMax, prev)
      );
    });
    if (
      configPersonalizacionFloral.tipoEnvoltorio === 'no_aplica' ||
      configPersonalizacionFloral.tipoEnvoltorio === 'tripode_pedestal_madera' ||
      !configPersonalizacionFloral.mostrarColorBase ||
      (colorBasePapelSel &&
        !configPersonalizacionFloral.coloresBaseDisponibles.includes(colorBasePapelSel))
    ) {
      setColorBasePapelSel(null);
    }
    setErrorPersonalizacion(null);
    if (permiteTarjetaCondolencias) {
      setTipoTarjetaSel('CONDOLENCIAS');
      setTabEjemploTarjeta('CONDOLENCIAS');
    } else if (permiteTarjetaImpresa && permiteTarjetaDigital) {
      setTipoTarjetaSel((prev) =>
        prev === 'IMPRESA' || prev === 'DIGITAL' || prev === 'IMPRESA_Y_DIGITAL'
          ? prev
          : 'IMPRESA_Y_DIGITAL'
      );
      setTabEjemploTarjeta((prev) => (prev === 'CONDOLENCIAS' ? 'IMPRESA' : prev));
    } else if (permiteTarjetaDigital) {
      setTipoTarjetaSel('DIGITAL');
      setTabEjemploTarjeta('DIGITAL');
    } else {
      setTipoTarjetaSel('IMPRESA');
      setTabEjemploTarjeta('IMPRESA');
    }
    if (configPersonalizacionFloral.extrasModo === 'ninguno') {
      setComplementosSeleccionados([]);
    } else if (
      configPersonalizacionFloral.extrasModo === 'seleccionados' &&
      Array.isArray(configPersonalizacionFloral.extrasDisponiblesIds)
    ) {
      const permitidos = new Set(configPersonalizacionFloral.extrasDisponiblesIds);
      setComplementosSeleccionados((prev) =>
        prev.filter((id) => {
          const compObj = productosComplementos.find((p) => p.id === id);
          return (
            permitidos.has(id) ||
            (compObj?.proIdUuid ? permitidos.has(compObj.proIdUuid) : false) ||
            (compObj?.slug ? permitidos.has(compObj.slug) : false)
          );
        })
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [varianteSeleccionada.sku, configPersonalizacionFloral]);

  const catalogoMensajesCinta = React.useMemo(
    () =>
      configTiendaCheckout?.catalogoMensajesCinta ||
      crearCatalogoMensajesCintaPorDefecto(),
    [configTiendaCheckout?.catalogoMensajesCinta]
  );

  const incluyeCintaProducto = Boolean(
    configPersonalizacionFloral?.incluyeCintaDedicatoria === true ||
      configPersonalizacionFloral?.incluyeCintaCondolencias === true
  );
  const usaCintaCondolenciasProducto = Boolean(
    configPersonalizacionFloral?.incluyeCintaCondolencias === true ||
      (!configPersonalizacionFloral?.incluyeCintaDedicatoria && esTarjetaCondolenciasActiva)
  );

  const frasesCintaProducto = React.useMemo(
    () =>
      obtenerMensajesCintaPorTipo(
        catalogoMensajesCinta,
        usaCintaCondolenciasProducto ? 'condolencias' : 'dedicatoria'
      ),
    [catalogoMensajesCinta, usaCintaCondolenciasProducto]
  );

  React.useEffect(() => {
    if (!frasesCintaProducto.length) return;
    if (!frasesCintaProducto.includes(mensajeCintaCatalogo)) {
      setMensajeCintaCatalogo(frasesCintaProducto[0] || '');
    }
  }, [frasesCintaProducto, mensajeCintaCatalogo]);

  const coloresConInventario = React.useMemo(() => {
    if (!configPersonalizacionFloral) return [];
    return obtenerColoresRosasConInventario(configPersonalizacionFloral, inventarioColores);
  }, [configPersonalizacionFloral, inventarioColores]);

  const estadoGirasolesInventario = React.useMemo(
    () => obtenerEstadoGirasolesInventario(inventarioColores),
    [inventarioColores]
  );

  const orquideasConInventario = React.useMemo(
    () => obtenerColoresOrquideasConInventario(inventarioColores),
    [inventarioColores]
  );

  const coloresElegidosBajoConfirmacion = React.useMemo(() => {
    const lista: string[] = [];
    if (!mismosColoresFoto && coloresRosasSel.length > 0) {
      const setBajoConf = new Set(
        coloresConInventario
          .filter((c) => c.bajoConfirmacion)
          .map((c) => c.etiqueta.trim().toLowerCase())
      );
      for (const et of coloresRosasSel) {
        if (setBajoConf.has(et.trim().toLowerCase())) {
          lista.push(et);
        }
      }
    }
    const usaGirasoles =
      modoFloresSel === 'solo_girasoles' || modoFloresSel === 'girasoles_y_rosas';
    if (usaGirasoles && estadoGirasolesInventario.bajoConfirmacion) {
      lista.push('Girasoles');
    }
    if ((cantidadOrquideasSel > 0 || modoFloresSel === 'solo_orquideas') && colorOrquideaSel) {
      const orqMatch = orquideasConInventario.find((o) => o.clave === colorOrquideaSel);
      if (
        orqMatch &&
        (orqMatch.bajoConfirmacion ||
          (Boolean(inventarioColores?.tieneInventarioRegistrado) &&
            cantidadOrquideasSel > orqMatch.unidadesEnStock))
      ) {
        lista.push(`Orquídea ${orqMatch.etiqueta}`);
      }
    }
    return Array.from(new Set(lista));
  }, [
    mismosColoresFoto,
    coloresRosasSel,
    coloresConInventario,
    modoFloresSel,
    estadoGirasolesInventario.bajoConfirmacion,
    cantidadOrquideasSel,
    colorOrquideaSel,
    orquideasConInventario,
    inventarioColores?.tieneInventarioRegistrado,
  ]);

  const personalizacionFloralActiva = Boolean(
    configPersonalizacionFloral?.habilitada &&
      !esProductoRenta &&
      !esProductoEvento &&
      !producto?.esExtra &&
      !producto?.esComplemento
  );

  const descuentoColorOferta = React.useMemo(() => {
    const pideRosas = Boolean(
      personalizacionFloralActiva &&
        configPersonalizacionFloral &&
        !mismosColoresFoto &&
        modoRequiereColoresRosas(modoFloresSel, configPersonalizacionFloral)
    );
    return calcularDescuentoColorOferta({
      pvpUnitarioBase: calculoVolumenIndividual.pvpUnitarioFinal,
      tarifaIvaPorcentaje: varianteSeleccionada.tarifaIva,
      cantidad: cantidadModal,
      mismosColoresFoto,
      requiereColoresRosas: pideRosas,
      modoFlores: modoFloresSel,
      coloresElegidos: coloresRosasSel,
      coloresConInventario,
      estadoGirasoles: estadoGirasolesInventario,
      cantidadOrquideas: cantidadOrquideasSel,
      colorOrquideaElegido: colorOrquideaSel,
      orquideasConInventario,
    });
  }, [
    personalizacionFloralActiva,
    configPersonalizacionFloral,
    mismosColoresFoto,
    modoFloresSel,
    calculoVolumenIndividual.pvpUnitarioFinal,
    varianteSeleccionada.tarifaIva,
    cantidadModal,
    coloresRosasSel,
    coloresConInventario,
    estadoGirasolesInventario,
    cantidadOrquideasSel,
    colorOrquideaSel,
    orquideasConInventario,
  ]);

  const toggleColorRosaCliente = (etiquetaColor: string) => {
    if (!configPersonalizacionFloral) return;
    setErrorPersonalizacion(null);
    setMismosColoresFoto(false);
    const maxCol = Math.max(
      1,
      obtenerMaxColoresRosasParaModo(configPersonalizacionFloral, modoFloresSel) ||
        configPersonalizacionFloral.maxColoresRosas
    );
    setColoresRosasSel((prev) => {
      if (prev.includes(etiquetaColor)) {
        return prev.filter((c) => c !== etiquetaColor);
      }
      if (maxCol === 1) {
        return [etiquetaColor];
      }
      if (prev.length >= maxCol) {
        return [...prev.slice(1), etiquetaColor];
      }
      return [...prev, etiquetaColor];
    });
  };

  const obtenerGaleriaVisualizacionActual = () => {
    if (!producto) {
      return {
        fotos: ['/img/slide4_flores_amor.jpg'],
        mostrandoGaleriaPropia: true,
        indiceFotoSeguro: 0,
        fotoActivaUrl: '/img/slide4_flores_amor.jpg',
      };
    }
    const todasLasFotosProd =
      producto.fotosModal && producto.fotosModal.length > 0
        ? producto.fotosModal
        : producto.fotos && producto.fotos.length > 0
        ? producto.fotos
        : ['/img/slide4_flores_amor.jpg'];

    const fotosVarActual =
      varianteSeleccionada.fotos && varianteSeleccionada.fotos.length > 0
        ? varianteSeleccionada.fotos
        : varianteSeleccionada.foto
        ? [varianteSeleccionada.foto]
        : [];

    const esMulti = producto.variantes.length > 1;
    const galeriaPropia = esMulti ? fotosVarActual.length > 0 : true;
    const fotosSimple = Array.from(new Set([...fotosVarActual, ...todasLasFotosProd]));
    const listaFotos = esMulti
      ? galeriaPropia
        ? fotosVarActual
        : todasLasFotosProd
      : fotosSimple.length > 0
      ? fotosSimple
      : ['/img/slide4_flores_amor.jpg'];

    const idxSeguro = fotoActivaIndex < listaFotos.length ? fotoActivaIndex : 0;
    const urlActiva = listaFotos[idxSeguro] || listaFotos[0] || '/img/slide4_flores_amor.jpg';

    return {
      fotos: listaFotos,
      mostrandoGaleriaPropia: galeriaPropia,
      indiceFotoSeguro: idxSeguro,
      fotoActivaUrl: urlActiva,
    };
  };

  const handleAgregarAlCarrito = (irDirectoAlPago = false) => {
    if (!producto) return;

    const { fotos: listaFotosVis, indiceFotoSeguro: idxFotoVis, fotoActivaUrl } =
      obtenerGaleriaVisualizacionActual();
    const fotosOrdenadasConSeleccionada = [
      fotoActivaUrl,
      ...listaFotosVis.filter((u) => u && u !== fotoActivaUrl),
    ];

    let personalizacionFinal: SeleccionPersonalizacionFloral | undefined;
    if (personalizacionFloralActiva && configPersonalizacionFloral) {
      const tieneOrquideasConfig =
        cantidadOrquideasSel > 0 ||
        configPersonalizacionFloral.orquideasMax > 0 ||
        configPersonalizacionFloral.orquideasMin > 0 ||
        modoFloresSel === 'solo_orquideas';
      if (tieneOrquideasConfig && Boolean(inventarioColores?.tieneInventarioRegistrado)) {
        const orqDisponibles = orquideasConInventario.filter((o) => o.disponibleEnInventario);
        if (orqDisponibles.length === 0) {
          setErrorPersonalizacion(
            'Actualmente no tenemos orquídeas disponibles en inventario.'
          );
          if (personalizacionRef.current) {
            personalizacionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
        if (!colorOrquideaSel || !orqDisponibles.some((o) => o.clave === colorOrquideaSel)) {
          setErrorPersonalizacion(
            'Selecciona el color de orquídea disponible para continuar.'
          );
          if (personalizacionRef.current) {
            personalizacionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }
      }

      const validacion = validarSeleccionPersonalizacionFloral(configPersonalizacionFloral, {
        mismosColoresFoto,
        fotoReferenciaUrl: fotoActivaUrl,
        fotoReferenciaIndice: idxFotoVis + 1,
        fotoReferenciaTotal: listaFotosVis.length,
        modoFlores: modoFloresSel,
        coloresRosas: coloresRosasSel,
        coloresBajoConfirmacion: coloresElegidosBajoConfirmacion,
        coloresEnOferta: descuentoColorOferta.aplicaDescuento
          ? descuentoColorOferta.coloresOfertaElegidos
          : [],
        descuentoColorOfertaPct: descuentoColorOferta.aplicaDescuento
          ? descuentoColorOferta.porcentajeDescuento
          : undefined,
        cantidadOrquideas: cantidadOrquideasSel,
        colorOrquidea: colorOrquideaSel,
        tipoEnvoltorio:
          resolverTipoEnvoltorioSeleccionable(configPersonalizacionFloral),
        colorBasePapel:
          resolverTipoEnvoltorioSeleccionable(configPersonalizacionFloral) !== null
            ? colorBasePapelSel
            : null,
        mensajeCinta: incluyeCintaProducto
          ? modoMensajeCinta === 'personalizada'
            ? mensajeCintaPersonalizada
            : mensajeCintaCatalogo
          : undefined,
        esCintaPersonalizada:
          incluyeCintaProducto && modoMensajeCinta === 'personalizada',
        indicacionesAdicionales,
      });
      if (!validacion.ok) {
        setErrorPersonalizacion(validacion.error);
        if (personalizacionRef.current) {
          personalizacionRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return;
      }
      setErrorPersonalizacion(null);
      personalizacionFinal = validacion.seleccionFinal;
    }

    const abrirDrawerCarrito = !irDirectoAlPago;
    const esModoDigitalDed =
      !esTarjetaCondolenciasActiva &&
      (tipoTarjetaSel === 'DIGITAL' || tipoTarjetaSel === 'IMPRESA_Y_DIGITAL');
    const tieneContenidoDedicatoria = Boolean(
      dedicatoria.mensaje.trim() ||
        (esModoDigitalDed &&
          (dedicatoria.musicaUrl?.trim() || dedicatoria.lyricsTexto?.trim()))
    );
    const dedicatoriaActiva: DedicatoriaArreglo | undefined =
      tieneAlgunaTarjeta && incluirDedicatoria && tieneContenidoDedicatoria
        ? {
            ...dedicatoria,
            para: esModoDigitalDed ? dedicatoria.para : '',
            tipoTarjeta: esTarjetaCondolenciasActiva ? 'CONDOLENCIAS' : tipoTarjetaSel,
            musicaUrl: esModoDigitalDed ? dedicatoria.musicaUrl?.trim() || undefined : undefined,
            musicaTitulo: esModoDigitalDed
              ? dedicatoria.musicaTitulo?.trim() || undefined
              : undefined,
            lyricsTexto: esModoDigitalDed
              ? dedicatoria.lyricsTexto?.trim() || undefined
              : undefined,
          }
        : undefined;

    if (esComboActivo) {
      const usarSetCerrado =
        modoCompraCombo === 'set_completo' ||
        (resumenFinancieroCombo.coincideExactoConSetBase &&
          resumenFinancieroCombo.pvpSet <= resumenFinancieroCombo.sumaPersonalizadaFinal);

      if (usarSetCerrado) {
        const resumenPiezas = componentesComboResueltos
          .map((it) => {
            const sufijoVar =
              it.prodHijo.variantes.length > 1 ? ` (${it.varBaseSet.nombre})` : '';
            return `${it.comp.cantidad_base}× ${it.prodHijo.nombre}${sufijoVar}`;
          })
          .join(' + ');

        const productoSetCarrito: ProductoEcommerce = {
          ...producto,
          id: `${producto.id}__${varianteSeleccionada.sku}`,
          nombre: producto.nombre,
          fotos: fotosOrdenadasConSeleccionada,
        };

        const varianteSetCarrito: VarianteEcommerce = {
          ...varianteSeleccionada,
          nombre: `Set Completo: ${resumenPiezas}`,
        };

        if (esProductoEvento) {
          agregarItemProforma(productoSetCarrito, varianteSetCarrito, 1);
        } else {
          agregarItem(
            productoSetCarrito,
            varianteSetCarrito,
            dedicatoriaActiva,
            undefined,
            1,
            abrirDrawerCarrito,
            personalizacionFinal
          );
        }
      } else {
        if (resumenFinancieroCombo.totalPiezasPersonalizadas <= 0) return;
        let dedicatoriaAsignada = false;

        componentesComboResueltos.forEach((fila) => {
          if (fila.cantidadElegida <= 0) return;
          const tituloItem = obtenerNombreProductoIndividual(
            fila.prodHijo.nombreBase || fila.prodHijo.nombre,
            fila.varElegida.nombre
          );
          const prodItemCarrito: ProductoEcommerce = {
            ...fila.prodHijo,
            id: `${fila.prodHijo.id}__${fila.varElegida.sku}`,
            nombre: tituloItem,
            fotos: fila.varElegida.foto ? [fila.varElegida.foto] : fila.prodHijo.fotos,
          };
          if (esProductoEvento) {
            agregarItemProforma(prodItemCarrito, fila.varElegida, fila.cantidadElegida);
          } else {
            agregarItem(
              prodItemCarrito,
              fila.varElegida,
              !dedicatoriaAsignada ? dedicatoriaActiva : undefined,
              undefined,
              fila.cantidadElegida,
              abrirDrawerCarrito,
              !dedicatoriaAsignada ? personalizacionFinal : undefined
            );
            dedicatoriaAsignada = true;
          }
        });
      }
    } else {
      const productoParaCarrito: ProductoEcommerce = {
        ...producto,
        id: `${producto.id}__${varianteSeleccionada.sku}`,
        nombre: tituloModal,
        fotos: fotosOrdenadasConSeleccionada,
      };

      // 1. Agregar el arreglo principal con su variante, cantidad, personalización floral y dedicatoria (o a la Proforma si es Evento)
      if (esProductoEvento) {
        agregarItemProforma(productoParaCarrito, varianteSeleccionada, cantidadModal);
      } else {
        agregarItem(
          productoParaCarrito,
          varianteSeleccionada,
          dedicatoriaActiva,
          undefined,
          cantidadModal,
          abrirDrawerCarrito,
          personalizacionFinal
        );
      }
    }

    // 2. Agregar los complementos marcados con su variante elegida
    complementosSeleccionados.forEach((compId) => {
      const prodComp = productosComplementos.find((p) => p.id === compId);
      if (prodComp) {
        const varComp = variantesExtrasElegidas[compId] || obtenerVarianteComplemento(prodComp);
        if (varComp) {
          let persExtraCinta: SeleccionPersonalizacionFloral | undefined;
          if (esProductoExtraCinta({ nombre: prodComp.nombre, slug: prodComp.slug })) {
            const msgGuardado = mensajesCintaExtras[compId];
            const esCondExtra = esCintaDeCondolencias({
              nombre: prodComp.nombre,
              slug: prodComp.slug,
              esCondolencias: esProductoCondolencias || tieneUsoCondolencias(prodComp),
            });
            const frasesDef = obtenerMensajesCintaPorTipo(
              catalogoMensajesCinta,
              esCondExtra ? 'condolencias' : 'dedicatoria'
            );
            const msgFinal = msgGuardado?.mensaje?.trim() || frasesDef[0] || '';
            if (msgFinal) {
              persExtraCinta = {
                modoFlores: 'flores_receta',
                coloresRosas: [],
                cantidadOrquideas: 0,
                mensajeCinta: msgFinal,
                esCintaPersonalizada: msgGuardado?.modo === 'personalizada',
                resumenTexto: `Cinta: "${msgFinal}"`,
              };
            }
          }
          if (esProductoEvento) {
            agregarItemProforma(prodComp, varComp, cantidadDeExtra(prodComp));
          } else {
            agregarItem(
              prodComp,
              varComp,
              undefined,
              undefined,
              cantidadDeExtra(prodComp),
              abrirDrawerCarrito,
              persExtraCinta
            );
          }
        }
      }
    });

    // Cerrar modal de producto y abrir checkout directo si corresponde
    setProductoSeleccionadoModal(null);
    if (irDirectoAlPago && !esProductoEvento) {
      setDrawerAbierto(false);
      setCheckoutAbierto(true);
    }
  };

  // Esc cierra primero la ventana interna abierta (extra o ejemplo de tarjeta) y luego el detalle.
  React.useEffect(() => {
    if (!producto || typeof window === 'undefined') return;
    const alPresionar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (extraParaInspeccionar) {
        cerrarInspeccionExtra();
      } else if (verEjemploTarjeta) {
        setVerEjemploTarjeta(false);
      } else {
        setProductoSeleccionadoModal(null);
      }
    };
    window.addEventListener('keydown', alPresionar);
    return () => window.removeEventListener('keydown', alPresionar);
  });

  if (!producto) return null;

  const todasLasFotosProducto =
    producto.fotosModal && producto.fotosModal.length > 0
      ? producto.fotosModal
      : producto.fotos && producto.fotos.length > 0
      ? producto.fotos
      : ['/img/slide4_flores_amor.jpg'];

  const fotosVarianteActual =
    varianteSeleccionada.fotos && varianteSeleccionada.fotos.length > 0
      ? varianteSeleccionada.fotos
      : varianteSeleccionada.foto
      ? [varianteSeleccionada.foto]
      : [];

  const esProductoMultivariante = producto.variantes.length > 1;
  const mostrandoGaleriaPropia = esProductoMultivariante
    ? fotosVarianteActual.length > 0
    : true;

  const fotosProductoSimple = Array.from(
    new Set([...fotosVarianteActual, ...todasLasFotosProducto])
  );

  const fotos = esProductoMultivariante
    ? mostrandoGaleriaPropia
      ? fotosVarianteActual
      : todasLasFotosProducto
    : fotosProductoSimple.length > 0
    ? fotosProductoSimple
    : ['/img/slide4_flores_amor.jpg'];

  const indiceFotoSeguro = fotoActivaIndex < fotos.length ? fotoActivaIndex : 0;

  // Precio de temporada (color + fecha de entrega elegida en el carrito o la de por defecto)
  const seleccionTemporada =
    personalizacionFloralActiva && !esComboActivo
      ? {
          mismosColoresFoto,
          coloresRosas: coloresRosasSel,
          modoFlores: modoFloresSel,
          colorOrquidea: colorOrquideaSel,
          cantidadOrquideas: cantidadOrquideasSel,
        }
      : null;
  const datosColoresProducto = {
    coloresFotos: producto.coloresFotos,
    nombre: producto.nombreColores || producto.nombreBase || producto.nombre,
    variante: varianteSeleccionada.nombre,
    descripcion: producto.descripcionColores ?? '',
  };
  const temporadaModal = calcularTemporadaLineaPedido({
    pvpSinTemporada: calculoVolumenIndividual.pvpUnitarioFinal,
    tarifaIva: varianteSeleccionada.tarifaIva,
    fechaEntrega: entregaUnificada.fechaEntrega,
    reglas: reglasTemporada,
    categorias: [producto.categoriaPrincipal, ...(producto.categoriasSecundarias || [])],
    seleccion: seleccionTemporada,
    urlFoto: fotos[indiceFotoSeguro],
    coloresFotos: datosColoresProducto.coloresFotos,
    nombreProducto: datosColoresProducto.nombre,
    nombreVariante: datosColoresProducto.variante,
    descripcion: datosColoresProducto.descripcion,
  });
  const avisoTemporadaModal =
    !temporadaModal.aplica && seleccionTemporada && reglasTemporada.length
      ? avisoTemporadaParaColores({
          colores: coloresDeSeleccionFloral({
            ...seleccionTemporada,
            coloresFoto: coloresDeFoto({ url: fotos[indiceFotoSeguro], ...datosColoresProducto }).colores,
          }),
          reglas: reglasTemporada,
          desde: entregaUnificada.fechaEntrega,
          categorias: [producto.categoriaPrincipal, ...(producto.categoriasSecundarias || [])],
        })
      : null;

  const seleccionarVarianteModal = (v: VarianteEcommerce) => {
    setVarianteSeleccionada(v);
    setFotoActivaIndex(0);
    if (typeof window !== 'undefined') {
      try {
        const urlVar = obtenerEnlaceProducto(producto, v.sku);
        const parsed = new URL(urlVar, window.location.origin);
        window.history.replaceState(null, '', `${parsed.pathname}${parsed.search}`);
      } catch {
        // Ignorar en entornos sin History API
      }
    }
  };

  const cambiarFotoActiva = (nuevoIdx: number) => {
    setFotoActivaIndex(nuevoIdx);
    if (!mostrandoGaleriaPropia && producto.variantes.length > 1) {
      const url = fotos[nuevoIdx];
      if (!url) return;
      const varDirecta = producto.variantes.find((v) => v.foto === url);
      if (varDirecta) {
        setVarianteSeleccionada(varDirecta);
      }
    }
  };

  const descripcionProducto = (producto.descripcionLarga || producto.descripcionCorta || '').trim();
  const composicionActiva =
    configPersonalizacionFloral?.composicionReceta &&
    configPersonalizacionFloral.composicionReceta.length > 0
      ? configPersonalizacionFloral.composicionReceta
      : varianteSeleccionada.composicionReceta &&
          varianteSeleccionada.composicionReceta.length > 0
        ? varianteSeleccionada.composicionReceta
        : producto.composicionReceta;
  const textoComposicionActiva = configPersonalizacionFloral
    ? formatearComposicionCompletaCliente({
        ...configPersonalizacionFloral,
        composicionReceta: composicionActiva,
      })
    : varianteSeleccionada.composicionDescripcion || producto.composicionDescripcion || '';
  const resumenRecetaActiva = obtenerResumenFloresReceta(composicionActiva);
  const urlAlbumEjemplos = (() => {
    const candidato =
      varianteSeleccionada?.albumFotosUrl?.trim() ||
      producto.albumFotosUrl?.trim() ||
      '';
    return /^https?:\/\//i.test(candidato) ? candidato : '';
  })();
  const beneficiosMostrados =
    varianteSeleccionada.beneficiosCustom && varianteSeleccionada.beneficiosCustom.length > 0
      ? varianteSeleccionada.beneficiosCustom
      : producto.beneficios && producto.beneficios.length > 0
      ? producto.beneficios
      : [];
  const caracteristicasComposicionActiva = configPersonalizacionFloral
    ? obtenerCaracteristicasComposicionCliente({
        ...configPersonalizacionFloral,
        composicionReceta: composicionActiva,
      })
    : [];
  const beneficiosFinalesMostrados = combinarCaracteristicasConBeneficios(
    caracteristicasComposicionActiva,
    beneficiosMostrados
  );

  return (
    <div className="modal-backdrop-ecommerce" onClick={() => setProductoSeleccionadoModal(null)}>
      <div
        className="modal-contenido-detalle-producto"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <button
          type="button"
          className="btn-cerrar-modal"
          onClick={() => setProductoSeleccionadoModal(null)}
          aria-label="Cerrar ventana de detalle"
        >
          <X size={20} />
        </button>

        <div className="grid-detalle-producto">
          {/* Columna Izquierda: Galería y Carrusel Fotográfico */}
          <div className="columna-galeria-modal">
            <div className="visor-foto-principal">
              <img
                src={fotos[indiceFotoSeguro] ?? fotos[0] ?? '/img/slide4_flores_amor.jpg'}
                alt={`${producto.nombre} - Foto ${indiceFotoSeguro + 1}`}
                className="imagen-modal-principal"
              />

              {fotos.length > 1 && (
                <>
                  <button
                    type="button"
                    className="flecha-galeria flecha-izq"
                    onClick={() =>
                      cambiarFotoActiva(
                        indiceFotoSeguro === 0 ? fotos.length - 1 : indiceFotoSeguro - 1
                      )
                    }
                    title="Foto anterior"
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className="flecha-galeria flecha-der"
                    onClick={() =>
                      cambiarFotoActiva(
                        indiceFotoSeguro === fotos.length - 1 ? 0 : indiceFotoSeguro + 1
                      )
                    }
                    title="Siguiente foto"
                    aria-label="Siguiente foto"
                  >
                    <ChevronRight size={20} />
                  </button>
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '12px',
                      right: '12px',
                      background: 'rgba(24, 24, 27, 0.68)',
                      color: '#FFFFFF',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: '999px',
                      pointerEvents: 'none',
                    }}
                  >
                    Foto {indiceFotoSeguro + 1} de {fotos.length}
                  </span>
                </>
              )}
            </div>

            {/* Miniaturas de la Galería */}
            {fotos.length > 1 && (
              <div className="tira-miniaturas">
                {fotos.map((f, i) => {
                  const varPorPortada = !mostrandoGaleriaPropia
                    ? producto.variantes.find((v) => v.foto === f)
                    : undefined;
                  const estaActiva = i === indiceFotoSeguro;
                  return (
                    <button
                      key={`${f}-${i}`}
                      type="button"
                      className={`miniatura-item ${estaActiva ? 'miniatura-activa' : ''}`}
                      onClick={() => cambiarFotoActiva(i)}
                      aria-label={`Ver fotografía ${i + 1}`}
                      title={
                        varPorPortada
                          ? `${varPorPortada.nombre} — $${varPorPortada.pvp.toFixed(2)}`
                          : `Fotografía ${i + 1} de ${fotos.length}`
                      }
                    >
                      <img src={f} alt={`Miniatura ${i + 1}`} />
                      {varPorPortada && (
                        <span className="miniatura-badge-precio">
                          ${varPorPortada.pvp.toFixed(0)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Enlace al Álbum de Google Photos con más ejemplos reales del taller */}
            {urlAlbumEjemplos && (
              <a
                href={urlAlbumEjemplos}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir álbum en Google Photos para ver más ejemplos reales de este arreglo"
                aria-label="Ver más ejemplos en Google Photos"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 13px',
                  borderRadius: '13px',
                  background: '#FFFFFF',
                  border: '1.5px solid #E5DFD5',
                  color: '#1F1C19',
                  textDecoration: 'none',
                  boxShadow: '0 2px 8px rgba(31, 28, 25, 0.05)',
                  transition: 'border-color 0.15s ease, background 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span
                    style={{
                      width: '34px',
                      height: '34px',
                      borderRadius: '10px',
                      background: '#FDF2F8',
                      border: '1px solid #FBCFE8',
                      color: '#BE185D',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Images size={17} />
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', minWidth: 0 }}>
                    <strong style={{ fontSize: '0.82rem', color: '#1F1C19', lineHeight: 1.25 }}>
                      Ver más ejemplos en Google Photos
                    </strong>
                    <span style={{ fontSize: '0.71rem', color: '#57524C', lineHeight: 1.3 }}>
                      Fotos reales de arreglos y combinaciones entregadas
                    </span>
                  </div>
                </div>
                <ExternalLink size={16} color="#BE185D" style={{ flexShrink: 0 }} />
              </a>
            )}

            {/* Descripción y Beneficios del Producto */}
            {(descripcionProducto ||
              (textoComposicionActiva && caracteristicasComposicionActiva.length === 0) ||
              beneficiosFinalesMostrados.length > 0) && (
              <div className="caja-descripcion-beneficios-producto">
                {(descripcionProducto ||
                  (textoComposicionActiva && caracteristicasComposicionActiva.length === 0)) && (
                  <div className="bloque-descripcion-producto">
                    <span className="subtitulo-seccion-detalle">Descripción</span>
                    {descripcionProducto && (
                      <p className="texto-descripcion-producto">{descripcionProducto}</p>
                    )}
                    {textoComposicionActiva && caracteristicasComposicionActiva.length === 0 && (
                      <p
                        style={{
                          margin: descripcionProducto ? '8px 0 0' : 0,
                          padding: '7px 10px',
                          borderRadius: '9px',
                          background: '#F2F6F3',
                          border: '1px solid #D5E4DA',
                          color: '#2B4A36',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          lineHeight: 1.4,
                        }}
                      >
                        🌸 <strong>Composición:</strong> {textoComposicionActiva}
                      </p>
                    )}
                  </div>
                )}

                {(descripcionProducto ||
                  (textoComposicionActiva && caracteristicasComposicionActiva.length === 0)) &&
                  beneficiosFinalesMostrados.length > 0 && (
                    <div className="separador-detalle-producto" />
                  )}

                {beneficiosFinalesMostrados.length > 0 && (
                  <div className="bloque-beneficios-producto">
                    <span className="subtitulo-seccion-detalle">Beneficios / ¿Qué incluye?</span>
                    <ul className="lista-beneficios-producto">
                      {beneficiosFinalesMostrados.map((beneficio, idx) => (
                        <li key={idx} className="item-beneficio-producto">
                          <Check size={14} className="icono-check-beneficio" />
                          <span>{beneficio}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Columna Derecha: Configuración, Variantes y Dedicatoria */}
          <div className="columna-info-modal">
            <div className="cabecera-info-producto">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  flexWrap: 'wrap',
                  paddingRight: '48px',
                }}
              >
                <span className="categoria-pill-modal">
                  {esComboActivo
                    ? esProductoEvento
                      ? '🎁 Set / Combo para Eventos'
                      : '🎁 Set / Combo Especial'
                    : producto.esCondolencias &&
                      (!producto.categoriaNombre ||
                        producto.categoriaNombre.toLowerCase().includes('condol'))
                    ? '🕊️ Condolencias Solemnes'
                    : producto.categoriaNombre || 'Colección Tinkay'}
                </span>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  {(() => {
                    const idFavModal =
                      producto.variantes.length > 1 && !producto.id.includes('__') && varianteSeleccionada.sku
                        ? `${producto.id}__${varianteSeleccionada.sku}`
                        : producto.id;
                    const prodParaLike: ProductoEcommerce =
                      idFavModal === producto.id ? producto : { ...producto, id: idFavModal };
                    const esFavModal = esFavorito(idFavModal);
                    const likesModal = obtenerMeGustaProducto(producto, varianteSeleccionada.sku);
                    return (
                      <button
                        type="button"
                        onClick={() => toggleFavorito(prodParaLike, varianteSeleccionada.sku)}
                        aria-pressed={esFavModal}
                        aria-label={esFavModal ? 'Quitar de Me gusta' : 'Dar Me gusta'}
                        title={
                          likesModal > 0
                            ? `${likesModal} personas han dado Me gusta a este arreglo`
                            : 'Dar Me gusta y guardar en favoritos'
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '5px 11px',
                          borderRadius: '999px',
                          border: esFavModal ? '1.5px solid #BE123C' : '1px solid #FBCFE8',
                          background: esFavModal ? '#FFF1F2' : '#FFFFFF',
                          color: esFavModal || likesModal > 0 ? '#BE123C' : '#3F3F46',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <Heart size={13} fill={esFavModal ? 'currentColor' : 'none'} />
                        <span>{likesModal > 0 ? likesModal : 'Me gusta'}</span>
                      </button>
                    );
                  })()}

                  <BotonCompartirEnlace
                  obtenerUrl={() => obtenerEnlaceProducto(producto, varianteSeleccionada.sku)}
                  textoCompartir={`Mira este arreglo de Tinkay: ${tituloModal}`}
                  tituloCompartir={tituloModal}
                  className="btn-responsive-accion"
                  claseTexto="btn-texto-responsive"
                />
                </div>
              </div>
              <h2 className="titulo-modal-producto">{tituloModal}</h2>
              {esProductoEntregaInmediata(producto) && (
                <div
                  className="badge-entrega-inmediata badge-entrega-inmediata--modal"
                  title="Disponible en el local, listo para entrega inmediata (1 a 2 horas)"
                >
                  <span className="badge-entrega-inmediata-pulso" aria-hidden="true" />
                  <Zap size={14} color="#F5C451" fill="#F5C451" style={{ flexShrink: 0 }} />
                  <span>Disponible en el local, listo para entrega inmediata</span>
                </div>
              )}
              {(() => {
                const usarPrecioSet =
                  esComboActivo &&
                  (modoCompraCombo === 'set_completo' ||
                    (resumenFinancieroCombo.coincideExactoConSetBase &&
                      resumenFinancieroCombo.pvpSet <= resumenFinancieroCombo.sumaPersonalizadaFinal));

                const factorOfertaColor = descuentoColorOferta.aplicaDescuento
                  ? 1 - descuentoColorOferta.porcentajeDescuento / 100
                  : 1;

                const precioCabecera = esComboActivo
                  ? usarPrecioSet
                    ? Number((resumenFinancieroCombo.pvpSet * factorOfertaColor).toFixed(2))
                    : resumenFinancieroCombo.sumaPersonalizadaFinal
                  : temporadaModal.aplica
                  ? temporadaModal.pvpFinal
                  : descuentoColorOferta.aplicaDescuento
                  ? descuentoColorOferta.pvpUnitarioFinal
                  : calculoVolumenIndividual.pvpUnitarioFinal;

                const precioTachadoCabecera = temporadaModal.aplica && !esComboActivo
                  ? temporadaModal.porcentaje < 0
                    ? temporadaModal.pvpOriginal
                    : undefined
                  : esComboActivo
                  ? usarPrecioSet
                    ? descuentoColorOferta.aplicaDescuento
                      ? Math.max(
                          resumenFinancieroCombo.sumaSetNominal,
                          resumenFinancieroCombo.pvpSet
                        )
                      : resumenFinancieroCombo.sumaSetNominal > resumenFinancieroCombo.pvpSet
                      ? resumenFinancieroCombo.sumaSetNominal
                      : varianteSeleccionada.precioComparacion
                    : resumenFinancieroCombo.sumaPersonalizadaNominal >
                      resumenFinancieroCombo.sumaPersonalizadaFinal
                    ? resumenFinancieroCombo.sumaPersonalizadaNominal
                    : undefined
                  : descuentoColorOferta.aplicaDescuento
                  ? Math.max(
                      calculoVolumenIndividual.pvpUnitarioNominal,
                      varianteSeleccionada.precioComparacion ?? 0
                    )
                  : calculoVolumenIndividual.tieneDescuentoVolumen
                  ? calculoVolumenIndividual.pvpUnitarioNominal
                  : varianteSeleccionada.precioComparacion;

                const pctDescuentoCabecera =
                  precioTachadoCabecera && precioTachadoCabecera > precioCabecera
                    ? Math.round(
                        ((precioTachadoCabecera - precioCabecera) / precioTachadoCabecera) * 100
                      )
                    : 0;

                const subtotalMultiCabecera = temporadaModal.aplica
                  ? Number((temporadaModal.pvpFinal * cantidadModal).toFixed(2))
                  : descuentoColorOferta.aplicaDescuento
                  ? descuentoColorOferta.subtotalLineaFinal
                  : calculoVolumenIndividual.subtotalLineaFinal;

                return (
                  <div className="fila-precio-modal" style={{ flexWrap: 'wrap', rowGap: '6px' }}>
                    <span className="precio-pvp-destacado">${precioCabecera.toFixed(2)}</span>
                    {!esComboActivo && cantidadModal > 1 && (
                      <span
                        style={{
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          color: '#047857',
                          background: '#ECFDF5',
                          border: '1px solid #A7F3D0',
                          padding: '2px 8px',
                          borderRadius: '999px',
                          marginLeft: '6px',
                        }}
                      >
                        c/u × {cantidadModal} = ${subtotalMultiCabecera.toFixed(2)}
                      </span>
                    )}
                    {precioTachadoCabecera && precioTachadoCabecera > precioCabecera && (
                      <>
                        <span
                          style={{
                            textDecoration: 'line-through',
                            opacity: 0.55,
                            fontSize: '1.2rem',
                            fontWeight: 500,
                            marginLeft: '8px',
                            color: 'var(--tinta-media)',
                          }}
                          title={`Suma / precio individual sin descuento: $${precioTachadoCabecera.toFixed(2)}`}
                        >
                          ${precioTachadoCabecera.toFixed(2)}
                        </span>
                        {pctDescuentoCabecera > 0 && (
                          <span
                            style={{
                              background: descuentoColorOferta.aplicaDescuento
                                ? '#059669'
                                : esComboActivo
                                ? '#7C3AED'
                                : '#E11D48',
                              color: '#FFFFFF',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              padding: '3px 10px',
                              borderRadius: '999px',
                              marginLeft: '8px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              boxShadow: descuentoColorOferta.aplicaDescuento
                                ? '0 2px 6px rgba(5, 150, 105, 0.32)'
                                : esComboActivo
                                ? '0 2px 6px rgba(124, 58, 237, 0.3)'
                                : '0 2px 6px rgba(225, 29, 72, 0.35)',
                            }}
                          >
                            {descuentoColorOferta.aplicaDescuento
                              ? `🔥 Oferta color -${descuentoColorOferta.porcentajeDescuento}%`
                              : esComboActivo
                              ? usarPrecioSet
                                ? `🎁 Set -${pctDescuentoCabecera}% OFF`
                                : `🏷️ Volumen -${pctDescuentoCabecera}% OFF`
                              : calculoVolumenIndividual.tieneDescuentoVolumen
                              ? `🏷️ Volumen -${pctDescuentoCabecera}% OFF`
                              : `🔥 -${pctDescuentoCabecera}% OFF`}
                          </span>
                        )}
                      </>
                    )}
                    <span className="iva-etiqueta-modal">
                      {producto.esRenta
                        ? varianteSeleccionada.tarifaIva > 0
                          ? `Tarifa de Renta (IVA ${varianteSeleccionada.tarifaIva}% incluido)`
                          : 'Tarifa de Renta (IVA 0%)'
                        : varianteSeleccionada.tarifaIva > 0
                        ? `PVP (IVA ${varianteSeleccionada.tarifaIva}% incluido)`
                        : 'PVP (Tarifa IVA 0% — Flores Frescas)'}
                    </span>
                  </div>
                );
              })()}
              {!esComboActivo && temporadaModal.aplica && (
                <div
                  style={{
                    marginTop: '6px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: '#9F1239',
                    background: '#FFF1F2',
                    border: '1px solid #FECDD3',
                    borderRadius: '10px',
                    padding: '6px 10px',
                    lineHeight: 1.4,
                  }}
                >
                  🌹 Precio de temporada {temporadaModal.etiqueta} ({temporadaModal.porcentaje > 0 ? '+' : ''}
                  {temporadaModal.porcentaje}%) para entregas el {fechaCortaTemporada(entregaUnificada.fechaEntrega)}. Precio
                  normal: ${temporadaModal.pvpOriginal.toFixed(2)}.
                </div>
              )}
              {!esComboActivo && avisoTemporadaModal && (
                <div style={{ marginTop: '6px', fontSize: '0.76rem', color: '#9F1239', lineHeight: 1.4 }}>
                  🌹 {avisoTemporadaModal.texto}
                </div>
              )}
            </div>

            {/* Aviso Informativo de Modalidad de Renta de Mobiliario */}
            {producto.esRenta && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '11px 14px',
                  borderRadius: '12px',
                  background: '#FFFBEB',
                  border: '1.5px solid #FCD34D',
                  color: '#78350F',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    flexWrap: 'wrap',
                    marginBottom: '4px',
                  }}
                >
                  <strong style={{ fontSize: '0.82rem', color: '#92400E' }}>
                    🪑 Modalidad: Renta de Mobiliario para Eventos
                  </strong>
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: '#FFFFFF',
                      border: '1px solid #FDE68A',
                      color: '#B45309',
                      padding: '2px 8px',
                      borderRadius: '999px',
                    }}
                  >
                    {producto.rentaConfig?.periodo || 'Por evento (24h)'}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.78rem', lineHeight: 1.45, color: '#78350F' }}>
                  {producto.rentaConfig?.nota_condiciones ||
                    'Mobiliario entregado en calidad de alquiler para tu evento. Coordinamos la entrega y el retiro al finalizar.'}
                  {producto.rentaConfig?.deposito_garantia_usd &&
                  producto.rentaConfig.deposito_garantia_usd > 0
                    ? ` (Garantía reembolsable: $${producto.rentaConfig.deposito_garantia_usd.toFixed(2)}).`
                    : ''}
                </p>
              </div>
            )}

            {/* Configurador Interactivo de Set / Combo para Eventos */}
            {esComboActivo && (
              <div
                style={{
                  marginBottom: '16px',
                  padding: '14px',
                  background: 'linear-gradient(180deg, #FDFCFE 0%, #FAF7FF 100%)',
                  border: '1.5px solid #DDD6FE',
                  borderRadius: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                {/* Conmutador: Set Completo vs Personalizar */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(135px, 100%), 1fr))',
                    gap: '6px',
                    background: '#EDE9FE',
                    padding: '4px',
                    borderRadius: '10px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModoCompraCombo('set_completo')}
                    title="Llevar el Set Completo con precio especial de paquete"
                    aria-label="Seleccionar Set Completo"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: modoCompraCombo === 'set_completo' ? '#5B21B6' : 'transparent',
                      color: modoCompraCombo === 'set_completo' ? '#FFFFFF' : '#4C1D95',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow:
                        modoCompraCombo === 'set_completo'
                          ? '0 2px 6px rgba(91, 33, 182, 0.25)'
                          : 'none',
                    }}
                  >
                    <Gift size={15} />
                    <span>Set Completo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoCompraCombo('personalizado')}
                    title="Personalizar tamaños y cantidades individuales del evento"
                    aria-label="Personalizar elementos"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      background: modoCompraCombo === 'personalizado' ? '#18181B' : 'transparent',
                      color: modoCompraCombo === 'personalizado' ? '#FFFFFF' : '#3F3F46',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow:
                        modoCompraCombo === 'personalizado'
                          ? '0 2px 6px rgba(24, 24, 27, 0.22)'
                          : 'none',
                    }}
                  >
                    <Sliders size={15} />
                    <span>Personalizar</span>
                  </button>
                </div>

                <div style={{ fontSize: '0.78rem', color: '#52525B', lineHeight: 1.4 }}>
                  {modoCompraCombo === 'set_completo' ? (
                    <span>
                      Incluye todas las piezas mostradas con{' '}
                      <strong style={{ color: '#5B21B6' }}>
                        descuento especial de Set (${resumenFinancieroCombo.ahorroSet.toFixed(2)} de ahorro)
                      </strong>
                      . Haz clic en <strong>Personalizar</strong> si deseas elegir tamaños o cantidades a medida.
                    </span>
                  ) : (
                    <span>
                      Elige el <strong>tamaño</strong> y la <strong>cantidad</strong> de cada elemento (pon{' '}
                      <code>0</code> si no requieres alguno). Se suman los costos reales aplicando descuentos por volumen automáticamente.
                    </span>
                  )}
                </div>

                {/* Lista de elementos individuales del Set */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {componentesComboResueltos.map((fila) => {
                    const escalasVar = fila.varElegida.escalasVolumen ?? [];
                    const excluido = modoCompraCombo === 'personalizado' && fila.cantidadElegida === 0;
                    const pvpUnitSinDesc =
                      modoCompraCombo === 'personalizado'
                        ? fila.calcPersonalizado.pvpUnitarioNominal
                        : fila.pvpBaseSetUnit;
                    const pvpUnitConDesc =
                      modoCompraCombo === 'personalizado'
                        ? fila.calcPersonalizado.pvpUnitarioFinal
                        : fila.pvpBaseSetUnit;
                    const subtotalElemento =
                      modoCompraCombo === 'personalizado'
                        ? fila.calcPersonalizado.subtotalLineaFinal
                        : fila.subtotalBaseNominal;

                    return (
                      <div
                        key={`${fila.comp.producto_id}-${fila.idx}`}
                        style={{
                          background: excluido ? '#F4F4F5' : '#FFFFFF',
                          border: excluido ? '1px dashed #D4D4D8' : '1px solid #E4E4E7',
                          borderRadius: '12px',
                          padding: '10px 12px',
                          opacity: excluido ? 0.68 : 1,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            justifyContent: 'space-between',
                          }}
                        >
                          {/* Miniatura con vista ampliada */}
                          <button
                            type="button"
                            onClick={() => abrirInspeccionExtra(fila.prodHijo)}
                            title={`Ver foto ampliada de ${fila.prodHijo.nombre}`}
                            aria-label={`Ver foto de ${fila.prodHijo.nombre}`}
                            style={{
                              position: 'relative',
                              width: '54px',
                              height: '54px',
                              borderRadius: '10px',
                              overflow: 'hidden',
                              border: '1px solid #E4E4E7',
                              padding: 0,
                              background: '#F4F4F5',
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                          >
                            <img
                              src={fila.miniatura}
                              alt={fila.prodHijo.nombre}
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                bottom: '2px',
                                right: '2px',
                                background: 'rgba(24,24,27,0.72)',
                                color: '#FFFFFF',
                                borderRadius: '999px',
                                padding: '2px 4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                              }}
                            >
                              <Eye size={10} />
                            </span>
                          </button>

                          {/* Nombre y precio individual */}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div
                              style={{
                                fontSize: '0.86rem',
                                fontWeight: 700,
                                color: '#18181B',
                                lineHeight: 1.25,
                              }}
                            >
                              {modoCompraCombo === 'set_completo' && (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    background: '#EDE9FE',
                                    color: '#5B21B6',
                                    borderRadius: '6px',
                                    padding: '1px 6px',
                                    fontSize: '0.74rem',
                                    fontWeight: 800,
                                    marginRight: '6px',
                                  }}
                                >
                                  {fila.comp.cantidad_base}×
                                </span>
                              )}
                              {fila.prodHijo.nombreBase || fila.prodHijo.nombre}
                              {fila.esRentaHijo && (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    marginLeft: '6px',
                                    padding: '1px 7px',
                                    borderRadius: '999px',
                                    fontSize: '0.68rem',
                                    fontWeight: 700,
                                    background: '#FEF3C7',
                                    color: '#92400E',
                                    border: '1px solid #FDE68A',
                                    verticalAlign: 'middle',
                                  }}
                                >
                                  🪑 Renta
                                </span>
                              )}
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: '6px',
                                marginTop: '3px',
                                fontSize: '0.76rem',
                                color: '#52525B',
                              }}
                            >
                              {modoCompraCombo === 'set_completo' &&
                                fila.prodHijo.variantes.length > 1 && (
                                  <span
                                    style={{
                                      background: '#F4F4F5',
                                      color: '#3F3F46',
                                      padding: '1px 7px',
                                      borderRadius: '999px',
                                      fontWeight: 600,
                                    }}
                                  >
                                    {fila.varBaseSet.nombre}
                                  </span>
                                )}
                              <span>
                                Unitario:{' '}
                                {modoCompraCombo === 'personalizado' &&
                                fila.calcPersonalizado.tieneDescuentoVolumen ? (
                                  <>
                                    <span
                                      style={{
                                        textDecoration: 'line-through',
                                        opacity: 0.6,
                                        marginRight: '4px',
                                      }}
                                    >
                                      ${pvpUnitSinDesc.toFixed(2)}
                                    </span>
                                    <strong style={{ color: '#047857' }}>
                                      ${pvpUnitConDesc.toFixed(2)}
                                    </strong>
                                  </>
                                ) : (
                                  <strong>${pvpUnitSinDesc.toFixed(2)}</strong>
                                )}
                              </span>
                            </div>
                          </div>

                          {/* Subtotal o Controles de Cantidad */}
                          {modoCompraCombo === 'set_completo' ? (
                            <div style={{ textAlign: 'right', flexShrink: 0 }}>
                              <div
                                style={{
                                  fontSize: '0.86rem',
                                  fontWeight: 700,
                                  color: '#27272A',
                                }}
                              >
                                ${subtotalElemento.toFixed(2)}
                              </div>
                              {fila.comp.cantidad_base > 1 && (
                                <div style={{ fontSize: '0.68rem', color: '#71717A' }}>
                                  ({fila.comp.cantidad_base} × ${fila.pvpBaseSetUnit.toFixed(2)})
                                </div>
                              )}
                            </div>
                          ) : (
                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'flex-end',
                                gap: '4px',
                                flexShrink: 0,
                              }}
                            >
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  border: '1px solid #D4D4D8',
                                  borderRadius: '999px',
                                  background: '#FFFFFF',
                                  overflow: 'hidden',
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSeleccionCombo((prev) => ({
                                      ...prev,
                                      [fila.idx]: {
                                        sku: fila.varElegida.sku,
                                        cantidad: Math.max(0, fila.cantidadElegida - 1),
                                      },
                                    }))
                                  }
                                  title="Disminuir cantidad"
                                  aria-label={`Disminuir cantidad de ${fila.prodHijo.nombre}`}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    minWidth: '36px',
                                    minHeight: '36px',
                                    padding: '6px 10px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#27272A',
                                  }}
                                >
                                  <Minus size={14} />
                                </button>
                                <span
                                  style={{
                                    minWidth: '26px',
                                    textAlign: 'center',
                                    fontSize: '0.84rem',
                                    fontWeight: 800,
                                    color: '#18181B',
                                  }}
                                >
                                  {fila.cantidadElegida}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSeleccionCombo((prev) => ({
                                      ...prev,
                                      [fila.idx]: {
                                        sku: fila.varElegida.sku,
                                        cantidad: fila.cantidadElegida + 1,
                                      },
                                    }))
                                  }
                                  title="Aumentar cantidad"
                                  aria-label={`Aumentar cantidad de ${fila.prodHijo.nombre}`}
                                  style={{
                                    border: 'none',
                                    background: 'transparent',
                                    minWidth: '36px',
                                    minHeight: '36px',
                                    padding: '6px 10px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#27272A',
                                  }}
                                >
                                  <Plus size={14} />
                                </button>
                              </div>
                              <span
                                style={{
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  color: excluido ? '#A1A1AA' : '#18181B',
                                }}
                              >
                                {excluido ? 'No incluido' : `$${subtotalElemento.toFixed(2)}`}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Selector de Variación (S / M / L / XL) en modo Personalizar */}
                        {modoCompraCombo === 'personalizado' &&
                          fila.prodHijo.variantes.length > 1 && (
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '6px',
                                paddingTop: '6px',
                                borderTop: '1px dashed #F4F4F5',
                              }}
                            >
                              {fila.prodHijo.variantes.map((vHijo) => {
                                const activaVar = vHijo.sku === fila.varElegida.sku;
                                return (
                                  <button
                                    key={vHijo.sku}
                                    type="button"
                                    onClick={() =>
                                      setSeleccionCombo((prev) => ({
                                        ...prev,
                                        [fila.idx]: {
                                          sku: vHijo.sku,
                                          cantidad:
                                            fila.cantidadElegida > 0 ? fila.cantidadElegida : 1,
                                        },
                                      }))
                                    }
                                    title={`Elegir ${vHijo.nombre} ($${vHijo.pvp.toFixed(2)})`}
                                    aria-label={`Elegir ${vHijo.nombre}`}
                                    style={{
                                      padding: '7px 12px',
                                      minHeight: '34px',
                                      borderRadius: '999px',
                                      border: activaVar
                                        ? '1.5px solid #18181B'
                                        : '1px solid #E4E4E7',
                                      background: activaVar ? '#18181B' : '#FAFAFA',
                                      color: activaVar ? '#FFFFFF' : '#3F3F46',
                                      fontSize: '0.75rem',
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    {vHijo.nombre} · ${vHijo.pvp.toFixed(2)}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                        {/* Etiquetas de descuento por volumen del componente */}
                        {escalasVar.length > 0 && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '6px',
                              alignItems: 'center',
                            }}
                          >
                            {escalasVar.map((esc, idxEsc) => {
                              const activaEsc =
                                modoCompraCombo === 'personalizado' &&
                                fila.calcPersonalizado.escalaAplicada?.min_cantidad ===
                                  esc.min_cantidad;
                              return (
                                <span
                                  key={idxEsc}
                                  style={{
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    background: activaEsc ? '#DCFCE7' : '#F0FDF4',
                                    color: '#047857',
                                    border: activaEsc
                                      ? '1px solid #34D399'
                                      : '1px dashed #A7F3D0',
                                  }}
                                >
                                  🏷️ {describirEscalaVolumen(esc, pvpUnitSinDesc)}{' '}
                                  {activaEsc ? '✓ Aplicado' : ''}
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Resumen Financiero del Set / Selección */}
                <div
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid #DDD6FE',
                    borderRadius: '10px',
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    fontSize: '0.8rem',
                  }}
                >
                  {modoCompraCombo === 'set_completo' ? (
                    <>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          color: '#71717A',
                        }}
                      >
                        <span>Suma de elementos por separado:</span>
                        <span style={{ textDecoration: 'line-through' }}>
                          ${resumenFinancieroCombo.sumaSetNominal.toFixed(2)}
                        </span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontWeight: 800,
                          color: '#5B21B6',
                          fontSize: '0.9rem',
                        }}
                      >
                        <span>
                          Precio Set Completo (-{resumenFinancieroCombo.porcentajeDescuentoSet}%):
                        </span>
                        <span>${resumenFinancieroCombo.pvpSet.toFixed(2)}</span>
                      </div>
                    </>
                  ) : resumenFinancieroCombo.coincideExactoConSetBase &&
                    resumenFinancieroCombo.pvpSet <
                      resumenFinancieroCombo.sumaPersonalizadaFinal ? (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        color: '#5B21B6',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                      }}
                    >
                      <ShieldCheck size={16} />
                      <span>
                        Tu selección coincide con el Set Completo: aplicamos automáticamente la tarifa preferencial de{' '}
                        <strong>${resumenFinancieroCombo.pvpSet.toFixed(2)}</strong>.
                      </span>
                    </div>
                  ) : (
                    <>
                      {resumenFinancieroCombo.ahorroVolumenPersonalizado > 0 && (
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            color: '#047857',
                            fontWeight: 600,
                          }}
                        >
                          <span>Ahorro automático por cantidad:</span>
                          <span>
                            -${resumenFinancieroCombo.ahorroVolumenPersonalizado.toFixed(2)}
                          </span>
                        </div>
                      )}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontWeight: 800,
                          color: '#18181B',
                          fontSize: '0.9rem',
                        }}
                      >
                        <span>
                          Total selección ({resumenFinancieroCombo.totalPiezasPersonalizadas}{' '}
                          {resumenFinancieroCombo.totalPiezasPersonalizadas === 1
                            ? 'pieza'
                            : 'piezas'}
                          ):
                        </span>
                        <span>${resumenFinancieroCombo.sumaPersonalizadaFinal.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {!esComboActivo && producto.variantes.length > 1 && (
              <div
                style={{
                  marginBottom: '16px',
                  padding: '12px 14px',
                  background: '#FAF8F5',
                  border: '1px solid #EAE6DF',
                  borderRadius: '14px',
                }}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#52525B',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    marginBottom: '8px',
                  }}
                >
                  Presentación / Tamaño
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {producto.variantes.map((v) => {
                    const activa = v.sku === varianteSeleccionada.sku;
                    return (
                      <button
                        key={v.sku}
                        type="button"
                        onClick={() => seleccionarVarianteModal(v)}
                        title={`Seleccionar ${v.nombre} ($${v.pvp.toFixed(2)})`}
                        aria-label={`Seleccionar ${v.nombre}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '7px 12px',
                          borderRadius: '999px',
                          border: activa ? '1.5px solid #27272A' : '1px solid #E4E4E7',
                          background: activa ? '#27272A' : '#FFFFFF',
                          color: activa ? '#FFFFFF' : '#27272A',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <span>{v.nombre.trim()}</span>
                        <span
                          style={{
                            fontWeight: 700,
                            opacity: activa ? 0.9 : 0.72,
                          }}
                        >
                          ${v.pvp.toFixed(2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Cantidad y Escalas de Descuento por Volumen (Producto Individual) */}
            {!esComboActivo && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '10px 14px',
                  background:
                    (varianteSeleccionada.escalasVolumen?.length ?? 0) > 0 ? '#F0FDF4' : '#FAF8F5',
                  border:
                    (varianteSeleccionada.escalasVolumen?.length ?? 0) > 0
                      ? '1px solid #A7F3D0'
                      : '1px solid #EAE6DF',
                  borderRadius: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <span
                      style={{
                        display: 'block',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        color: '#3F3F46',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                      }}
                    >
                      Cantidad
                    </span>
                    {calculoVolumenIndividual.tieneDescuentoVolumen && (
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          color: '#047857',
                        }}
                      >
                        ✓ Ahorras ${calculoVolumenIndividual.ahorroTotalLinea.toFixed(2)} por volumen
                      </span>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      border: '1px solid #D4D4D8',
                      borderRadius: '999px',
                      background: '#FFFFFF',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setCantidadModal((prev) => Math.max(1, prev - 1))}
                      title="Disminuir cantidad"
                      aria-label="Disminuir cantidad"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        minWidth: '38px',
                        minHeight: '38px',
                        padding: '6px 10px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#27272A',
                      }}
                    >
                      <Minus size={15} />
                    </button>
                    <span
                      style={{
                        minWidth: '30px',
                        textAlign: 'center',
                        fontSize: '0.9rem',
                        fontWeight: 800,
                        color: '#18181B',
                      }}
                    >
                      {cantidadModal}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCantidadModal((prev) => prev + 1)}
                      title="Aumentar cantidad"
                      aria-label="Aumentar cantidad"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        minWidth: '38px',
                        minHeight: '38px',
                        padding: '6px 10px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#27272A',
                      }}
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>

                {varianteSeleccionada.escalasVolumen &&
                  varianteSeleccionada.escalasVolumen.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '6px',
                        paddingTop: '6px',
                        borderTop: '1px dashed #A7F3D0',
                      }}
                    >
                      {varianteSeleccionada.escalasVolumen.map((esc, idxEsc) => {
                        const activaEsc =
                          calculoVolumenIndividual.escalaAplicada?.min_cantidad ===
                          esc.min_cantidad;
                        return (
                          <button
                            key={idxEsc}
                            type="button"
                            onClick={() => setCantidadModal(esc.min_cantidad)}
                            title={`Seleccionar ${esc.min_cantidad} unidades para activar este descuento`}
                            aria-label={`Aplicar descuento llevando ${esc.min_cantidad} unidades`}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '999px',
                              border: activaEsc ? '1.5px solid #059669' : '1px solid #6EE7B7',
                              background: activaEsc ? '#059669' : '#FFFFFF',
                              color: activaEsc ? '#FFFFFF' : '#047857',
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            🏷️{' '}
                            {describirEscalaVolumen(
                              esc,
                              varianteSeleccionada.pvpNominalSinVolumen ??
                                varianteSeleccionada.pvp
                            )}{' '}
                            {activaEsc ? '✓' : ''}
                          </button>
                        );
                      })}
                    </div>
                  )}
              </div>
            )}

            {varianteSeleccionada.detalle &&
              !varianteSeleccionada.detalle.toLowerCase().includes('payphone') &&
              !varianteSeleccionada.detalle.toLowerCase().includes('tarjeta') && (
                <div
                  className="detalle-variante-destacado"
                  style={{
                    background: 'rgba(235, 78, 126, 0.08)',
                    borderLeft: '3px solid #eb4e7e',
                    padding: '9px 14px',
                    borderRadius: '6px',
                    margin: '10px 0 14px',
                    fontSize: '0.92rem',
                    fontWeight: 500,
                    color: 'var(--tinta-fuerte, #222)',
                  }}
                >
                  ✨ <strong>Detalle:</strong> {varianteSeleccionada.detalle}
                </div>
              )}

            {/* Composición / Receta del Producto (solo visible cuando tiene al menos un componente > 0) */}
            {textoComposicionActiva && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  background: '#F2F6F3',
                  border: '1px solid #C8DDD0',
                  borderLeft: '3.5px solid #2F4737',
                  padding: '9px 13px',
                  borderRadius: '10px',
                  margin: '0 0 14px',
                  fontSize: '0.84rem',
                  color: '#1F3A2A',
                  lineHeight: 1.4,
                }}
              >
                <span style={{ flexShrink: 0 }} aria-hidden="true">
                  🌸
                </span>
                <div>
                  <strong style={{ fontWeight: 800 }}>Composición:</strong>{' '}
                  <span>{textoComposicionActiva}</span>
                </div>
              </div>
            )}

            {/* Receta Botánica (BOM) */}
            {varianteSeleccionada.recetaBom && (
              <div className="caja-receta-bom">
                <Sparkles size={15} className="icono-bom" />
                <div>
                  <strong>Composición Floral (BOM):</strong>
                  <p>{varianteSeleccionada.recetaBom}</p>
                </div>
              </div>
            )}

            {/* Personalización Floral Obligatoria al Comprar (Colores, Combinación de Flores, Orquídeas, Base/Papel e Indicaciones) */}
            {personalizacionFloralActiva && configPersonalizacionFloral && (() => {
              const modosFlor = obtenerModosFlorDisponibles(configPersonalizacionFloral);
              const coloresHabilitados = coloresConInventario;
              const inventarioActivo = Boolean(inventarioColores?.tieneInventarioRegistrado);
              const coloresEnStockUI = inventarioActivo
                ? coloresHabilitados.filter((c) => c.disponibleEnInventario)
                : coloresHabilitados;
              const coloresBajoConfUI = inventarioActivo
                ? coloresHabilitados.filter((c) => c.bajoConfirmacion)
                : [];
              const pideColoresRosas =
                !mismosColoresFoto &&
                modoRequiereColoresRosas(modoFloresSel, configPersonalizacionFloral);
              const maxColoresRosasEfectivo = obtenerMaxColoresRosasParaModo(
                configPersonalizacionFloral,
                modoFloresSel
              );
              const tipoEnvEfectivo: TipoEnvoltorioSeleccionado | null =
                resolverTipoEnvoltorioSeleccionable(configPersonalizacionFloral);
              const opcionesBaseDisponibles = obtenerOpcionesColorEnvoltorio(tipoEnvEfectivo).filter(
                (op) => configPersonalizacionFloral.coloresBaseDisponibles.includes(op.id)
              );
              const rotuloTipoEnv = tipoEnvEfectivo
                ? obtenerEtiquetaTipoEnvoltorio(tipoEnvEfectivo)
                : '';
              const tieneOpcionesColorOEnvoltorio = Boolean(
                modosFlor.length > 1 ||
                  modoRequiereColoresRosas(modoFloresSel, configPersonalizacionFloral) ||
                  (tipoEnvEfectivo && opcionesBaseDisponibles.length > 0) ||
                  configPersonalizacionFloral.orquideasMax > 0
              );
              const resumenActual = formatearResumenPersonalizacionFloral({
                mismosColoresFoto,
                fotoReferenciaUrl: fotos[indiceFotoSeguro],
                fotoReferenciaIndice: indiceFotoSeguro + 1,
                fotoReferenciaTotal: fotos.length,
                modoFlores: modoFloresSel,
                coloresRosas: coloresRosasSel,
                coloresBajoConfirmacion: coloresElegidosBajoConfirmacion,
                coloresEnOferta: descuentoColorOferta.aplicaDescuento
                  ? descuentoColorOferta.coloresOfertaElegidos
                  : [],
                descuentoColorOfertaPct: descuentoColorOferta.aplicaDescuento
                  ? descuentoColorOferta.porcentajeDescuento
                  : undefined,
                cantidadOrquideas: cantidadOrquideasSel,
                colorOrquidea: colorOrquideaSel,
                tipoEnvoltorio: tipoEnvEfectivo,
                tipoEnvoltorioEtiqueta: tipoEnvEfectivo ? rotuloTipoEnv : undefined,
                colorBasePapel: tipoEnvEfectivo ? colorBasePapelSel : null,
                mensajeCinta: incluyeCintaProducto
                  ? modoMensajeCinta === 'personalizada'
                    ? mensajeCintaPersonalizada
                    : mensajeCintaCatalogo
                  : undefined,
                esCintaPersonalizada:
                  incluyeCintaProducto && modoMensajeCinta === 'personalizada',
                indicacionesAdicionales,
              });

              return (
                <div
                  ref={personalizacionRef}
                  id="bloque-personalizacion-floral-modal"
                  style={{
                    marginBottom: '16px',
                    padding: '14px',
                    borderRadius: '14px',
                    background: '#FFFDFB',
                    border: errorPersonalizacion
                      ? '2px solid #DC2626'
                      : '1.5px solid #F3D6E0',
                    boxShadow: errorPersonalizacion
                      ? '0 0 0 3px rgba(220, 38, 38, 0.12)'
                      : '0 4px 14px rgba(190, 24, 93, 0.06)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  {/* Encabezado y aviso de elaboración a medida */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          fontSize: '0.88rem',
                          fontWeight: 800,
                          color: '#1F1C19',
                        }}
                      >
                        <Palette size={16} color="#BE185D" />
                        <span>1. Personaliza tu Arreglo</span>
                      </span>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          color:
                            tieneOpcionesColorOEnvoltorio && !mismosColoresFoto
                              ? '#9D174D'
                              : '#2B4A36',
                          background:
                            tieneOpcionesColorOEnvoltorio && !mismosColoresFoto
                              ? '#FDF2F8'
                              : '#F2F6F3',
                          border:
                            tieneOpcionesColorOEnvoltorio && !mismosColoresFoto
                              ? '1px solid #FBCFE8'
                              : '1px solid #C8DDD0',
                          padding: '2px 8px',
                          borderRadius: '999px',
                        }}
                      >
                        {!tieneOpcionesColorOEnvoltorio
                          ? 'Opcional'
                          : mismosColoresFoto
                            ? '✓ Como la foto'
                            : 'Requerido para comprar'}
                      </span>
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.78rem',
                        color: '#57524C',
                        lineHeight: 1.4,
                      }}
                    >
                      {!tieneOpcionesColorOEnvoltorio && textoComposicionActiva ? (
                        <>
                          🌸 <strong>Composición definida:</strong> {textoComposicionActiva}.{' '}
                          Puedes añadir indicaciones adicionales si lo deseas.
                        </>
                      ) : resumenRecetaActiva.tieneReceta && !resumenRecetaActiva.incluyeRosas ? (
                        <>
                          ✨ <strong>Personaliza los detalles de tu arreglo.</strong>{' '}
                          Elige las opciones disponibles o solicita los mismos colores de la foto.
                        </>
                      ) : (
                        <>
                          ✨ <strong>Colores y decoración según la ocasión.</strong>{' '}
                          Elige tu combinación ideal o solicita los mismos colores de la foto.
                        </>
                      )}
                    </p>
                    {urlAlbumEjemplos && (
                      <a
                        href={urlAlbumEjemplos}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Abrir galería de Google Photos con más ejemplos reales de colores y diseños"
                        aria-label="Ver más ejemplos en Google Photos"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          alignSelf: 'flex-start',
                          marginTop: '3px',
                          padding: '5px 10px',
                          borderRadius: '999px',
                          background: '#FDF2F8',
                          border: '1px solid #FBCFE8',
                          color: '#9D174D',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          textDecoration: 'none',
                        }}
                      >
                        <Images size={13} />
                        <span>Ver más ejemplos en Google Photos</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                  </div>

                  {/* Opción rápida: Mismos colores de la foto vs Elegir colores */}
                  {tieneOpcionesColorOEnvoltorio && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(min(155px, 100%), 1fr))',
                      gap: '8px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setMismosColoresFoto(true);
                        setErrorPersonalizacion(null);
                      }}
                      title="Mantener exactamente los mismos colores y papel de la foto"
                      aria-pressed={mismosColoresFoto}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                        padding: '10px 12px',
                        borderRadius: '11px',
                        border: mismosColoresFoto
                          ? '2px solid #2F4737'
                          : '1.5px solid #D5CFC4',
                        background: mismosColoresFoto ? '#2F4737' : '#FFFFFF',
                        color: mismosColoresFoto ? '#FFFFFF' : '#1F1C19',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {mismosColoresFoto ? <Check size={15} /> : <Camera size={15} />}
                      <span>Mismos colores de la foto</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setMismosColoresFoto(false);
                        setErrorPersonalizacion(null);
                      }}
                      title="Elegir colores de rosas, flores y color base/papel"
                      aria-pressed={!mismosColoresFoto}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                        padding: '10px 12px',
                        borderRadius: '11px',
                        border: !mismosColoresFoto
                          ? '2px solid #BE185D'
                          : '1.5px solid #D5CFC4',
                        background: !mismosColoresFoto ? '#FDF2F8' : '#FFFFFF',
                        color: !mismosColoresFoto ? '#9D174D' : '#1F1C19',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <Palette size={15} />
                      <span>Elegir mis colores</span>
                    </button>
                  </div>
                  )}

                  {mismosColoresFoto ? (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: '#F0FDF4',
                        border: '1px solid #BBF7D0',
                        color: '#166534',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img
                          src={fotos[indiceFotoSeguro] || fotos[0]}
                          alt={`Foto ${indiceFotoSeguro + 1} seleccionada de referencia`}
                          style={{
                            width: '54px',
                            height: '54px',
                            objectFit: 'cover',
                            borderRadius: '8px',
                            border: '2px solid #2F4737',
                            flexShrink: 0,
                            background: '#FFFFFF',
                          }}
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 800 }}>
                            <Check size={14} style={{ flexShrink: 0 }} />
                            <span>
                              Foto adjunta al pedido{fotos.length > 1 ? ` (Foto ${indiceFotoSeguro + 1} de ${fotos.length})` : ''}
                            </span>
                          </span>
                          <span style={{ fontWeight: 500, lineHeight: 1.35 }}>
                            Elaboraremos tu arreglo respetando exactamente los colores de flores y presentación de esta foto.
                          </span>
                        </div>
                      </div>

                      {fotos.length > 1 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.71rem', color: '#15803D', fontWeight: 700 }}>
                            Cambiar foto de referencia:
                          </span>
                          {fotos.map((urlMini, idxMini) => {
                            const activaMini = idxMini === indiceFotoSeguro;
                            return (
                              <button
                                key={`ref-mini-${idxMini}`}
                                type="button"
                                onClick={() => cambiarFotoActiva(idxMini)}
                                title={`Usar Foto ${idxMini + 1} de ${fotos.length} como referencia`}
                                aria-label={`Seleccionar Foto ${idxMini + 1}`}
                                style={{
                                  padding: 0,
                                  width: '36px',
                                  height: '36px',
                                  borderRadius: '7px',
                                  overflow: 'hidden',
                                  border: activaMini ? '2px solid #2F4737' : '1px solid #BBF7D0',
                                  boxShadow: activaMini ? '0 0 0 2px rgba(47, 71, 55, 0.25)' : 'none',
                                  cursor: 'pointer',
                                  background: '#FFFFFF',
                                }}
                              >
                                <img
                                  src={urlMini}
                                  alt={`Opción Foto ${idxMini + 1}`}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Combinación de flores (si el producto tiene >1 modalidad) */}
                      {modosFlor.length > 1 && (
                        <div>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              color: '#221E1B',
                              marginBottom: '6px',
                            }}
                          >
                            Combinación de flores *
                          </span>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                            {modosFlor.map((modo) => {
                              const activo = modoFloresSel === modo.id;
                              return (
                                <button
                                  key={modo.id}
                                  type="button"
                                  onClick={() => {
                                    const maxModo = obtenerMaxColoresRosasParaModo(
                                      configPersonalizacionFloral,
                                      modo.id
                                    );
                                    setModoFloresSel(modo.id);
                                    if (maxModo <= 0) {
                                      setColoresRosasSel([]);
                                    } else {
                                      setColoresRosasSel((prev) =>
                                        prev.length > maxModo ? prev.slice(0, maxModo) : prev
                                      );
                                    }
                                    setErrorPersonalizacion(null);
                                  }}
                                  aria-pressed={activo}
                                  style={{
                                    padding: '8px 12px',
                                    borderRadius: '10px',
                                    border: activo
                                      ? '1.5px solid #2F4737'
                                      : '1px solid #D5CFC4',
                                    background: activo ? '#2F4737' : '#FFFFFF',
                                    color: activo ? '#FFFFFF' : '#221E1B',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                  }}
                                >
                                  {activo && <Check size={13} />}
                                  <span>
                                    {modo.id === 'segun_evento'
                                      ? '🎉 '
                                      : modo.id === 'solo_girasoles'
                                      ? '🌻 '
                                      : modo.id === 'girasoles_y_rosas'
                                      ? '🌻🌹 '
                                      : '🌹 '}
                                    {modo.etiqueta}
                                  </span>
                                  {(modo.id === 'solo_girasoles' ||
                                    modo.id === 'girasoles_y_rosas') &&
                                    estadoGirasolesInventario.enOferta && (
                                      <span
                                        style={{
                                          fontSize: '0.65rem',
                                          fontWeight: 800,
                                          padding: '1px 6px',
                                          borderRadius: '999px',
                                          background: activo ? '#FFFFFF' : '#DCFCE7',
                                          color: '#15803D',
                                          border: activo ? 'none' : '1px solid #86EFAC',
                                        }}
                                      >
                                        -{estadoGirasolesInventario.porcentajeDescuentoOferta}%
                                      </span>
                                    )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {modoFloresSel === 'segun_evento' && (
                        <div
                          style={{
                            padding: '8px 11px',
                            borderRadius: '10px',
                            background: '#F4F8F5',
                            border: '1px solid #C8DDD0',
                            color: '#1F3528',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            lineHeight: 1.45,
                          }}
                        >
                          🎉 <strong>Colores y composición floral según el evento:</strong> Se puede
                          combinar: rosas, hortensias, alhelí, eucalipto, gerberas, girasoles,
                          claveles, etc. Indícanos la paleta o temática de tu evento en las
                          indicaciones adicionales.
                        </div>
                      )}

                      {/* Aviso de oferta / confirmación en Girasoles (Solo Girasoles o Girasoles y Rosas) */}
                      {(modoFloresSel === 'solo_girasoles' ||
                        modoFloresSel === 'girasoles_y_rosas') && (
                        <>
                          {estadoGirasolesInventario.enOferta && (
                            <div
                              role="status"
                              style={{
                                padding: '8px 11px',
                                borderRadius: '10px',
                                background: '#ECFDF5',
                                border: '1.5px solid #10B981',
                                color: '#065F46',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                lineHeight: 1.4,
                              }}
                            >
                              🌻 <strong>¡Girasoles en oferta (-{estadoGirasolesInventario.porcentajeDescuentoOferta}%)!</strong>{' '}
                              {descuentoColorOferta.aplicaDescuento
                                ? `Descuento automático de -${descuentoColorOferta.porcentajeDescuento}% aplicado (ahorras $${descuentoColorOferta.ahorroTotalLinea.toFixed(2)}).`
                                : 'Descuento automático disponible en tu arreglo con girasoles.'}
                            </div>
                          )}
                          {estadoGirasolesInventario.bajoConfirmacion && (
                            <div
                              role="status"
                              style={{
                                padding: '9px 11px',
                                borderRadius: '10px',
                                background: '#FFFBEB',
                                border: '1.5px solid #F59E0B',
                                color: '#78350F',
                                fontSize: '0.74rem',
                                lineHeight: 1.4,
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '7px',
                              }}
                            >
                              <AlertTriangle size={15} color="#D97706" style={{ flexShrink: 0, marginTop: '1px' }} />
                              <span>
                                <strong>Girasoles — Bajo confirmación o para reservas (1 día):</strong>{' '}
                                no constan en inventario para entrega inmediata hoy; verifica disponibilidad o reserva con 1 día de anticipación con la tienda.
                              </span>
                            </div>
                          )}
                        </>
                      )}

                      {/* Opciones rápidas claras cuando combina Girasoles + Rosas y límite > 1 */}
                      {pideColoresRosas &&
                        modoFloresSel === 'girasoles_y_rosas' &&
                        configPersonalizacionFloral.maxColoresRosas > 1 && (
                          <div
                            style={{
                              padding: '9px 11px',
                              borderRadius: '10px',
                              background: '#FEFCE8',
                              border: '1px solid #FDE047',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '6px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <span
                                style={{
                                  fontSize: '0.73rem',
                                  fontWeight: 800,
                                  color: '#854D0E',
                                }}
                              >
                                🌻 Girasoles incluidos (1/{configPersonalizacionFloral.maxColoresRosas} tonos)
                              </span>
                              <span
                                style={{
                                  fontSize: '0.69rem',
                                  fontWeight: 700,
                                  color: '#A16207',
                                }}
                              >
                                Te quedan {maxColoresRosasEfectivo === 1 ? '1 color' : `1 o ${maxColoresRosasEfectivo} colores`} de rosas
                              </span>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setModoFloresSel('solo_girasoles');
                                  setColoresRosasSel([]);
                                  setErrorPersonalizacion(null);
                                }}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '999px',
                                  border: '1px solid #CA8A04',
                                  background: '#FFFFFF',
                                  color: '#854D0E',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                🌻 Solo Girasoles
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setColoresRosasSel((prev) => prev.slice(0, 1));
                                  setErrorPersonalizacion(null);
                                }}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '999px',
                                  border:
                                    coloresRosasSel.length === 1
                                      ? '1.5px solid #2F4737'
                                      : '1px solid #D5CFC4',
                                  background:
                                    coloresRosasSel.length === 1 ? '#2F4737' : '#FFFFFF',
                                  color:
                                    coloresRosasSel.length === 1 ? '#FFFFFF' : '#221E1B',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                🌻 + 1 color de rosas
                              </button>
                              {maxColoresRosasEfectivo >= 2 && (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    border:
                                      coloresRosasSel.length === maxColoresRosasEfectivo
                                        ? '1.5px solid #2F4737'
                                        : '1px solid #E5E0D8',
                                    background:
                                      coloresRosasSel.length === maxColoresRosasEfectivo
                                        ? '#2F4737'
                                        : '#FFFFFF',
                                    color:
                                      coloresRosasSel.length === maxColoresRosasEfectivo
                                        ? '#FFFFFF'
                                        : '#57524C',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  🌻 + {maxColoresRosasEfectivo} colores de rosas
                                </span>
                              )}
                            </div>
                          </div>
                        )}

                      {/* Selector de Colores de Rosas */}
                      {pideColoresRosas && (
                        <div>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '6px',
                              marginBottom: '6px',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                color: '#221E1B',
                              }}
                            >
                              {modoFloresSel === 'girasoles_y_rosas'
                                ? maxColoresRosasEfectivo <= 1
                                  ? 'Color de rosas con girasoles (elige 1 color) *'
                                  : `Colores de rosas con girasoles (elige 1 o hasta ${maxColoresRosasEfectivo}) *`
                                : maxColoresRosasEfectivo <= 1
                                  ? 'Color de rosas (elige 1 color) *'
                                  : `Colores de rosas (elige hasta ${maxColoresRosasEfectivo} colores) *`}
                            </span>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                color: coloresRosasSel.length > 0 ? '#BE185D' : '#71717A',
                              }}
                            >
                              {coloresRosasSel.length > 0 ? (
                                <>
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px',
                                      padding: '1.5px 7px',
                                      borderRadius: '999px',
                                      background: '#FDF2F8',
                                      border: '1px solid #FBCFE8',
                                      color: '#9D174D',
                                    }}
                                  >
                                    <Check size={11} strokeWidth={3} />
                                    <span>
                                      {coloresRosasSel.join(', ')}
                                      {modoFloresSel === 'girasoles_y_rosas' ? ' + 🌻 Girasoles' : ''}
                                    </span>
                                  </span>
                                  <span>
                                    {coloresRosasSel.length}/{maxColoresRosasEfectivo}
                                  </span>
                                </>
                              ) : (
                                <span>
                                  {coloresRosasSel.length}/{maxColoresRosasEfectivo}
                                </span>
                              )}
                            </span>
                          </div>

                          {/* Aviso compacto si existen colores en oferta hoy en inventario (soporta % por color) */}
                          {(() => {
                            const coloresOfertaDisp = coloresEnStockUI.filter((c) => c.enOferta);
                            if (coloresOfertaDisp.length === 0) return null;
                            const pctsUnicos = Array.from(
                              new Set(coloresOfertaDisp.map((c) => c.porcentajeDescuentoOferta))
                            );
                            const todosIguales = pctsUnicos.length === 1;
                            return (
                              <div
                                style={{
                                  marginBottom: '8px',
                                  padding: '7px 10px',
                                  borderRadius: '10px',
                                  background: '#F0FDF4',
                                  border: '1px solid #BBF7D0',
                                  color: '#166534',
                                  fontSize: '0.72rem',
                                  lineHeight: 1.38,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                }}
                              >
                                <Tag size={13} color="#15803D" style={{ flexShrink: 0 }} />
                                <span>
                                  {todosIguales ? (
                                    <>
                                      <strong>Colores en oferta (-{pctsUnicos[0]}%):</strong> elige{' '}
                                      {coloresOfertaDisp.map((c) => c.etiqueta).join(', ')} y recibe{' '}
                                      <strong>{pctsUnicos[0]}% de descuento automático</strong> en tu arreglo.
                                    </>
                                  ) : (
                                    <>
                                      <strong>Colores en oferta:</strong> elige{' '}
                                      {coloresOfertaDisp
                                        .map((c) => `${c.etiqueta} (-${c.porcentajeDescuentoOferta}%)`)
                                        .join(', ')}{' '}
                                      y recibe <strong>descuento automático</strong> en tu arreglo.
                                    </>
                                  )}
                                </span>
                              </div>
                            );
                          })()}

                          {/* Colores disponibles hoy en el inventario del taller */}
                          {coloresEnStockUI.length > 0 && (
                            <div style={{ marginBottom: coloresBajoConfUI.length > 0 ? '10px' : 0 }}>
                              {inventarioActivo && (
                                <span
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    fontSize: '0.69rem',
                                    fontWeight: 700,
                                    color: '#166534',
                                    marginBottom: '6px',
                                  }}
                                >
                                  <span
                                    style={{
                                      width: '7px',
                                      height: '7px',
                                      borderRadius: '999px',
                                      background: '#16A34A',
                                      display: 'inline-block',
                                    }}
                                  />
                                  <span>Disponibles en inventario hoy</span>
                                </span>
                              )}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                                {coloresEnStockUI.map((col) => {
                                  const activo = coloresRosasSel.includes(col.etiqueta);
                                  const tieneMuestra = Boolean(col.imagenUrl);
                                  return (
                                    <div
                                      key={col.clave}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        borderRadius: '999px',
                                        border: activo
                                          ? '2px solid #9D174D'
                                          : '1px solid #DFD7CD',
                                        background: activo ? '#BE185D' : '#FFFFFF',
                                        boxShadow: activo
                                          ? '0 3px 10px rgba(190, 24, 93, 0.28)'
                                          : 'none',
                                        overflow: 'hidden',
                                        transition: 'background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease',
                                      }}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => toggleColorRosaCliente(col.etiqueta)}
                                        aria-pressed={activo}
                                        title={
                                          col.enOferta
                                            ? `Seleccionar color ${col.etiqueta} en oferta (-${col.porcentajeDescuentoOferta}% de descuento)`
                                            : inventarioActivo
                                            ? `Seleccionar color ${col.etiqueta} (disponible en inventario)`
                                            : `Seleccionar color ${col.etiqueta}`
                                        }
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                          padding: tieneMuestra
                                            ? '4px 9px 4px 5px'
                                            : '6px 11px',
                                          border: 'none',
                                          background: 'transparent',
                                          color: activo ? '#FFFFFF' : '#27272A',
                                          fontSize: '0.76rem',
                                          fontWeight: activo ? 700 : 600,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {col.imagenUrl ? (
                                          <img
                                            src={col.imagenUrl}
                                            alt={`Rosa ${col.etiqueta}`}
                                            style={{
                                              width: '22px',
                                              height: '22px',
                                              borderRadius: '50%',
                                              objectFit: 'cover',
                                              border: activo
                                                ? '1.5px solid #FFFFFF'
                                                : '1px solid rgba(0,0,0,0.16)',
                                              flexShrink: 0,
                                            }}
                                          />
                                        ) : (
                                          <span
                                            style={{
                                              width: '13px',
                                              height: '13px',
                                              borderRadius: '999px',
                                              background: col.colorHex,
                                              border: activo
                                                ? '2px solid #FFFFFF'
                                                : `1px solid ${col.bordeHex || 'rgba(0,0,0,0.2)'}`,
                                              boxShadow: activo ? '0 0 0 1px rgba(0,0,0,0.15)' : 'none',
                                              flexShrink: 0,
                                            }}
                                          />
                                        )}
                                        <span>{col.etiqueta}</span>
                                        {col.enOferta && (
                                          <span
                                            style={{
                                              fontSize: '0.65rem',
                                              fontWeight: 800,
                                              color: activo ? '#047857' : '#15803D',
                                              background: activo ? '#FFFFFF' : '#DCFCE7',
                                              border: activo
                                                ? '1px solid rgba(255,255,255,0.6)'
                                                : '1px solid #86EFAC',
                                              padding: '1px 6px',
                                              borderRadius: '999px',
                                              lineHeight: 1.25,
                                            }}
                                          >
                                            -{col.porcentajeDescuentoOferta}%
                                          </span>
                                        )}
                                        {activo && (
                                          <Check size={13} strokeWidth={3} color="#FFFFFF" />
                                        )}
                                      </button>
                                      {col.imagenUrl && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setMuestraColorModal({
                                              tipo: 'rosa',
                                              clave: col.clave,
                                              etiqueta: col.etiqueta,
                                              imagenUrl: col.imagenUrl!,
                                            });
                                          }}
                                          title={`Ver foto de muestra de Rosa ${col.etiqueta}`}
                                          aria-label={`Ver muestra de Rosa ${col.etiqueta}`}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            padding: '6px 8px 6px 6px',
                                            border: 'none',
                                            borderLeft: activo
                                              ? '1px solid rgba(255,255,255,0.32)'
                                              : '1px solid #EAE3DA',
                                            background: 'transparent',
                                            color: activo ? '#FFFFFF' : '#57524C',
                                            cursor: 'pointer',
                                          }}
                                        >
                                          <Eye size={13} />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Confirmación en vivo cuando se activa el descuento por color en oferta */}
                          {descuentoColorOferta.aplicaDescuento && (
                            <div
                              role="status"
                              style={{
                                marginBottom: coloresBajoConfUI.length > 0 ? '9px' : '2px',
                                padding: '8px 11px',
                                borderRadius: '10px',
                                background: '#ECFDF5',
                                border: '1.5px solid #10B981',
                                color: '#065F46',
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                lineHeight: 1.4,
                              }}
                            >
                              🎉 <strong>¡Descuento de -{descuentoColorOferta.porcentajeDescuento}% aplicado!</strong>{' '}
                              Ahorras{' '}
                              <strong>${descuentoColorOferta.ahorroTotalLinea.toFixed(2)}</strong> en
                              este arreglo por elegir color en oferta (
                              {descuentoColorOferta.coloresOfertaElegidos.join(', ')}).
                            </div>
                          )}

                          {descuentoColorOferta.tieneMezclaConColorRegular && (
                            <div
                              style={{
                                marginBottom: coloresBajoConfUI.length > 0 ? '9px' : '2px',
                                padding: '7px 10px',
                                borderRadius: '9px',
                                background: '#F8FAFC',
                                border: '1px dashed #CBD5E1',
                                color: '#475569',
                                fontSize: '0.72rem',
                                lineHeight: 1.38,
                              }}
                            >
                              💡 Elige únicamente colores con insignia de oferta para activar el
                              descuento automático en este arreglo.
                            </div>
                          )}

                          {/* Colores no presentes en el inventario actual -> Bajo confirmación o reservas (1 día) */}
                          {coloresBajoConfUI.length > 0 && (
                            <div>
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  fontSize: '0.69rem',
                                  fontWeight: 700,
                                  color: '#92400E',
                                  marginBottom: '6px',
                                }}
                              >
                                <Clock size={11} color="#D97706" />
                                <span>Bajo confirmación o para reservas (1 día)</span>
                              </span>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
                                {coloresBajoConfUI.map((col) => {
                                  const activo = coloresRosasSel.includes(col.etiqueta);
                                  const tieneMuestra = Boolean(col.imagenUrl);
                                  return (
                                    <div
                                      key={col.clave}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        borderRadius: '999px',
                                        border: activo
                                          ? '2px solid #92400E'
                                          : '1px dashed #D6C2A3',
                                        background: activo ? '#B45309' : '#FAF8F5',
                                        boxShadow: activo
                                          ? '0 3px 10px rgba(180, 83, 9, 0.28)'
                                          : 'none',
                                        overflow: 'hidden',
                                        transition: 'background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease',
                                      }}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => toggleColorRosaCliente(col.etiqueta)}
                                        aria-pressed={activo}
                                        title={`Color ${col.etiqueta} — bajo confirmación o para reservas (1 día de anticipación)`}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                          padding: tieneMuestra
                                            ? '4px 9px 4px 5px'
                                            : '6px 11px',
                                          border: 'none',
                                          background: 'transparent',
                                          color: activo ? '#FFFFFF' : '#57524C',
                                          fontSize: '0.76rem',
                                          fontWeight: activo ? 700 : 600,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {col.imagenUrl ? (
                                          <img
                                            src={col.imagenUrl}
                                            alt={`Rosa ${col.etiqueta}`}
                                            style={{
                                              width: '22px',
                                              height: '22px',
                                              borderRadius: '50%',
                                              objectFit: 'cover',
                                              border: activo
                                                ? '1.5px solid #FFFFFF'
                                                : '1px solid rgba(0,0,0,0.16)',
                                              flexShrink: 0,
                                            }}
                                          />
                                        ) : (
                                          <span
                                            style={{
                                              width: '13px',
                                              height: '13px',
                                              borderRadius: '999px',
                                              background: col.colorHex,
                                              border: activo
                                                ? '2px solid #FFFFFF'
                                                : `1px solid ${col.bordeHex || 'rgba(0,0,0,0.2)'}`,
                                              boxShadow: activo ? '0 0 0 1px rgba(0,0,0,0.15)' : 'none',
                                              flexShrink: 0,
                                            }}
                                          />
                                        )}
                                        <span>{col.etiqueta}</span>
                                        {activo ? (
                                          <Check size={13} strokeWidth={3} color="#FFFFFF" />
                                        ) : (
                                          <Clock size={11} color="#B45309" style={{ opacity: 0.85 }} />
                                        )}
                                      </button>
                                      {col.imagenUrl && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setMuestraColorModal({
                                              tipo: 'rosa',
                                              clave: col.clave,
                                              etiqueta: col.etiqueta,
                                              imagenUrl: col.imagenUrl!,
                                            });
                                          }}
                                          title={`Ver foto de muestra de Rosa ${col.etiqueta}`}
                                          aria-label={`Ver muestra de Rosa ${col.etiqueta}`}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            padding: '6px 8px 6px 6px',
                                            border: 'none',
                                            borderLeft: activo
                                              ? '1px solid rgba(255,255,255,0.32)'
                                              : '1px solid #E5D7C3',
                                            background: 'transparent',
                                            color: activo ? '#FFFFFF' : '#78716C',
                                            cursor: 'pointer',
                                          }}
                                        >
                                          <Eye size={13} />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Advertencia explícita cuando el cliente selecciona un color fuera de inventario */}
                          {coloresElegidosBajoConfirmacion.length > 0 && (
                            <div
                              role="status"
                              style={{
                                marginTop: '9px',
                                padding: '10px 12px',
                                borderRadius: '11px',
                                background: '#FFFBEB',
                                border: '1.5px solid #F59E0B',
                                color: '#78350F',
                                fontSize: '0.75rem',
                                lineHeight: 1.42,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '7px',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                <AlertTriangle
                                  size={16}
                                  color="#D97706"
                                  style={{ flexShrink: 0, marginTop: '1px' }}
                                />
                                <div>
                                  <strong style={{ display: 'block', color: '#92400E', marginBottom: '2px' }}>
                                    Bajo confirmación o para reservas (1 día) —{' '}
                                    {coloresElegidosBajoConfirmacion.join(', ')}
                                  </strong>
                                  <span>
                                    Este color no está en inventario para{' '}
                                    <strong>entrega inmediata hoy</strong>. Podemos pedirlo a
                                    proveedores para <strong>reservas con 1 día de anticipación</strong>;{' '}
                                    <strong>verifica disponibilidad y fecha con la tienda</strong>.
                                  </span>
                                </div>
                              </div>
                              <div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const urlProd = obtenerEnlaceProducto(
                                      producto,
                                      varianteSeleccionada.sku
                                    );
                                    abrirWhatsappTiendaConPuenteOmnicanal({
                                      whatsappTienda: configTiendaCheckout?.whatsappTienda,
                                      productoNombre: `${producto.nombre} (consulta color bajo confirmación: ${coloresElegidosBajoConfirmacion.join(', ')})`,
                                      productoSlug: producto.slug || producto.id,
                                      varianteNombre: varianteSeleccionada.nombre,
                                      precioUsd: varianteSeleccionada.pvp,
                                      urlProducto: urlProd,
                                    });
                                  }}
                                  title="Consultar disponibilidad de este color por WhatsApp con la tienda"
                                  aria-label="Verificar por WhatsApp"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '5px 11px',
                                    borderRadius: '999px',
                                    border: '1px solid #D97706',
                                    background: '#FFFFFF',
                                    color: '#92400E',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                    fontFamily: 'inherit',
                                  }}
                                >
                                  <IconoWhatsappVector size={13} color="#16A34A" />
                                  <span>Verificar con tienda</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Color de Base o Papel (solo si el envoltorio configurado es Base o Papel; oculto si es No aplica) */}
                      {tipoEnvEfectivo && opcionesBaseDisponibles.length > 0 && (
                        <div>
                          <span
                            style={{
                              display: 'block',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              color: '#221E1B',
                              marginBottom: '6px',
                            }}
                          >
                            {tipoEnvEfectivo === 'base'
                              ? 'Color de Base *'
                              : tipoEnvEfectivo === 'base_cristal'
                                ? 'Tipo de Base de cristal *'
                                : 'Color de Papel *'}
                          </span>
                              <div
                                style={{
                                  display: 'grid',
                                  gridTemplateColumns:
                                    'repeat(auto-fit, minmax(min(130px, 100%), 1fr))',
                                  gap: '8px',
                                }}
                              >
                                {opcionesBaseDisponibles.map((op) => {
                                  const activo = colorBasePapelSel === op.id;
                                  return (
                                    <button
                                      key={op.id}
                                      type="button"
                                      onClick={() => {
                                        setColorBasePapelSel(op.id);
                                        setErrorPersonalizacion(null);
                                      }}
                                      aria-pressed={activo}
                                      style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'flex-start',
                                        gap: '4px',
                                        padding: '9px 10px',
                                        borderRadius: '11px',
                                        border: activo
                                          ? '2px solid #2F4737'
                                          : '1px solid #E4DDD4',
                                        background: activo ? '#F2F6F3' : '#FFFFFF',
                                        color: '#1F1C19',
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          justifyContent: 'space-between',
                                          width: '100%',
                                        }}
                                      >
                                        <span style={{ display: 'inline-flex', alignItems: 'center' }}>
                                          {op.coloresMuestra.map((hex, idxM) => (
                                            <span
                                              key={`${op.id}-${idxM}`}
                                              style={{
                                                width: '16px',
                                                height: '16px',
                                                borderRadius: '999px',
                                                background: hex,
                                                border: '1px solid rgba(0,0,0,0.22)',
                                                marginLeft: idxM > 0 ? '-5px' : 0,
                                              }}
                                            />
                                          ))}
                                        </span>
                                        {activo && <Check size={14} color="#2F4737" />}
                                      </div>
                                      <strong style={{ fontSize: '0.78rem', lineHeight: 1.2 }}>
                                        {op.etiqueta}
                                      </strong>
                                      {(tipoEnvEfectivo === 'papel_envoltorio' ||
                                        tipoEnvEfectivo === 'base_cristal') && (
                                        <span style={{ fontSize: '0.7rem', color: '#57524C' }}>
                                          {op.detalle}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                        )}
                    </>
                  )}

                  {/* Orquídeas (cantidad + selector de los 5 colores desde inventario con oferta y foto) */}
                  {(() => {
                    const textoProdOrq = `${producto.categoriaPrincipal || ''} ${producto.categoriaNombre || ''} ${(producto.categoriasSecundarias || []).join(' ')} ${producto.nombre || ''}`
                      .normalize('NFD')
                      .replace(/[\u0300-\u036f]/g, '')
                      .toLowerCase();
                    const esSubcatOrquideas = textoProdOrq.includes('orquidea');
                    const mostrarBloqueOrq =
                      configPersonalizacionFloral.orquideasMax > 0 ||
                      configPersonalizacionFloral.orquideasMin > 0 ||
                      modoFloresSel === 'solo_orquideas' ||
                      esSubcatOrquideas;
                    if (!mostrarBloqueOrq) return null;
                    return (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '11px',
                        background: '#FAF5FF',
                        border: '1px solid #E9D5FF',
                      }}
                    >
                      {configPersonalizacionFloral.orquideasMax > 0 && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '10px',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div>
                          <strong
                            style={{
                              display: 'block',
                              fontSize: '0.78rem',
                              color: '#581C87',
                            }}
                          >
                            {configPersonalizacionFloral.orquideasMin ===
                              configPersonalizacionFloral.orquideasMax &&
                            configPersonalizacionFloral.orquideasMax > 0
                              ? `🌺 Orquídeas incluidas (${configPersonalizacionFloral.orquideasMax})`
                              : `🌺 Cantidad de Orquídeas (${configPersonalizacionFloral.orquideasMin} a ${configPersonalizacionFloral.orquideasMax})`}
                          </strong>
                          <span style={{ fontSize: '0.71rem', color: '#6B21A8' }}>
                            {cantidadOrquideasSel === 0
                              ? '0 orquídeas (sin orquídeas)'
                              : `${cantidadOrquideasSel} ${
                                  cantidadOrquideasSel === 1 ? 'orquídea' : 'orquídeas'
                                } en tu combinación`}
                          </span>
                        </div>

                        {configPersonalizacionFloral.orquideasMax >
                          configPersonalizacionFloral.orquideasMin && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            border: '1px solid #D8B4FE',
                            borderRadius: '999px',
                            background: '#FFFFFF',
                            overflow: 'hidden',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setCantidadOrquideasSel((prev) =>
                                Math.max(configPersonalizacionFloral.orquideasMin, prev - 1)
                              )
                            }
                            disabled={cantidadOrquideasSel <= configPersonalizacionFloral.orquideasMin}
                            aria-label="Disminuir orquídeas"
                            style={{
                              border: 'none',
                              background: 'transparent',
                              minWidth: '34px',
                              minHeight: '34px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#581C87',
                              opacity:
                                cantidadOrquideasSel <= configPersonalizacionFloral.orquideasMin
                                  ? 0.4
                                  : 1,
                            }}
                          >
                            <Minus size={14} />
                          </button>
                          <span
                            style={{
                              minWidth: '28px',
                              textAlign: 'center',
                              fontWeight: 800,
                              fontSize: '0.84rem',
                              color: '#581C87',
                            }}
                          >
                            {cantidadOrquideasSel}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCantidadOrquideasSel((prev) =>
                                Math.min(configPersonalizacionFloral.orquideasMax, prev + 1)
                              )
                            }
                            disabled={cantidadOrquideasSel >= configPersonalizacionFloral.orquideasMax}
                            aria-label="Aumentar orquídeas"
                            style={{
                              border: 'none',
                              background: 'transparent',
                              minWidth: '34px',
                              minHeight: '34px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#581C87',
                              opacity:
                                cantidadOrquideasSel >= configPersonalizacionFloral.orquideasMax
                                  ? 0.4
                                  : 1,
                            }}
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        )}
                      </div>
                      )}

                      {/* Selector obligatorio de color de orquídea entre los disponibles en inventario */}
                      {(cantidadOrquideasSel > 0 ||
                        configPersonalizacionFloral.orquideasMin > 0 ||
                        configPersonalizacionFloral.orquideasMax > 0 ||
                        modoFloresSel === 'solo_orquideas' ||
                        esSubcatOrquideas) && (() => {
                        const orqStock = inventarioActivo
                          ? orquideasConInventario.filter((o) => o.disponibleEnInventario)
                          : orquideasConInventario;
                        return (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#581C87' }}>
                              🌺 Elige el color de orquídea disponible *
                            </span>
                            {orqStock.length === 0 ? (
                              <span
                                style={{
                                  fontSize: '0.73rem',
                                  fontWeight: 600,
                                  color: '#991B1B',
                                  background: '#FEF2F2',
                                  border: '1px solid #FECACA',
                                  borderRadius: '8px',
                                  padding: '6px 10px',
                                }}
                              >
                                Sin orquídeas disponibles en inventario en este momento.
                              </span>
                            ) : (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                {orqStock.map((orq) => {
                                  const activo = colorOrquideaSel === orq.clave;
                                  return (
                                    <div
                                      key={`orq-col-${orq.clave}`}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        borderRadius: '999px',
                                        border: activo
                                          ? '2px solid #9D174D'
                                          : '1px solid #D8B4FE',
                                        background: activo ? '#BE185D' : '#FFFFFF',
                                        boxShadow: activo
                                          ? '0 2px 8px rgba(190, 24, 93, 0.25)'
                                          : 'none',
                                        overflow: 'hidden',
                                      }}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setColorOrquideaSel(orq.clave);
                                          setErrorPersonalizacion(null);
                                        }}
                                        aria-pressed={activo}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                          padding: orq.imagenUrl ? '4px 9px 4px 5px' : '5px 10px',
                                          border: 'none',
                                          background: 'transparent',
                                          color: activo ? '#FFFFFF' : '#27272A',
                                          fontSize: '0.74rem',
                                          fontWeight: activo ? 700 : 600,
                                          cursor: 'pointer',
                                        }}
                                      >
                                        {orq.imagenUrl ? (
                                          <img
                                            src={orq.imagenUrl}
                                            alt={`Orquídea ${orq.etiqueta}`}
                                            style={{
                                              width: '24px',
                                              height: '24px',
                                              borderRadius: '50%',
                                              objectFit: 'cover',
                                              border: activo
                                                ? '1.5px solid #FFFFFF'
                                                : '1px solid rgba(0,0,0,0.15)',
                                              flexShrink: 0,
                                            }}
                                          />
                                        ) : (
                                          <span
                                            style={{
                                              width: '12px',
                                              height: '12px',
                                              borderRadius: '999px',
                                              background: orq.colorHex,
                                              border: activo
                                                ? '2px solid #FFFFFF'
                                                : `1px solid ${orq.bordeHex || 'rgba(0,0,0,0.2)'}`,
                                              flexShrink: 0,
                                            }}
                                          />
                                        )}
                                        <span>{orq.etiqueta}</span>
                                        {orq.enOferta && (
                                          <span
                                            style={{
                                              fontSize: '0.64rem',
                                              fontWeight: 800,
                                              padding: '1px 5px',
                                              borderRadius: '999px',
                                              background: activo ? '#FFFFFF' : '#DCFCE7',
                                              color: activo ? '#047857' : '#15803D',
                                              border: activo ? 'none' : '1px solid #86EFAC',
                                            }}
                                          >
                                            -{orq.porcentajeDescuentoOferta}%
                                          </span>
                                        )}
                                        {activo && <Check size={12} strokeWidth={3} color="#FFFFFF" />}
                                      </button>
                                      {orq.imagenUrl && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setMuestraColorModal({
                                              tipo: 'orquidea',
                                              clave: orq.clave,
                                              etiqueta: orq.etiqueta,
                                              imagenUrl: orq.imagenUrl!,
                                            });
                                          }}
                                          title={`Ver foto de muestra de Orquídea ${orq.etiqueta}`}
                                          aria-label={`Ver muestra de Orquídea ${orq.etiqueta}`}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            padding: '6px 8px 6px 6px',
                                            border: 'none',
                                            borderLeft: activo
                                              ? '1px solid rgba(255,255,255,0.32)'
                                              : '1px solid #E9D5FF',
                                            background: 'transparent',
                                            color: activo ? '#FFFFFF' : '#6B21A8',
                                            cursor: 'pointer',
                                          }}
                                        >
                                          <Eye size={13} />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {!pideColoresRosas &&
                              coloresElegidosBajoConfirmacion.some((c) =>
                                c.toLowerCase().includes('orqu')
                              ) && (
                                <div
                                  role="status"
                                  style={{
                                    padding: '9px 11px',
                                    borderRadius: '10px',
                                    background: '#FFFBEB',
                                    border: '1.5px solid #F59E0B',
                                    color: '#78350F',
                                    fontSize: '0.73rem',
                                    lineHeight: 1.4,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '7px',
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '7px' }}>
                                    <AlertTriangle
                                      size={15}
                                      color="#D97706"
                                      style={{ flexShrink: 0, marginTop: '1px' }}
                                    />
                                    <span>
                                      <strong>
                                        Bajo confirmación o para reservas (1 día) —{' '}
                                        {coloresElegidosBajoConfirmacion
                                          .filter((c) => c.toLowerCase().includes('orqu'))
                                          .join(', ')}
                                        :
                                      </strong>{' '}
                                      este color/cantidad de orquídea no consta disponible para entrega
                                      inmediata hoy; verifica disponibilidad o reserva con 1 día de
                                      anticipación.
                                    </span>
                                  </div>
                                  <div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const urlProd = obtenerEnlaceProducto(
                                          producto,
                                          varianteSeleccionada.sku
                                        );
                                        abrirWhatsappTiendaConPuenteOmnicanal({
                                          whatsappTienda: configTiendaCheckout?.whatsappTienda,
                                          productoNombre: `${producto.nombre} (consulta bajo confirmación: ${coloresElegidosBajoConfirmacion.join(', ')})`,
                                          productoSlug: producto.slug || producto.id,
                                          varianteNombre: varianteSeleccionada.nombre,
                                          precioUsd: varianteSeleccionada.pvp,
                                          urlProducto: urlProd,
                                        });
                                      }}
                                      title="Consultar disponibilidad por WhatsApp con la tienda"
                                      aria-label="Verificar con tienda"
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        padding: '5px 11px',
                                        borderRadius: '999px',
                                        border: '1px solid #D97706',
                                        background: '#FFFFFF',
                                        color: '#92400E',
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        fontFamily: 'inherit',
                                      }}
                                    >
                                      <IconoWhatsappVector size={13} color="#16A34A" />
                                      <span>Verificar con tienda</span>
                                    </button>
                                  </div>
                                </div>
                              )}

                            {descuentoColorOferta.aplicaDescuento &&
                              !pideColoresRosas &&
                              modoFloresSel !== 'solo_girasoles' && (
                                <div
                                  role="status"
                                  style={{
                                    padding: '7px 10px',
                                    borderRadius: '9px',
                                    background: '#ECFDF5',
                                    border: '1.5px solid #10B981',
                                    color: '#065F46',
                                    fontSize: '0.73rem',
                                    fontWeight: 600,
                                  }}
                                >
                                  🎉 <strong>¡Descuento de -{descuentoColorOferta.porcentajeDescuento}% aplicado!</strong>{' '}
                                  Ahorras <strong>${descuentoColorOferta.ahorroTotalLinea.toFixed(2)}</strong> ({descuentoColorOferta.coloresOfertaElegidos.join(', ')}).
                                </div>
                              )}
                          </div>
                        );
                      })()}
                    </div>
                    );
                  })()}

                  {/* Mensaje en la Cinta Dedicatoria o Condolencias (cuando el producto/variante incluye cinta) */}
                  {incluyeCintaProducto && (() => {
                    const palabrasCustom = contarPalabrasMensajeCinta(mensajeCintaPersonalizada);
                    const excedeCustom =
                      modoMensajeCinta === 'personalizada' &&
                      palabrasCustom > MAX_PALABRAS_CINTA_PERSONALIZADA;
                    return (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '11px',
                          background: usaCintaCondolenciasProducto ? '#F4F7F5' : '#FDF2F8',
                          border: usaCintaCondolenciasProducto
                            ? '1px solid #C8DDD0'
                            : '1px solid #FBCFE8',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '0.78rem',
                              fontWeight: 800,
                              color: usaCintaCondolenciasProducto ? '#1F3528' : '#9D174D',
                            }}
                          >
                            <Bookmark size={14} />
                            <span>
                              {usaCintaCondolenciasProducto
                                ? '🕊️ Mensaje en la Cinta de Condolencias *'
                                : '🎀 Mensaje en la Cinta Dedicatoria *'}
                            </span>
                          </span>
                          <span
                            style={{
                              fontSize: '0.67rem',
                              fontWeight: 700,
                              color: usaCintaCondolenciasProducto ? '#2F4737' : '#831843',
                              background: '#FFFFFF',
                              border: usaCintaCondolenciasProducto
                                ? '1px solid #C8DDD0'
                                : '1px solid #FBCFE8',
                              padding: '2px 7px',
                              borderRadius: '999px',
                            }}
                          >
                            Incluida en tu arreglo
                          </span>
                        </div>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {frasesCintaProducto.map((frase) => {
                            const activa =
                              modoMensajeCinta === 'catalogo' &&
                              mensajeCintaCatalogo === frase;
                            return (
                              <button
                                key={`cinta-prod-${frase}`}
                                type="button"
                                aria-pressed={activa}
                                onClick={() => {
                                  setModoMensajeCinta('catalogo');
                                  setMensajeCintaCatalogo(frase);
                                  setErrorPersonalizacion(null);
                                }}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  padding: '6px 11px',
                                  borderRadius: '999px',
                                  border: activa
                                    ? usaCintaCondolenciasProducto
                                      ? '2px solid #1F3528'
                                      : '2px solid #9D174D'
                                    : '1px solid #DFD7CD',
                                  background: activa
                                    ? usaCintaCondolenciasProducto
                                      ? '#2F4737'
                                      : '#BE185D'
                                    : '#FFFFFF',
                                  color: activa ? '#FFFFFF' : '#27272A',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                {activa && <Check size={12} strokeWidth={3} />}
                                <span>{frase}</span>
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            aria-pressed={modoMensajeCinta === 'personalizada'}
                            onClick={() => {
                              setModoMensajeCinta('personalizada');
                              setErrorPersonalizacion(null);
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '6px 11px',
                              borderRadius: '999px',
                              border:
                                modoMensajeCinta === 'personalizada'
                                  ? '2px solid #221E1B'
                                  : '1px dashed #9D174D',
                              background:
                                modoMensajeCinta === 'personalizada'
                                  ? '#221E1B'
                                  : '#FFFFFF',
                              color:
                                modoMensajeCinta === 'personalizada'
                                  ? '#FFFFFF'
                                  : '#9D174D',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <span>
                              ✏️ Personalizada (máx. {MAX_PALABRAS_CINTA_PERSONALIZADA} palabras)
                            </span>
                          </button>
                        </div>

                        {modoMensajeCinta === 'personalizada' && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <input
                                type="text"
                                maxLength={80}
                                value={mensajeCintaPersonalizada}
                                onChange={(e) => {
                                  setMensajeCintaPersonalizada(e.target.value);
                                  setErrorPersonalizacion(null);
                                }}
                                placeholder={
                                  usaCintaCondolenciasProducto
                                    ? 'Ej. SIEMPRE TE RECORDAREMOS (máx. 4 palabras)'
                                    : 'Ej. Feliz Día Mamá (máx. 4 palabras)'
                                }
                                style={{
                                  flex: 1,
                                  padding: '8px 11px',
                                  borderRadius: '9px',
                                  border: excedeCustom
                                    ? '1.5px solid #DC2626'
                                    : '1px solid #D5CFC4',
                                  fontSize: '0.8rem',
                                  background: '#FFFFFF',
                                  color: '#1F1C19',
                                }}
                              />
                              <span
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 800,
                                  color: excedeCustom ? '#B91C1C' : '#2F4737',
                                  background: excedeCustom ? '#FEF2F2' : '#FFFFFF',
                                  border: excedeCustom
                                    ? '1px solid #FECACA'
                                    : '1px solid #C8DDD0',
                                  padding: '4px 8px',
                                  borderRadius: '999px',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {palabrasCustom}/{MAX_PALABRAS_CINTA_PERSONALIZADA} palabras
                              </span>
                            </div>
                            {excedeCustom && (
                              <span
                                role="alert"
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  color: '#B91C1C',
                                }}
                              >
                                Máximo {MAX_PALABRAS_CINTA_PERSONALIZADA} palabras en cinta personalizada.
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Indicaciones adicionales */}
                  {configPersonalizacionFloral.permitirIndicacionesAdicionales && (
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          color: '#57524C',
                          marginBottom: '4px',
                        }}
                      >
                        Indicaciones adicionales (opcional)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={500}
                        placeholder="Ej. Girasoles con 1 rosa roja al centro, tono pastel suave, cinta dorada..."
                        value={indicacionesAdicionales}
                        onChange={(e) => setIndicacionesAdicionales(e.target.value)}
                        className="textarea-dedicatoria"
                        style={{
                          width: '100%',
                          padding: '8px 11px',
                          borderRadius: '10px',
                          border: '1px solid #D5CFC4',
                          fontSize: '0.82rem',
                          background: '#FFFFFF',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  )}

                  {/* Vista previa de selección o alerta de validación */}
                  {errorPersonalizacion ? (
                    <div
                      role="alert"
                      style={{
                        padding: '8px 11px',
                        borderRadius: '9px',
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        color: '#B91C1C',
                        fontSize: '0.78rem',
                        fontWeight: 700,
                      }}
                    >
                      ⚠️ {errorPersonalizacion}
                    </div>
                  ) : (
                    (mismosColoresFoto ||
                      coloresRosasSel.length > 0 ||
                      modoFloresSel === 'solo_girasoles' ||
                      modoFloresSel === 'solo_orquideas' ||
                      modoFloresSel === 'flores_receta' ||
                      Boolean(colorOrquideaSel) ||
                      colorBasePapelSel ||
                      incluyeCintaProducto) && (
                      <div
                        style={{
                          fontSize: '0.74rem',
                          color: '#2F4737',
                          background: '#F4F7F5',
                          border: '1px solid #D6E4DA',
                          borderRadius: '9px',
                          padding: '7px 10px',
                          lineHeight: 1.4,
                        }}
                      >
                        <strong>Tu selección:</strong> {resumenActual}
                      </div>
                    )
                  )}
                </div>
              );
            })()}

            {/* Tarjeta de Dedicatoria / Condolencias Opcional (según configuración del producto o variante) */}
            {mostrarTarjetaEnDetalle && (
              <div ref={dedicatoriaRef} className="bloque-dedicatoria-modal">
                <div className="encabezado-dedicatoria-toggle">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <label className="etiqueta-check-dedicatoria" style={{ flex: 1 }}>
                      <input
                        type="checkbox"
                        checked={incluirDedicatoria}
                        onChange={(e) => setIncluirDedicatoria(e.target.checked)}
                      />
                      <span>
                        {personalizacionFloralActiva ? '2. ' : '1. '}
                        {esTarjetaCondolenciasActiva
                          ? 'Tarjeta "Nota de Pesar" personalizada (Gratis · Opcional)'
                          : permiteTarjetaImpresa && permiteTarjetaDigital
                            ? 'Tarjeta Dedicatoria Impresa y/o Digital (Gratis · Opcional)'
                            : permiteTarjetaDigital
                              ? 'Tarjeta Dedicatoria Digital (Gratis · Opcional)'
                              : 'Tarjeta Dedicatoria Impresa (Gratis · Opcional)'}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setVerEjemploTarjeta(true)}
                      title={
                        esTarjetaCondolenciasActiva
                          ? 'Ver ejemplo de tarjeta de condolencias incluida gratis'
                          : 'Ver ejemplo de tarjeta dedicatoria incluida gratis'
                      }
                      aria-label="Ver ejemplo de tarjeta"
                      style={{
                        flexShrink: 0,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 9px',
                        borderRadius: '999px',
                        border: '1px solid #D9C9BC',
                        background: '#FFFFFF',
                        color: '#2D4734',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      <Eye size={12} />
                      <span>Ver ejemplo</span>
                    </button>
                  </div>
                  <p
                    style={{
                      margin: '6px 0 0 28px',
                      fontSize: '0.73rem',
                      color: '#5E564F',
                      lineHeight: 1.4,
                    }}
                  >
                    <strong>Opcional en la compra:</strong> puedes escribir el mensaje ahora o{' '}
                    <strong>llenarlo o actualizarlo más tarde</strong> desde el enlace que recibirás
                    en tu correo de confirmación.
                  </p>
                </div>

                {incluirDedicatoria && (
                  <div className="formulario-dedicatoria-campos">
                    {!esTarjetaCondolenciasActiva && permiteTarjetaImpresa && permiteTarjetaDigital && (
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          gap: '6px',
                          marginBottom: '8px',
                        }}
                      >
                        {(
                          [
                            { id: 'IMPRESA_Y_DIGITAL', etiqueta: '💌🎵 Impresa + Digital' },
                            { id: 'IMPRESA', etiqueta: '💌 Solo Impresa' },
                            { id: 'DIGITAL', etiqueta: '🎵 Solo Digital' },
                          ] as Array<{ id: TipoTarjetaPedido; etiqueta: string }>
                        ).map((op) => {
                          const selTipo = tipoTarjetaSel === op.id;
                          return (
                            <button
                              key={op.id}
                              type="button"
                              onClick={() => setTipoTarjetaSel(op.id)}
                              aria-pressed={selTipo}
                              style={{
                                padding: '5px 10px',
                                borderRadius: '999px',
                                border: selTipo ? '1.5px solid #2F4737' : '1px solid #D5CFC4',
                                background: selTipo ? '#2F4737' : '#FFFFFF',
                                color: selTipo ? '#FFFFFF' : '#44403C',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {op.etiqueta}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {(() => {
                      const mostrarCamposDigitales =
                        !esTarjetaCondolenciasActiva &&
                        (tipoTarjetaSel === 'DIGITAL' || tipoTarjetaSel === 'IMPRESA_Y_DIGITAL');
                      return (
                        <>
                          {!mostrarCamposDigitales && (
                            <div
                              style={{
                                fontSize: '0.72rem',
                                color: '#57524C',
                                background: '#FAF8F5',
                                border: '1px solid #E5E0D8',
                                borderRadius: '8px',
                                padding: '6px 9px',
                                marginBottom: '6px',
                              }}
                            >
                              La parte frontal de la tarjeta impresa no lleva &ldquo;Para:&rdquo;; tu mensaje y firma van en el interior.
                            </div>
                          )}

                          <div
                            className="fila-de-para"
                            style={{
                              gridTemplateColumns: mostrarCamposDigitales ? '1fr 1fr' : '1fr',
                            }}
                          >
                            {mostrarCamposDigitales && (
                              <input
                                type="text"
                                placeholder="Para (portada digital): ej. Mi amor, Mamá"
                                value={dedicatoria.para}
                                onChange={(e) =>
                                  setDedicatoria({ ...dedicatoria, para: e.target.value })
                                }
                                className="input-dedicatoria"
                              />
                            )}
                            <input
                              type="text"
                              placeholder={
                                esTarjetaCondolenciasActiva
                                  ? 'De / Firma interior: (ej. Familia López, Tus compañeros)'
                                  : 'De / Firma interior: (ej. Carlos, Con cariño)'
                              }
                              value={dedicatoria.de}
                              onChange={(e) =>
                                setDedicatoria({ ...dedicatoria, de: e.target.value })
                              }
                              className="input-dedicatoria"
                            />
                          </div>

                          <textarea
                            rows={3}
                            placeholder={
                              esTarjetaCondolenciasActiva
                                ? 'Escribe el mensaje de condolencias que irá impreso en papel fino...'
                                : 'Escribe el mensaje emotivo que acompañará tu arreglo...'
                            }
                            value={dedicatoria.mensaje}
                            onChange={(e) =>
                              setDedicatoria({ ...dedicatoria, mensaje: e.target.value })
                            }
                            className="textarea-dedicatoria"
                          />

                          {mostrarCamposDigitales && (
                            <div
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '6px',
                                marginTop: '6px',
                                padding: '8px 10px',
                                borderRadius: '9px',
                                background: '#F8FAFC',
                                border: '1px solid #E2E8F0',
                              }}
                            >
                              <input
                                type="url"
                                placeholder="🎵 Link de canción para tarjeta digital (YouTube o audio, opcional)"
                                value={dedicatoria.musicaUrl || ''}
                                onChange={(e) =>
                                  setDedicatoria({ ...dedicatoria, musicaUrl: e.target.value })
                                }
                                className="input-dedicatoria"
                              />
                              <textarea
                                rows={2}
                                placeholder="📝 Lyric / letra opcional de la canción (1 verso por línea)"
                                value={dedicatoria.lyricsTexto || ''}
                                onChange={(e) =>
                                  setDedicatoria({ ...dedicatoria, lyricsTexto: e.target.value })
                                }
                                className="textarea-dedicatoria"
                              />
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {/* Sugerencias Rápidas de Frases */}
                    <div className="asistente-frases-rapidas">
                      <span className="etiqueta-frases">Inspiración rápida:</span>
                      <div className="chips-frases">
                        {esProductoCondolencias && FRASES_DEDICATORIAS.condolencias?.[0] && (
                          <button
                            type="button"
                            onClick={() => aplicarFrase(FRASES_DEDICATORIAS.condolencias![0]!)}
                            className="chip-frase"
                          >
                            🕊️ Pésame
                          </button>
                        )}
                        {!esProductoCondolencias && FRASES_DEDICATORIAS.amor?.[0] && (
                          <button
                            type="button"
                            onClick={() => aplicarFrase(FRASES_DEDICATORIAS.amor![0]!)}
                            className="chip-frase"
                          >
                            ❤️ Amor
                          </button>
                        )}
                        {!esProductoCondolencias && FRASES_DEDICATORIAS.cumpleanos?.[0] && (
                          <button
                            type="button"
                            onClick={() => aplicarFrase(FRASES_DEDICATORIAS.cumpleanos![0]!)}
                            className="chip-frase"
                          >
                            🎂 Cumpleaños
                          </button>
                        )}
                        {!esProductoCondolencias && FRASES_DEDICATORIAS.aniversario?.[0] && (
                          <button
                            type="button"
                            onClick={() => aplicarFrase(FRASES_DEDICATORIAS.aniversario![0]!)}
                            className="chip-frase"
                          >
                            💍 Aniversario
                          </button>
                        )}
                        {!esProductoCondolencias && FRASES_DEDICATORIAS.condolencias?.[0] && (
                          <button
                            type="button"
                            onClick={() => aplicarFrase(FRASES_DEDICATORIAS.condolencias![0]!)}
                            className="chip-frase"
                          >
                            🕊️ Pésame
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Complementos / Artículos Sugeridos de Cross-Selling (Carrusel deslizable + Tarjeta gratis como primer extra + Opción No, sin extras) */}
            {!producto.esComplemento &&
              !producto.esExtra &&
              (productosComplementos.length > 0 || mostrarTarjetaEnDetalle) && (
                <div className="bloque-complementos-modal">
                  <div className="encabezado-seccion-complementos">
                    <div className="fila-titulo-extras">
                      <label className="etiqueta-bloque" style={{ marginBottom: 0 }}>
                        {esProductoRenta
                          ? '¿Deseas agregar otro mobiliario o artículo en renta para tu evento?'
                          : esProductoEvento
                            ? '¿Deseas cotizar otros elementos decorativos para tu evento?'
                            : `${1 + (personalizacionFloralActiva ? 1 : 0) + (mostrarTarjetaEnDetalle ? 1 : 0)}. ¿Deseas acompañar tu arreglo con algún detalle?`}
                      </label>
                    </div>

                    {/* Selector claro: Ver extras en carrusel vs. No, sin extras (cierra todos los extras) */}
                    <div className="barra-decision-extras" role="group" aria-label="Decisión sobre extras">
                      <button
                        type="button"
                        className={`btn-decision-extra ${!rechazoExtras ? 'activo' : ''}`}
                        onClick={() => setRechazoExtras(false)}
                        title="Ver detalles adicionales en carrusel"
                        aria-label="Ver extras"
                      >
                        <Sparkles size={13} />
                        <span>
                          {esProductoRenta || esProductoEvento ? 'Ver adicionales' : 'Ver extras'}
                          {complementosSeleccionados.length > 0
                            ? ` (${complementosSeleccionados.length})`
                            : ''}
                        </span>
                      </button>

                      <button
                        type="button"
                        className={`btn-decision-extra btn-decision-no-extras ${rechazoExtras ? 'activo' : ''}`}
                        onClick={() => {
                          setRechazoExtras(true);
                          setComplementosSeleccionados([]);
                        }}
                        title="Cerrar sección de extras y continuar solo con tu arreglo"
                        aria-label="No, sin extras"
                      >
                        <X size={13} />
                        <span>No, sin extras</span>
                      </button>
                    </div>
                  </div>

                  {rechazoExtras ? (
                    <div className="barra-extras-cerrados">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ display: 'block', fontSize: '0.8rem', color: '#2D4734' }}>
                          ✓ Continuar sin extras adicionales
                        </strong>
                        {mostrarTarjetaEnDetalle && (
                          <span style={{ fontSize: '0.73rem', color: '#5E564F', lineHeight: 1.35 }}>
                            Tu{' '}
                            <strong>
                              {esTarjetaCondolenciasActiva
                                ? 'Tarjeta de Condolencias'
                                : 'Tarjeta Dedicatoria'}
                            </strong>{' '}
                            sigue incluida gratis ($0.00).{' '}
                            <button
                              type="button"
                              onClick={() => setVerEjemploTarjeta(true)}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                padding: 0,
                                color: '#C25E85',
                                fontWeight: 700,
                                textDecoration: 'underline',
                                cursor: 'pointer',
                                fontSize: '0.73rem',
                                fontFamily: 'inherit',
                              }}
                            >
                              Ver ejemplo
                            </button>
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn-reabrir-extras"
                        onClick={() => setRechazoExtras(false)}
                        title="Volver a mostrar el carrusel de extras"
                        aria-label="Mostrar extras"
                      >
                        Ver extras
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="barra-navegacion-carrusel-extras">
                        <span className="subtitulo-seccion-complementos">
                          {esProductoRenta
                            ? 'Desliza para ver otros artículos en renta temporal (24h).'
                            : esProductoEvento
                              ? 'Desliza para elegir más elementos para tu proforma.'
                              : mostrarTarjetaEnDetalle
                                ? 'Desliza horizontalmente para ver los detalles. Tu tarjeta ya va incluida gratis.'
                                : 'Desliza horizontalmente para ver los detalles.'}
                        </span>
                        <div className="controles-flechas-carrusel-extras">
                          <button
                            type="button"
                            className="btn-nav-carrusel-extras"
                            onClick={() =>
                              carruselExtrasRef.current?.scrollBy({
                                left: -210,
                                behavior: 'smooth',
                              })
                            }
                            title="Ver extras anteriores"
                            aria-label="Extras anteriores"
                          >
                            <ChevronLeft size={15} />
                          </button>
                          <button
                            type="button"
                            className="btn-nav-carrusel-extras"
                            onClick={() =>
                              carruselExtrasRef.current?.scrollBy({
                                left: 210,
                                behavior: 'smooth',
                              })
                            }
                            title="Ver más extras"
                            aria-label="Más extras"
                          >
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </div>

                      <div ref={carruselExtrasRef} className="carrusel-extras-pista">
                        {/* PRIMER EXTRA GRATUITO (solo si el producto incluye tarjeta configurada) */}
                        {mostrarTarjetaEnDetalle && (
                          <div
                            className="item-complemento-card item-complemento-card-carrusel tarjeta-gratis-extra-card complemento-elegido"
                            onClick={() => setVerEjemploTarjeta(true)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setVerEjemploTarjeta(true);
                              }
                            }}
                          >
                            <div
                              className={`contenedor-foto-complemento miniatura-tarjeta-ejemplo ${
                                esTarjetaCondolenciasActiva ? 'es-condolencias' : 'es-dedicatoria'
                              }`}
                            >
                              <div className="mini-tarjeta-marco">
                                <span className="mini-tarjeta-marca">
                                  {esTarjetaCondolenciasActiva ? '🕊️' : 'Tinkay'}
                                </span>
                                <span className="mini-tarjeta-linea-1" />
                                <span className="mini-tarjeta-linea-2" />
                                <span className="mini-tarjeta-sello">
                                  {esTarjetaCondolenciasActiva ? 'Pésame' : 'Dedicatoria'}
                                </span>
                              </div>
                              <span className="badge-lupa-extra">
                                <Eye size={13} />
                                <span>Ver ejemplo</span>
                              </span>
                            </div>

                            <div className="info-comp">
                              <strong>
                                {esTarjetaCondolenciasActiva
                                  ? 'Tarjeta de Condolencias'
                                  : 'Tarjeta Dedicatoria'}
                              </strong>
                              <span className="precio-comp precio-comp-gratis">
                                GRATIS · Incluida
                              </span>
                              <small className="variante-elegida-tag">
                                Personalizable ahora o luego
                              </small>
                            </div>

                            <button
                              type="button"
                              className="btn-ver-detalle-comp btn-ver-ejemplo-tarjeta"
                              onClick={(e) => {
                                e.stopPropagation();
                                setVerEjemploTarjeta(true);
                              }}
                              title="Previsualizar ejemplo de tarjeta incluida"
                              aria-label="Ver ejemplo"
                            >
                              <Eye size={12} />
                              <span>Ver ejemplo</span>
                            </button>

                            <span
                              className="icono-check-comp icono-check-gratis"
                              title="Incluida gratis siempre con tu arreglo"
                              aria-label="Incluida gratis"
                            >
                              <Check size={15} />
                            </span>
                          </div>
                        )}

                        {productosComplementos.map((comp) => {
                          const seleccionado = complementosSeleccionados.includes(comp.id);
                          const varComp =
                            variantesExtrasElegidas[comp.id] || obtenerVarianteComplemento(comp);
                          if (!varComp) return null;
                          const esCompRenta = Boolean(
                            comp.esRenta ||
                              comp.tipoOferta?.toUpperCase().includes('RENTA') ||
                              comp.tipoOferta?.toUpperCase().includes('ALQUILER')
                          );
                          return (
                            <div
                              key={comp.id}
                              className={`item-complemento-card item-complemento-card-carrusel ${
                                seleccionado ? 'complemento-elegido' : ''
                              }`}
                              onClick={() => abrirInspeccionExtra(comp)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  abrirInspeccionExtra(comp);
                                }
                              }}
                            >
                              <div className="contenedor-foto-complemento">
                                <img
                                  src={comp.fotos[0] ?? '/img/slide4_flores_amor.jpg'}
                                  alt={comp.nombre}
                                  className="miniatura-complemento"
                                />
                                <span className="badge-lupa-extra">
                                  <Eye size={13} />
                                  <span>Ver foto</span>
                                </span>
                              </div>

                              <div className="info-comp">
                                <strong>{comp.nombre}</strong>
                                <span className="precio-comp">
                                  +${varComp.pvp.toFixed(2)}
                                  {comp.extraCantidad?.multiple ? ' c/u' : ''}
                                  {esCompRenta && (
                                    <small
                                      style={{
                                        fontSize: '0.72rem',
                                        color: '#64748b',
                                        display: 'block',
                                        fontWeight: 500,
                                      }}
                                    >
                                      Tarifa evento (24h)
                                    </small>
                                  )}
                                </span>
                                {varComp.nombre && varComp.nombre !== comp.nombre && (
                                  <small className="variante-elegida-tag" title={varComp.nombre}>
                                    {varComp.nombre
                                      .replace(/Cinta condolencias personalizada/gi, '')
                                      .trim() || varComp.nombre}
                                  </small>
                                )}
                                {esProductoExtraCinta({ nombre: comp.nombre, slug: comp.slug }) &&
                                  seleccionado &&
                                  mensajesCintaExtras[comp.id]?.mensaje && (
                                    <small
                                      style={{
                                        display: 'inline-block',
                                        marginTop: '3px',
                                        padding: '2px 7px',
                                        borderRadius: '999px',
                                        background: '#FDF2F8',
                                        border: '1px solid #FBCFE8',
                                        color: '#9D174D',
                                        fontSize: '0.67rem',
                                        fontWeight: 700,
                                      }}
                                    >
                                      🎀 &quot;{mensajesCintaExtras[comp.id]?.mensaje}&quot;
                                    </small>
                                  )}
                                {seleccionado && comp.extraCantidad?.multiple && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      marginTop: '5px',
                                    }}
                                  >
                                    <button
                                      type="button"
                                      aria-label={`Una unidad menos de ${comp.nombre}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        cambiarCantidadExtra(comp, -1);
                                      }}
                                      style={estiloBotonCantidadExtra}
                                    >
                                      −
                                    </button>
                                    <strong style={{ fontSize: '0.82rem', minWidth: '18px', textAlign: 'center' }}>
                                      {cantidadDeExtra(comp)}
                                    </strong>
                                    <button
                                      type="button"
                                      aria-label={`Una unidad más de ${comp.nombre}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        cambiarCantidadExtra(comp, 1);
                                      }}
                                      style={estiloBotonCantidadExtra}
                                    >
                                      +
                                    </button>
                                    <small style={{ fontSize: '0.7rem', color: '#52525B', fontWeight: 700 }}>
                                      ${subtotalExtra(varComp, cantidadDeExtra(comp)).toFixed(2)}
                                    </small>
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                className="btn-ver-detalle-comp"
                                onClick={(e) => abrirInspeccionExtra(comp, e)}
                                title="Ver foto grande e información"
                              >
                                <Eye size={12} />
                                <span>Ver detalle</span>
                              </button>

                              <button
                                type="button"
                                className="icono-check-comp"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleComplemento(comp.id);
                                }}
                                title={
                                  seleccionado
                                    ? 'Quitar de la selección'
                                    : esCompRenta
                                      ? 'Agregar este artículo en renta'
                                      : 'Agregar este detalle'
                                }
                                aria-label={
                                  seleccionado
                                    ? 'Quitar de la selección'
                                    : esCompRenta
                                      ? 'Agregar este artículo en renta'
                                      : 'Agregar este detalle'
                                }
                              >
                                {seleccionado ? <Check size={16} /> : <Plus size={16} />}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}

            {/* Botón Principal de Adición */}
            <div className="fila-botones-modal-accion pie-acciones-modal-sticky">
              {(() => {
                const sumaExtras = complementosSeleccionados.reduce((acc, cId) => {
                  const c = productosComplementos.find((p) => p.id === cId);
                  const varC = c
                    ? variantesExtrasElegidas[cId] || obtenerVarianteComplemento(c)
                    : null;
                  return acc + subtotalExtra(varC, cantidadDeExtra(c));
                }, 0);

                const usarSetCerradoBtn =
                  esComboActivo &&
                  (modoCompraCombo === 'set_completo' ||
                    (resumenFinancieroCombo.coincideExactoConSetBase &&
                      resumenFinancieroCombo.pvpSet <=
                        resumenFinancieroCombo.sumaPersonalizadaFinal));

                const factorOfertaBtn = descuentoColorOferta.aplicaDescuento
                  ? 1 - descuentoColorOferta.porcentajeDescuento / 100
                  : 1;

                const subtotalBaseBoton = esComboActivo
                  ? usarSetCerradoBtn
                    ? Number((resumenFinancieroCombo.pvpSet * factorOfertaBtn).toFixed(2))
                    : resumenFinancieroCombo.sumaPersonalizadaFinal
                  : descuentoColorOferta.aplicaDescuento
                  ? descuentoColorOferta.subtotalLineaFinal
                  : calculoVolumenIndividual.subtotalLineaFinal;

                const totalBoton = Number((subtotalBaseBoton + sumaExtras).toFixed(2));
                const sinPiezasCombo =
                  esComboActivo &&
                  modoCompraCombo === 'personalizado' &&
                  resumenFinancieroCombo.totalPiezasPersonalizadas <= 0;

                const handleMasInfoWhatsappProducto = () => {
                  const urlProd = obtenerEnlaceProducto(producto, varianteSeleccionada.sku);
                  abrirWhatsappTiendaConPuenteOmnicanal({
                    whatsappTienda: configTiendaCheckout?.whatsappTienda,
                    productoNombre: producto.nombre,
                    productoSlug: producto.slug || producto.id,
                    varianteNombre: varianteSeleccionada.nombre,
                    precioUsd: totalBoton,
                    composicionResumen: textoComposicionActiva || null,
                    urlProducto: urlProd,
                  });
                };

                const handleComprarWhatsappModal = () => {
                  const detalles: string[] = [];

                  if (esComboActivo) {
                    const piezasTxt = usarSetCerradoBtn
                      ? componentesComboResueltos
                          .map((it) => {
                            const suf =
                              it.prodHijo.variantes.length > 1 ? ` (${it.varBaseSet.nombre})` : '';
                            return `${it.comp.cantidad_base}× ${it.prodHijo.nombre}${suf}`;
                          })
                          .join(' + ')
                      : componentesComboResueltos
                          .filter((it) => it.cantidadElegida > 0)
                          .map((it) => {
                            const suf =
                              it.prodHijo.variantes.length > 1
                                ? ` (${it.varElegida.nombre})`
                                : '';
                            return `${it.cantidadElegida}× ${it.prodHijo.nombre}${suf}`;
                          })
                          .join(' + ');
                    if (piezasTxt) detalles.push(piezasTxt);
                  }

                  if (personalizacionFloralActiva && configPersonalizacionFloral) {
                    const { fotos: listaFotosVis, indiceFotoSeguro: idxFotoVis, fotoActivaUrl } =
                      obtenerGaleriaVisualizacionActual();
                    const resumenPers = formatearResumenPersonalizacionFloral({
                      mismosColoresFoto,
                      fotoReferenciaUrl: fotoActivaUrl,
                      fotoReferenciaIndice: idxFotoVis + 1,
                      fotoReferenciaTotal: listaFotosVis.length,
                      modoFlores: modoFloresSel,
                      coloresRosas: coloresRosasSel,
                      coloresBajoConfirmacion: coloresElegidosBajoConfirmacion,
                      coloresEnOferta: descuentoColorOferta.aplicaDescuento
                        ? descuentoColorOferta.coloresOfertaElegidos
                        : [],
                      descuentoColorOfertaPct: descuentoColorOferta.aplicaDescuento
                        ? descuentoColorOferta.porcentajeDescuento
                        : undefined,
                      cantidadOrquideas: cantidadOrquideasSel,
                      colorOrquidea: colorOrquideaSel,
                      tipoEnvoltorio:
                        resolverTipoEnvoltorioSeleccionable(configPersonalizacionFloral),
                      colorBasePapel:
                        resolverTipoEnvoltorioSeleccionable(configPersonalizacionFloral) !== null
                          ? colorBasePapelSel
                          : null,
                      mensajeCinta: incluyeCintaProducto
                        ? modoMensajeCinta === 'personalizada'
                          ? mensajeCintaPersonalizada
                          : mensajeCintaCatalogo
                        : undefined,
                      esCintaPersonalizada:
                        incluyeCintaProducto && modoMensajeCinta === 'personalizada',
                      indicacionesAdicionales: indicacionesAdicionales.trim() || undefined,
                    });
                    if (resumenPers && resumenPers.trim()) {
                      detalles.push(resumenPers.trim());
                    }
                  } else if (indicacionesAdicionales.trim()) {
                    detalles.push(indicacionesAdicionales.trim());
                  }

                  if (incluirDedicatoria && dedicatoria.mensaje.trim()) {
                    const mostrarParaWa =
                      !esTarjetaCondolenciasActiva &&
                      (tipoTarjetaSel === 'DIGITAL' || tipoTarjetaSel === 'IMPRESA_Y_DIGITAL') &&
                      dedicatoria.para.trim();
                    const paraTxt = mostrarParaWa ? `Para: ${dedicatoria.para.trim()} · ` : '';
                    const firmaTxt = dedicatoria.de.trim()
                      ? ` — ${dedicatoria.de.trim()}`
                      : '';
                    detalles.push(`Tarjeta: ${paraTxt}"${dedicatoria.mensaje.trim()}"${firmaTxt}`);
                  }

                  const extrasTxt: string[] = [];
                  for (const cId of complementosSeleccionados) {
                    const comp = productosComplementos.find((p) => p.id === cId);
                    if (!comp) continue;
                    const varC = variantesExtrasElegidas[cId] || obtenerVarianteComplemento(comp);
                    const cantExtra = cantidadDeExtra(comp);
                    const pExtra = subtotalExtra(varC, cantExtra);
                    const sufVar =
                      varC?.nombre &&
                      !/^(?:est[aá]ndar|única|unica)$/i.test(varC.nombre) &&
                      !comp.nombre.toLowerCase().includes(varC.nombre.toLowerCase())
                        ? ` (${varC.nombre})`
                        : '';
                    extrasTxt.push(
                      `${cantExtra > 1 ? `${cantExtra} × ` : ''}${comp.nombre}${sufVar}${pExtra > 0 ? ` ($${pExtra.toFixed(2)})` : ''}`
                    );
                  }

                  comprarProductoRegresandoAWhatsapp({
                    whatsappTiendaFallback: configTiendaCheckout?.whatsappTienda,
                    productoNombre: producto.nombre,
                    productoSlug: producto.slug || producto.id,
                    varianteNombre: varianteSeleccionada.nombre,
                    cantidad: esComboActivo ? 1 : cantidadModal,
                    precioUsd: totalBoton,
                    detallesSeleccionados: detalles,
                    extrasSeleccionados: extrasTxt,
                    urlProducto: obtenerEnlaceProducto(producto, varianteSeleccionada.sku),
                    // La foto que el cliente estaba viendo, como referencia para el taller.
                    fotoReferenciaUrl: fotos[indiceFotoSeguro] || null,
                  });
                };

                if (modoWhatsapp.activo) {
                  const etiquetaWa = sinPiezasCombo
                    ? 'Elige 1 pieza'
                    : `Comprar · $${totalBoton.toFixed(2)}`;
                  return (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        width: '100%',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-primario btn-agregar-modal-grande"
                        onClick={handleComprarWhatsappModal}
                        disabled={sinPiezasCombo}
                        title={`Comprar ${producto.nombre} regresando a WhatsApp ($${totalBoton.toFixed(2)} USD)`}
                        aria-label="Comprar por WhatsApp"
                        style={{
                          width: '100%',
                          minHeight: '50px',
                          fontSize: '0.96rem',
                          fontWeight: 700,
                          justifyContent: 'center',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '9px',
                          background: '#16A34A',
                          borderColor: '#16A34A',
                          color: '#FFFFFF',
                          ...(sinPiezasCombo ? { opacity: 0.55, cursor: 'not-allowed' } : {}),
                        }}
                      >
                        <span>{etiquetaWa}</span>
                        <IconoWhatsappVector size={20} color="#FFFFFF" />
                      </button>
                    </div>
                  );
                }

                if (esProductoEvento) {
                  const etiquetaProforma = sinPiezasCombo
                    ? 'Elige 1 pieza'
                    : `Agregar a Proforma · $${totalBoton.toFixed(2)}`;
                  return (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        width: '100%',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-primario btn-agregar-modal-grande"
                        onClick={() => handleAgregarAlCarrito(false)}
                        disabled={sinPiezasCombo}
                        title="Agregar este elemento a mi proforma de evento"
                        aria-label="Agregar a proforma"
                        style={{
                          width: '100%',
                          justifyContent: 'center',
                          ...(sinPiezasCombo
                            ? { opacity: 0.55, cursor: 'not-allowed' }
                            : { background: '#2D4734', borderColor: '#2D4734', color: '#FFFFFF' }),
                        }}
                      >
                        <FileText size={19} />
                        <span>{etiquetaProforma}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleMasInfoWhatsappProducto}
                        title="Consultar disponibilidad y personalización por WhatsApp"
                        aria-label="Más info WhatsApp"
                        style={{
                          width: '100%',
                          minHeight: '42px',
                          padding: '9px 14px',
                          borderRadius: '999px',
                          border: '1.5px solid #22C55E',
                          background: '#F0FDF4',
                          color: '#15803D',
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '7px',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <IconoWhatsappVector size={17} color="#16A34A" />
                        <span>Más info WhatsApp</span>
                      </button>
                    </div>
                  );
                }

                const etiquetaCompraDirecta = sinPiezasCombo
                  ? 'Elige 1 pieza'
                  : `Comprar ahora · $${totalBoton.toFixed(2)}`;

                const etiquetaCarrito = esComboActivo
                  ? usarSetCerradoBtn
                    ? 'Agregar set'
                    : 'Agregar selección'
                  : 'Agregar al carrito';

                return (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      width: '100%',
                    }}
                  >
                    {errorPersonalizacion && (
                      <div
                        role="alert"
                        style={{
                          padding: '7px 10px',
                          borderRadius: '9px',
                          background: '#FEF2F2',
                          border: '1px solid #FECACA',
                          color: '#B91C1C',
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          lineHeight: 1.35,
                        }}
                      >
                        ⚠️ {errorPersonalizacion}
                      </div>
                    )}

                    {/* 1. Botón grande principal: Compra Directa inmediata */}
                    <button
                      type="button"
                      className="btn btn-primario btn-agregar-modal-grande"
                      onClick={() => handleAgregarAlCarrito(true)}
                      disabled={sinPiezasCombo}
                      title={`Comprar directamente este arreglo ($${totalBoton.toFixed(2)} USD)`}
                      aria-label="Comprar ahora"
                      style={{
                        width: '100%',
                        minHeight: '48px',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        justifyContent: 'center',
                        ...(sinPiezasCombo ? { opacity: 0.55, cursor: 'not-allowed' } : {}),
                      }}
                    >
                      <CreditCard size={19} />
                      <span>{etiquetaCompraDirecta}</span>
                    </button>

                    {/* 2. Fila secundaria simétrica: Agregar al carrito + Más info WhatsApp */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '8px',
                        width: '100%',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleAgregarAlCarrito(false)}
                        disabled={sinPiezasCombo}
                        title="Agregar al carrito de compras y seguir viendo arreglos"
                        aria-label="Agregar al carrito"
                        style={{
                          minHeight: '42px',
                          padding: '8px 10px',
                          borderRadius: '999px',
                          border: '1.5px solid #2D4734',
                          background: '#FFFFFF',
                          color: '#2D4734',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          opacity: sinPiezasCombo ? 0.55 : 1,
                          cursor: sinPiezasCombo ? 'not-allowed' : 'pointer',
                          fontFamily: 'inherit',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <ShoppingBag size={16} />
                        <span>{etiquetaCarrito}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleMasInfoWhatsappProducto}
                        title="Pedir más información o personalizar este arreglo por WhatsApp"
                        aria-label="Más info WhatsApp"
                        style={{
                          minHeight: '42px',
                          padding: '8px 10px',
                          borderRadius: '999px',
                          border: '1.5px solid #22C55E',
                          background: '#F0FDF4',
                          color: '#15803D',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <IconoWhatsappVector size={16} color="#16A34A" />
                        <span>Más info WhatsApp</span>
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Modal / Diálogo de Vista Previa y Foto Grande del Extra */}
      {extraParaInspeccionar && (
        <div
          className="modal-backdrop-preview-extra"
          onClick={cerrarInspeccionExtra}
        >
          <div
            className="modal-card-preview-extra"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              className="btn-cerrar-preview-extra"
              onClick={cerrarInspeccionExtra}
              aria-label="Cerrar vista previa del producto"
            >
              <X size={18} />
            </button>

            {/* Galería Completa del Extra */}
            {(() => {
              const fotosExtra = obtenerFotosExtraInspeccion(extraParaInspeccionar);
              const idxSeguroExtra =
                fotoExtraActivaIdx < fotosExtra.length ? fotoExtraActivaIdx : 0;
              return (
                <div className="galeria-preview-extra">
                  <div className="visor-foto-grande-extra">
                    {fotosExtra.length > 0 ? (
                      <img
                        src={fotosExtra[idxSeguroExtra] ?? fotosExtra[0]}
                        alt={`${extraParaInspeccionar.nombre} - Foto ${idxSeguroExtra + 1}`}
                        className="imagen-grande-extra"
                      />
                    ) : (
                      <div className="placeholder-foto-extra">Sin fotografía disponible</div>
                    )}

                    {fotosExtra.length > 1 && (
                      <>
                        <span className="badge-contador-foto-extra">
                          Foto {idxSeguroExtra + 1} de {fotosExtra.length}
                        </span>
                        <div className="controles-carrusel-extra">
                          <button
                            type="button"
                            className="flecha-galeria-extra flecha-extra-izq"
                            onClick={() =>
                              setFotoExtraActivaIdx((prev) =>
                                prev <= 0 ? fotosExtra.length - 1 : prev - 1
                              )
                            }
                            aria-label="Foto anterior"
                          >
                            <ChevronLeft size={18} />
                          </button>
                          <button
                            type="button"
                            className="flecha-galeria-extra flecha-extra-der"
                            onClick={() =>
                              setFotoExtraActivaIdx((prev) =>
                                prev >= fotosExtra.length - 1 ? 0 : prev + 1
                              )
                            }
                            aria-label="Foto siguiente"
                          >
                            <ChevronRight size={18} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Tira de miniaturas debajo de la foto (no tapa la imagen) */}
                  {fotosExtra.length > 1 && (
                    <div className="tira-miniaturas-extra">
                      {fotosExtra.map((f, i) => (
                        <button
                          key={`${f}-${i}`}
                          type="button"
                          className={`miniatura-extra-item ${i === idxSeguroExtra ? 'activa' : ''}`}
                          onClick={() => setFotoExtraActivaIdx(i)}
                          title={`Ver foto ${i + 1}`}
                          aria-label={`Ver foto ${i + 1}`}
                        >
                          <img src={f} alt={`Miniatura ${i + 1}`} />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Información Completa del Producto Extra */}
            <div className="cuerpo-detalle-extra">
              <div className="encabezado-detalle-extra">
                <span className="categoria-extra-badge">
                  {extraParaInspeccionar.categoriaNombre ||
                    (extraParaInspeccionar.esRenta ? 'Mobiliario en Renta' : 'Complemento Especial')}
                </span>
                <h3 className="titulo-extra-preview">{extraParaInspeccionar.nombre}</h3>
                <div className="precio-extra-preview">
                  <span>
                    +${(varianteExtraInspeccion?.pvp ?? obtenerVarianteComplemento(extraParaInspeccionar)?.pvp ?? 0).toFixed(2)}
                  </span>
                  <small>
                    {extraParaInspeccionar.esRenta
                      ? 'Tarifa de renta por evento (24h)'
                      : 'Precio adicional al arreglo principal'}
                  </small>
                </div>
              </div>

              {/* Enlace al álbum de Google Photos del extra si tiene uno configurado */}
              {(() => {
                const albumExtra =
                  varianteExtraInspeccion?.albumFotosUrl?.trim() ||
                  extraParaInspeccionar.albumFotosUrl?.trim() ||
                  '';
                if (!/^https?:\/\//i.test(albumExtra)) return null;
                return (
                  <a
                    href={albumExtra}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir álbum en Google Photos con más ejemplos reales"
                    aria-label="Ver más ejemplos en Google Photos"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      alignSelf: 'flex-start',
                      marginBottom: '8px',
                      padding: '5px 11px',
                      borderRadius: '999px',
                      background: '#FDF2F8',
                      border: '1px solid #FBCFE8',
                      color: '#9D174D',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                    }}
                  >
                    <Images size={14} />
                    <span>Ver más ejemplos en Google Photos</span>
                    <ExternalLink size={12} />
                  </a>
                );
              })()}

              {/* Descripción Detallada */}
              <div className="descripcion-extra-box">
                <p className="texto-descripcion-extra">
                  {extraParaInspeccionar.descripcionLarga ||
                    extraParaInspeccionar.descripcionCorta ||
                    varianteExtraInspeccion?.detalle ||
                    (extraParaInspeccionar.esRenta
                      ? 'Mobiliario y ambientación en calidad de renta temporal para eventos sociales y corporativos.'
                      : 'Complemento botánico exclusivo para enriquecer la presentación y significado de tu arreglo.')}
                </p>
              </div>

              {/* Variantes / Opciones si tiene más de 1 (ej. Colores de Cinta o Medidas) */}
              {extraParaInspeccionar.variantes.length > 1 && (
                <div className="seccion-variantes-extra">
                  <span className="etiqueta-variantes-extra">
                    {extraParaInspeccionar.esRenta ? 'Selecciona la dimensión / modelo:' : 'Selecciona el modelo / presentación:'}
                  </span>
                  <div className="grid-opciones-variantes-extra">
                    {extraParaInspeccionar.variantes.map((v) => {
                      const seleccionada = varianteExtraInspeccion?.sku === v.sku;
                      return (
                        <button
                          key={v.sku}
                          type="button"
                          className={`btn-variante-extra-chip ${seleccionada ? 'activa' : ''}`}
                          onClick={() => seleccionarVarianteExtraInspeccion(v)}
                        >
                          <span>{v.nombre}</span>
                          <span className="precio-chip">${v.pvp.toFixed(2)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mensaje en la Cinta cuando el extra inspeccionado es una cinta */}
              {esProductoExtraCinta({
                nombre: extraParaInspeccionar.nombre,
                slug: extraParaInspeccionar.slug,
              }) &&
                (() => {
                  const esCondExtra = esCintaDeCondolencias({
                    nombre: extraParaInspeccionar.nombre,
                    slug: extraParaInspeccionar.slug,
                    esCondolencias:
                      esProductoCondolencias ||
                      tieneUsoCondolencias(extraParaInspeccionar),
                  });
                  const frasesDisp = obtenerMensajesCintaPorTipo(
                    catalogoMensajesCinta,
                    esCondExtra ? 'condolencias' : 'dedicatoria'
                  );
                  const palabrasExtraCustom = contarPalabrasMensajeCinta(
                    mensajeCintaExtraPersonalizada
                  );
                  const excedeExtraCustom =
                    modoCintaExtraInspeccion === 'personalizada' &&
                    palabrasExtraCustom > MAX_PALABRAS_CINTA_PERSONALIZADA;
                  return (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: '11px',
                        background: esCondExtra ? '#F4F7F5' : '#FDF2F8',
                        border: esCondExtra
                          ? '1px solid #C8DDD0'
                          : '1px solid #FBCFE8',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        marginTop: '10px',
                        marginBottom: '10px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 800,
                          color: esCondExtra ? '#1F3528' : '#9D174D',
                        }}
                      >
                        {esCondExtra
                          ? '🕊️ Mensaje en la Cinta de Condolencias:'
                          : '🎀 Mensaje en la Cinta Dedicatoria:'}
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {frasesDisp.map((frase) => {
                          const activa =
                            modoCintaExtraInspeccion === 'catalogo' &&
                            mensajeCintaExtraCatalogo === frase;
                          return (
                            <button
                              key={`extra-cinta-${frase}`}
                              type="button"
                              aria-pressed={activa}
                              onClick={() => {
                                setModoCintaExtraInspeccion('catalogo');
                                setMensajeCintaExtraCatalogo(frase);
                                setErrorCintaExtraInspeccion(null);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '6px 11px',
                                borderRadius: '999px',
                                border: activa
                                  ? esCondExtra
                                    ? '2px solid #1F3528'
                                    : '2px solid #9D174D'
                                  : '1px solid #DFD7CD',
                                background: activa
                                  ? esCondExtra
                                    ? '#2F4737'
                                    : '#BE185D'
                                  : '#FFFFFF',
                                color: activa ? '#FFFFFF' : '#27272A',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              {activa && <Check size={12} strokeWidth={3} />}
                              <span>{frase}</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          aria-pressed={modoCintaExtraInspeccion === 'personalizada'}
                          onClick={() => {
                            setModoCintaExtraInspeccion('personalizada');
                            setErrorCintaExtraInspeccion(null);
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '6px 11px',
                            borderRadius: '999px',
                            border:
                              modoCintaExtraInspeccion === 'personalizada'
                                ? '2px solid #221E1B'
                                : '1px dashed #9D174D',
                            background:
                              modoCintaExtraInspeccion === 'personalizada'
                                ? '#221E1B'
                                : '#FFFFFF',
                            color:
                              modoCintaExtraInspeccion === 'personalizada'
                                ? '#FFFFFF'
                                : '#9D174D',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <span>
                            ✏️ Personalizada (máx. {MAX_PALABRAS_CINTA_PERSONALIZADA} palabras)
                          </span>
                        </button>
                      </div>

                      {modoCintaExtraInspeccion === 'personalizada' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <input
                            type="text"
                            maxLength={80}
                            value={mensajeCintaExtraPersonalizada}
                            onChange={(e) => {
                              setMensajeCintaExtraPersonalizada(e.target.value);
                              setErrorCintaExtraInspeccion(null);
                            }}
                            placeholder={
                              esCondExtra
                                ? 'Ej. CON ETERNO CARIÑO (máx. 4 palabras)'
                                : 'Ej. Feliz Día Mamá (máx. 4 palabras)'
                            }
                            style={{
                              flex: 1,
                              padding: '8px 11px',
                              borderRadius: '9px',
                              border: excedeExtraCustom
                                ? '1.5px solid #DC2626'
                                : '1px solid #D5CFC4',
                              fontSize: '0.8rem',
                              background: '#FFFFFF',
                              color: '#1F1C19',
                            }}
                          />
                          <span
                            style={{
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              color: excedeExtraCustom ? '#B91C1C' : '#2F4737',
                              background: excedeExtraCustom ? '#FEF2F2' : '#FFFFFF',
                              border: excedeExtraCustom
                                ? '1px solid #FECACA'
                                : '1px solid #C8DDD0',
                              padding: '4px 8px',
                              borderRadius: '999px',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {palabrasExtraCustom}/{MAX_PALABRAS_CINTA_PERSONALIZADA} palabras
                          </span>
                        </div>
                      )}

                      {errorCintaExtraInspeccion && (
                        <div
                          role="alert"
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            color: '#B91C1C',
                          }}
                        >
                          ⚠️ {errorCintaExtraInspeccion}
                        </div>
                      )}
                    </div>
                  );
                })()}

              {/* Beneficios / Garantías del Extra o Renta */}
              <div className="badges-beneficios-extra">
                <div className="beneficio-extra-item">
                  <Sparkles size={14} />
                  <span>
                    {extraParaInspeccionar.esRenta
                      ? 'Mobiliario de alta resistencia y acabado estético premium para eventos'
                      : 'Elaborado y colocado cuidadosamente en taller por floristas'}
                  </span>
                </div>
                <div className="beneficio-extra-item">
                  <Truck size={14} />
                  <span>
                    {extraParaInspeccionar.esRenta
                      ? 'Coordinamos entrega oportuna y retiro al finalizar la celebración (24h)'
                      : 'Se despacha e integra directamente en el viaje de tu arreglo'}
                  </span>
                </div>
              </div>

              {/* Botones de Acción */}
              <div className="acciones-preview-extra">
                {esComboActivo &&
                componentesComboResueltos.some((c) => c.prodHijo.id === extraParaInspeccionar.id) ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primario btn-agregar-extra-preview"
                      onClick={() => {
                        setModoCompraCombo('personalizado');
                        cerrarInspeccionExtra();
                      }}
                      title="Personalizar cantidades o tamaños en el Set"
                      aria-label="Personalizar en el Set"
                    >
                      <Sliders size={16} />
                      <span>Personalizar en Set</span>
                    </button>
                    <button
                      type="button"
                      className="btn-volver-arreglo"
                      onClick={cerrarInspeccionExtra}
                      title="Volver al Set"
                      aria-label="Volver al Set"
                    >
                      Volver al Set
                    </button>
                  </>
                ) : (
                  <>
                    {extraParaInspeccionar.extraCantidad?.multiple && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '10px',
                          marginBottom: '8px',
                        }}
                      >
                        <span style={{ fontSize: '0.86rem', fontWeight: 700, color: '#3F3F46' }}>Cantidad</span>
                        <button
                          type="button"
                          aria-label="Una unidad menos"
                          onClick={() => cambiarCantidadExtra(extraParaInspeccionar, -1)}
                          style={{ ...estiloBotonCantidadExtra, width: '32px', height: '32px' }}
                        >
                          −
                        </button>
                        <strong style={{ fontSize: '1rem', minWidth: '24px', textAlign: 'center' }}>
                          {cantidadDeExtra(extraParaInspeccionar)}
                        </strong>
                        <button
                          type="button"
                          aria-label="Una unidad más"
                          onClick={() => cambiarCantidadExtra(extraParaInspeccionar, 1)}
                          style={{ ...estiloBotonCantidadExtra, width: '32px', height: '32px' }}
                        >
                          +
                        </button>
                      </div>
                    )}
                    {complementosSeleccionados.includes(extraParaInspeccionar.id) ? (
                      <>
                        {esProductoExtraCinta({
                          nombre: extraParaInspeccionar.nombre,
                          slug: extraParaInspeccionar.slug,
                        }) && (
                          <button
                            type="button"
                            className="btn btn-primario btn-agregar-extra-preview"
                            onClick={() =>
                              confirmarAgregarExtraDesdeInspeccion(extraParaInspeccionar)
                            }
                          >
                            <Check size={16} />
                            <span>Guardar mensaje</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-quitar-extra-preview"
                          onClick={() =>
                            confirmarQuitarExtraDesdeInspeccion(extraParaInspeccionar)
                          }
                        >
                          <Check size={16} />
                          <span>
                            {extraParaInspeccionar.esRenta
                              ? '✓ En Renta Agregado — Quitar de la orden'
                              : '✓ Extra Agregado — Quitar de mi Pedido'}
                          </span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primario btn-agregar-extra-preview"
                        onClick={() => confirmarAgregarExtraDesdeInspeccion(extraParaInspeccionar)}
                      >
                        <Plus size={16} />
                        <span>
                          {extraParaInspeccionar.esRenta
                            ? `Agregar en Renta (+${(varianteExtraInspeccion?.pvp ?? obtenerVarianteComplemento(extraParaInspeccionar)?.pvp ?? 0).toFixed(2)})`
                            : extraParaInspeccionar.extraCantidad?.multiple
                              ? `Agregar ${cantidadDeExtra(extraParaInspeccionar)} (+${subtotalExtra(
                                  varianteExtraInspeccion ?? obtenerVarianteComplemento(extraParaInspeccionar),
                                  cantidadDeExtra(extraParaInspeccionar)
                                ).toFixed(2)})`
                              : `Agregar este Detalle (+${(varianteExtraInspeccion?.pvp ?? obtenerVarianteComplemento(extraParaInspeccionar)?.pvp ?? 0).toFixed(2)})`}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-volver-arreglo"
                      onClick={cerrarInspeccionExtra}
                    >
                      {extraParaInspeccionar.esRenta ? 'Volver al producto' : 'Volver a la selección de flores'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Previsualización Interactiva de Ejemplo de Tarjeta (Dedicatoria o Condolencias — Incluida Gratis) */}
      {verEjemploTarjeta && (() => {
        const vistaEjemploActual: 'IMPRESA' | 'DIGITAL' | 'CONDOLENCIAS' =
          esTarjetaCondolenciasActiva
            ? 'CONDOLENCIAS'
            : permiteTarjetaImpresa && !permiteTarjetaDigital
              ? 'IMPRESA'
              : !permiteTarjetaImpresa && permiteTarjetaDigital
                ? 'DIGITAL'
                : tabEjemploTarjeta === 'DIGITAL'
                  ? 'DIGITAL'
                  : 'IMPRESA';
        const esEjemploDigital = vistaEjemploActual === 'DIGITAL';
        const esEjemploCondol = vistaEjemploActual === 'CONDOLENCIAS';
        const lyricsEjemplo = (dedicatoria.lyricsTexto || '')
          .split(/\r?\n/)
          .map((linea) => linea.trim())
          .filter(Boolean)
          .map((texto, idx) => ({ tiempo: idx * 5, texto }));

        return (
        <div
          className="modal-backdrop-preview-extra"
          onClick={() => setVerEjemploTarjeta(false)}
        >
          <div
            className="modal-ejemplo-tarjeta-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={
              esEjemploCondol
                ? 'Ejemplo de Tarjeta de Condolencias Gratis'
                : 'Ejemplo de Tarjeta Dedicatoria Gratis'
            }
          >
            <button
              type="button"
              className="btn-cerrar-preview-extra"
              onClick={() => setVerEjemploTarjeta(false)}
              title="Cerrar vista previa de tarjeta"
              aria-label="Cerrar vista previa"
            >
              <X size={18} />
            </button>

            <div className="encabezado-modal-ejemplo-tarjeta">
              <span className="badge-gratis-modal-tarjeta">
                {esEjemploCondol
                  ? '🕊️ Tarjeta de Condolencias · Incluida Gratis ($0.00)'
                  : esEjemploDigital
                    ? '🎵 Tarjeta Dedicatoria Digital · Con música y lyric'
                    : '💌 Tarjeta Dedicatoria Impresa · Sin portada exterior'}
              </span>
              <h3 style={{ margin: '6px 0 4px', fontSize: '1.08rem', color: '#1F1C19' }}>
                {esEjemploCondol
                  ? 'Ejemplo de tu Tarjeta de Condolencias'
                  : esEjemploDigital
                    ? 'Ejemplo interactivo de Tarjeta Digital'
                    : 'Ejemplo interactivo de Tarjeta Impresa'}
              </h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#5E564F', lineHeight: 1.45 }}>
                {esEjemploCondol
                  ? 'Esta tarjeta sobria va incluida sin costo (sin "Para:" en portada ni música). Puedes redactar tu mensaje ahora o actualizarlo desde el enlace en tu correo.'
                  : esEjemploDigital
                    ? 'Incluye "Para:" en portada, canción de fondo y letra opcional. Puedes configurarla ahora o desde el enlace que llegará a tu correo.'
                    : 'Toca la tarjeta para abrirla y ver el interior. La portada impresa no lleva "Para:" exterior; tu mensaje y firma se imprimen adentro.'}
              </p>

              {!esEjemploCondol && permiteTarjetaImpresa && permiteTarjetaDigital && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: '6px',
                    flexWrap: 'wrap',
                    marginTop: '8px',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setTabEjemploTarjeta('IMPRESA')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '999px',
                      border: !esEjemploDigital ? '1.5px solid #2F4737' : '1px solid #D5CFC4',
                      background: !esEjemploDigital ? '#2F4737' : '#FFFFFF',
                      color: !esEjemploDigital ? '#FFFFFF' : '#44403C',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    💌 Impresa (sin &ldquo;Para:&rdquo;)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTabEjemploTarjeta('DIGITAL')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '999px',
                      border: esEjemploDigital ? '1.5px solid #2F4737' : '1px solid #D5CFC4',
                      background: esEjemploDigital ? '#2F4737' : '#FFFFFF',
                      color: esEjemploDigital ? '#FFFFFF' : '#44403C',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    🎵 Digital (con &ldquo;Para:&rdquo;, música y lyric)
                  </button>
                </div>
              )}
            </div>

            <div className="visor-ejemplo-tarjeta-embebido">
              <TarjetaDedicatoriaDigitalInteractiva
                token="ejemplo-preview"
                modoEmbebido
                mostrarParaEnPortada={esEjemploDigital}
                datosIniciales={{
                  ordenId: 'ejemplo-preview',
                  codigo: 'EJEMPLO',
                  negocio: 'tinkay',
                  tipo: esEjemploCondol
                    ? 'CONDOLENCIAS_PLANA'
                    : esEjemploDigital
                      ? 'SOLO_DIGITAL'
                      : 'DIPTICO',
                  destinatario: esEjemploDigital
                    ? dedicatoria.para.trim() || 'Alguien muy especial'
                    : '',
                  remitente:
                    dedicatoria.de.trim() ||
                    (esEjemploCondol ? 'Familia Martínez' : 'Con todo mi cariño'),
                  dedicatoria:
                    dedicatoria.mensaje.trim() ||
                    (esEjemploCondol
                      ? 'Acompañamos a su familia en este momento de profundo dolor. Que el amor y los recuerdos compartidos les brinden paz y fortaleza.'
                      : 'Que cada flor te recuerde lo especial que eres. Gracias por llenar mis días de luz y alegría.'),
                  musicaUrl: esEjemploDigital
                    ? dedicatoria.musicaUrl?.trim() || 'https://www.youtube.com/watch?v=cNGjD0VG4R8'
                    : undefined,
                  musicaTitulo: esEjemploDigital
                    ? dedicatoria.musicaTitulo?.trim() || 'Ed Sheeran — Perfect'
                    : undefined,
                  lyrics: esEjemploDigital
                    ? lyricsEjemplo.length > 0
                      ? lyricsEjemplo
                      : [
                          { tiempo: 2, texto: 'I found a love for me' },
                          { tiempo: 15, texto: 'Darling, just dive right in' },
                          { tiempo: 22, texto: 'Well, I found a girl, beautiful and sweet' },
                        ]
                    : undefined,
                }}
              />
            </div>

            <div className="acciones-modal-ejemplo-tarjeta">
              <button
                type="button"
                className="btn btn-primario"
                onClick={() => {
                  setIncluirDedicatoria(true);
                  setVerEjemploTarjeta(false);
                  window.setTimeout(() => {
                    dedicatoriaRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'center',
                    });
                  }, 120);
                }}
                title="Escribir el mensaje de la tarjeta ahora mismo"
                aria-label="Escribir ahora"
                style={{
                  flex: 1,
                  justifyContent: 'center',
                  minHeight: '42px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                }}
              >
                <span>Escribir ahora</span>
              </button>
              <button
                type="button"
                onClick={() => setVerEjemploTarjeta(false)}
                title="Dejar pendiente para llenar o actualizar más tarde"
                aria-label="Llenar más tarde"
                style={{
                  flex: 1,
                  minHeight: '42px',
                  padding: '9px 14px',
                  borderRadius: '999px',
                  border: '1.5px solid #D5CFC4',
                  background: '#FFFFFF',
                  color: '#2D4734',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Llenar más tarde
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Visor de foto de muestra del inventario (Rosas y Orquídeas) */}
      {muestraColorModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Muestra de ${muestraColorModal.tipo === 'orquidea' ? 'Orquídea' : 'Rosa'} ${muestraColorModal.etiqueta}`}
          onClick={() => setMuestraColorModal(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10050,
            background: 'rgba(15, 23, 42, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '420px',
              background: '#FFFFFF',
              borderRadius: '18px',
              border: '1px solid #E6E2DA',
              boxShadow: '0 24px 60px rgba(0,0,0,0.34)',
              padding: '16px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <strong style={{ fontSize: '0.94rem', color: '#1F1C19' }}>
                {muestraColorModal.tipo === 'orquidea'
                  ? `🌺 Orquídea ${muestraColorModal.etiqueta}`
                  : `🌹 Rosa ${muestraColorModal.etiqueta}`}
              </strong>
              <button
                type="button"
                onClick={() => setMuestraColorModal(null)}
                aria-label="Cerrar muestra"
                style={{
                  border: 'none',
                  background: '#F4F2EE',
                  color: '#3A3530',
                  width: '30px',
                  height: '30px',
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            <div
              style={{
                borderRadius: '14px',
                overflow: 'hidden',
                background: '#FAF8F5',
                border: '1px solid #EDE9E0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={muestraColorModal.imagenUrl}
                alt={`Muestra ${muestraColorModal.etiqueta}`}
                style={{
                  width: '100%',
                  maxHeight: '55vh',
                  objectFit: 'contain',
                  display: 'block',
                }}
              />
            </div>

            <span style={{ fontSize: '0.73rem', color: '#57524C', textAlign: 'center' }}>
              Foto real de muestra registrada en nuestro inventario de flores.
            </span>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => {
                  if (muestraColorModal.tipo === 'orquidea') {
                    setColorOrquideaSel(muestraColorModal.clave);
                  } else if (!coloresRosasSel.includes(muestraColorModal.etiqueta)) {
                    toggleColorRosaCliente(muestraColorModal.etiqueta);
                  }
                  setErrorPersonalizacion(null);
                  setMuestraColorModal(null);
                }}
                style={{
                  flex: 1,
                  minHeight: '40px',
                  padding: '8px 14px',
                  borderRadius: '999px',
                  border: 'none',
                  background: '#BE185D',
                  color: '#FFFFFF',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Elegir este color
              </button>
              <button
                type="button"
                onClick={() => setMuestraColorModal(null)}
                style={{
                  minHeight: '40px',
                  padding: '8px 14px',
                  borderRadius: '999px',
                  border: '1px solid #D5CFC4',
                  background: '#FFFFFF',
                  color: '#3A3530',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
