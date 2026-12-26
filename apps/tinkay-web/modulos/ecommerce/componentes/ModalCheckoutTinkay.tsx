'use client';
import { SelectConBuscador } from "@eco/comercio";

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BotonPagoPlux,
  GuiaAnimadaLinkUnicoPago,
  SelectorUbicacionEntrega,
  actualizarDatosEntregaPostPagoAction,
  construirUrlWhatsappTienda,
  descargarArchivoFacturaRideSri,
  dispararEventoPixelNavegador,
  esLinkUnicoPagoTarjetaActivo,
  imprimirFacturaRideSri,
  leerAtribucionNavegador,
  obtenerConfiguracionTiendaCheckoutAction,
  obtenerEmisorDefectoPorNegocio,
  obtenerEmisorRideNegocioAction,
  obtenerEstadoRegaloPrimeraCompraAction,
  obtenerPasarelasCheckoutAction,
  obtenerPrimeraFechaEntregaDisponible,
  registrarPedidoTiendaAction,
  resolverHorariosRepartoParaFecha,
  subirComprobanteTransferenciaAction,
  validarFechaYHorarioEntrega,
  type ComprobanteTransferenciaSubido,
  type ConfiguracionEmisorSri,
  type ConfiguracionTiendaCheckout,
  type DetalleErrorPlux,
  type EstadoRegaloPrimeraCompra,
  type FacturaElectronicaResumen,
  type PagoPluxConsultado,
} from '@eco/comercio';
import {
  IconoWhatsappVector,
  abrirWhatsappTiendaConPuenteOmnicanal,
  obtenerContextoVisitanteOmnicanal,
} from '../puente-omnicanal-cliente';
import {
  PAISES_TELEFONO,
  PAIS_TELEFONO_DEFECTO,
} from '@eco/identidad/paises';
import {
  codigosNegocio,
  proyectarPerfilPorNegocio,
} from '@eco/identidad/negocio';
import { crearClienteNavegador } from '@eco/supabase/cliente';
import { useCarrito } from '../contexto-carrito';
import type { FranjaHoraria } from '../tipos';
// pdf-lib se carga solo al pedir el comprobante (ver handleDescargarPdfPedido).
import { formatearNombreProductoConVariante } from '@eco/comercio/nombre-producto';
import {
  X,
  CreditCard,
  Building2,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Download,
  Printer,
  FileText,
  Gift,
  Truck,
  Store,
  Upload,
  AlertTriangle,
  Copy,
  Check,
  MessageCircle,
  Loader2,
  MapPin,
  Trash2,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  BookUser,
  Calendar,
  Clock,
  ExternalLink,
  EyeOff,
  Heart,
  User,
} from 'lucide-react';

const CLAVE_WHATSAPP_CHECKOUT_STORAGE = 'tinkay_checkout_whatsapp_v1';

const PAISES_ORDENADOS_POR_PREFIJO = [...PAISES_TELEFONO].sort(
  (a, b) => b.prefijo.length - a.prefijo.length
);

function extraerPaisYTelefonoLocal(
  entrada: string,
  paisActual: string
): { pais: string; telefonoLocal: string; detectoPrefijo: boolean } {
  const texto = (entrada || '').trim();
  if (!texto) return { pais: paisActual, telefonoLocal: '', detectoPrefijo: false };

  const compacto = texto.replace(/[\s().-]+/g, '');
  const normalizadoMas = compacto.startsWith('00') ? `+${compacto.slice(2)}` : compacto;

  if (normalizadoMas.startsWith('+')) {
    const encontrado = PAISES_ORDENADOS_POR_PREFIJO.find((p) =>
      normalizadoMas.startsWith(p.prefijo)
    );
    if (encontrado) {
      const resto = normalizadoMas.slice(encontrado.prefijo.length).replace(/\D+/g, '');
      return {
        pais: encontrado.codigo,
        telefonoLocal: resto,
        detectoPrefijo: true,
      };
    }
  }

  const soloDigitos = compacto.replace(/\D+/g, '');
  const prefActualDig = (
    PAISES_TELEFONO.find((p) => p.codigo === paisActual)?.prefijo ?? '+593'
  ).replace(/\D+/g, '');
  if (
    prefActualDig &&
    soloDigitos.startsWith(prefActualDig) &&
    soloDigitos.length >= prefActualDig.length + 8
  ) {
    return {
      pais: paisActual,
      telefonoLocal: soloDigitos.slice(prefActualDig.length),
      detectoPrefijo: true,
    };
  }

  return { pais: paisActual, telefonoLocal: texto, detectoPrefijo: false };
}

async function comprimirImagenComprobanteSiNecesario(archivo: File): Promise<File> {
  if (!archivo.type.startsWith('image/') || archivo.size <= 1_100_000) {
    return archivo;
  }
  return new Promise((resolve) => {
    try {
      const urlObj = URL.createObjectURL(archivo);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(urlObj);
        const maxDim = 1400;
        let ancho = img.width;
        let alto = img.height;
        if (ancho > maxDim || alto > maxDim) {
          if (ancho >= alto) {
            alto = Math.round((alto * maxDim) / ancho);
            ancho = maxDim;
          } else {
            ancho = Math.round((ancho * maxDim) / alto);
            alto = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = ancho;
        canvas.height = alto;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(archivo);
          return;
        }
        ctx.drawImage(img, 0, 0, ancho, alto);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(archivo);
              return;
            }
            const nombreBase = archivo.name.replace(/\.[^.]+$/, '') || 'comprobante';
            resolve(
              new File([blob], `${nombreBase}.jpg`, {
                type: 'image/jpeg',
                lastModified: Date.now(),
              })
            );
          },
          'image/jpeg',
          0.82
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(urlObj);
        resolve(archivo);
      };
      img.src = urlObj;
    } catch {
      resolve(archivo);
    }
  });
}

export function ModalCheckoutTinkay() {
  const {
    checkoutAbierto,
    setCheckoutAbierto,
    items,
    actualizarCantidad,
    eliminarItem,
    subtotalBaseImponible,
    totalIva,
    totalFlete,
    totalRecargoHorarioExacto,
    totalPagar,
    modalidadEntrega,
    setModalidadEntrega,
    entregaUnificada,
    actualizarEntregaUnificada,
    configLogistica,
    configTiendaCheckout,
    vaciarCarrito,
  } = useCarrito();

  const [configCheckoutLocal, setConfigCheckoutLocal] =
    useState<ConfiguracionTiendaCheckout>(configTiendaCheckout);

  const hoyEcuadorYmd = useMemo(() => {
    try {
      const ymd = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Guayaquil',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      if (/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return ymd;
    } catch {
      // Fallback
    }
    return new Date().toISOString().split('T')[0] ?? '';
  }, []);

  useEffect(() => {
    if (!checkoutAbierto || !hoyEcuadorYmd) return;
    const val = validarFechaYHorarioEntrega(
      configLogistica,
      entregaUnificada.fechaEntrega,
      entregaUnificada.franjaHoraria
    );
    if (!val.valida) {
      const primera = obtenerPrimeraFechaEntregaDisponible(configLogistica);
      actualizarEntregaUnificada({
        fechaEntrega: primera.fecha,
        franjaHoraria: primera.franjaSugerida as FranjaHoraria,
      });
    }
  }, [
    checkoutAbierto,
    hoyEcuadorYmd,
    configLogistica,
    entregaUnificada.fechaEntrega,
    entregaUnificada.franjaHoraria,
    actualizarEntregaUnificada,
  ]);

  const horariosFechaActiva = useMemo(
    () => resolverHorariosRepartoParaFecha(configLogistica, entregaUnificada.fechaEntrega),
    [configLogistica, entregaUnificada.fechaEntrega]
  );

  const franjasOpcionesActivas = useMemo(() => {
    if (horariosFechaActiva.franjas.length > 0) return horariosFechaActiva.franjas;
    return (
      configLogistica.horariosReparto?.franjasDefecto ?? [
        { id: 'franja_a', codigo: 'A', etiqueta: 'A) 09:00 - 13:00', horaInicio: '09:00', horaFin: '13:00', activo: true },
        { id: 'franja_b', codigo: 'B', etiqueta: 'B) 13:00 - 17:00', horaInicio: '13:00', horaFin: '17:00', activo: true },
        { id: 'franja_c', codigo: 'C', etiqueta: 'C) 17:00 - 20:00', horaInicio: '17:00', horaFin: '20:00', activo: true },
      ]
    );
  }, [horariosFechaActiva, configLogistica]);

  useEffect(() => {
    if (horariosFechaActiva.cerradoTotal || franjasOpcionesActivas.length === 0) return;
    const etiquetas = franjasOpcionesActivas.map((f) => f.etiqueta);
    if (
      entregaUnificada.franjaHoraria !== 'hora_exacta' &&
      !etiquetas.includes(entregaUnificada.franjaHoraria)
    ) {
      actualizarEntregaUnificada({ franjaHoraria: etiquetas[0] as FranjaHoraria });
    } else if (
      entregaUnificada.franjaHoraria === 'hora_exacta' &&
      !horariosFechaActiva.permitirHoraExacta
    ) {
      actualizarEntregaUnificada({ franjaHoraria: etiquetas[0] as FranjaHoraria });
    }
  }, [horariosFechaActiva, franjasOpcionesActivas, entregaUnificada.franjaHoraria, actualizarEntregaUnificada]);
  const [pasarelaPluxActiva, setPasarelaPluxActiva] = useState<boolean>(
    configTiendaCheckout.tarjetaCreditoHabilitada !== false
  );
  const [metodoPago, setMetodoPago] = useState<'plux' | 'transferencia'>(
    configTiendaCheckout.transferencia?.habilitada === false &&
      configTiendaCheckout.tarjetaCreditoHabilitada !== false
      ? 'plux'
      : 'transferencia'
  );
  const [ambientePlux, setAmbientePlux] = useState<string>('PRUEBAS');
  const [paso, setPaso] = useState<'formulario' | 'procesando' | 'exito'>('formulario');
  const [pasoWizard, setPasoWizard] = useState<1 | 2 | 3 | 4>(1);
  const [codigoOrdenGenerado, setCodigoOrdenGenerado] = useState<string>('');
  const [errorPago, setErrorPago] = useState<string | null>(null);
  const [errorPluxDetalle, setErrorPluxDetalle] = useState<DetalleErrorPlux | null>(null);
  const alertaPluxEnviadaRef = useRef<string | null>(null);
  const [preparandoOrdenPlux, setPreparandoOrdenPlux] = useState<boolean>(false);
  const huellaAutoPluxRef = useRef<string | null>(null);
  const [ordenPluxPreparada, setOrdenPluxPreparada] = useState<{
    id: string;
    codigoOrden: string;
    tokenAprobacion: string;
    tokenEdicionTarjeta?: string;
    respaldoFirmado?: string;
    huella: string;
  } | null>(null);
  const [estadoRegalo, setEstadoRegalo] = useState<EstadoRegaloPrimeraCompra | null>(null);
  const [usuarioRegistradoTinkay, setUsuarioRegistradoTinkay] = useState<boolean>(false);
  const [verificandoEstadoCuenta, setVerificandoEstadoCuenta] = useState<boolean>(true);
  const [omitirInvitacionRegistro, setOmitirInvitacionRegistro] = useState<boolean>(false);
  const [aceptoObsequioBienvenida, setAceptoObsequioBienvenida] = useState<boolean>(true);
  const [mostrarMapaEntrega, setMostrarMapaEntrega] = useState<boolean>(false);
  const [datoCopiado, setDatoCopiado] = useState<string | null>(null);

  // Comprobante de transferencia (imagen o PDF)
  const [subiendoComprobante, setSubiendoComprobante] = useState<boolean>(false);
  const [comprobanteSubido, setComprobanteSubido] =
    useState<ComprobanteTransferenciaSubido | null>(null);

  const [resumenExito, setResumenExito] = useState<{
    totalPagado: number;
    subtotalProductos: number;
    costoEnvio: number;
    recargoHorarioExacto: number;
    ivaIncluido: number;
    entregaTexto: string;
    modalidadEntregaEtiqueta: string;
    fechaEntrega?: string;
    horarioEntrega?: string;
    destinatarioNombre?: string;
    destinatarioTelefono?: string;
    direccionEntrega?: string;
    referenciaEntrega?: string;
    instruccionesEntrega?: string;
    envioAnonimo?: boolean;
    esTransferencia?: boolean;
    estadoEtiqueta?: string;
    metodoPagoEtiqueta?: string;
    nombreCliente?: string;
    whatsappCliente?: string;
    correoCliente?: string;
    comprobanteAdjuntoNombre?: string;
    itemsComprados?: Array<{
      nombre: string;
      variante: string;
      cantidad: number;
      subtotal: number;
      personalizacionResumen?: string;
      dedicatoriaResumen?: string;
    }>;
    incluyoObsequio?: boolean;
    nombreObsequio?: string;
    tokenAprobacion?: string;
    tokenEdicionTarjeta?: string;
    autorizacionPlux?: string | null;
    facturaElectronica?: FacturaElectronicaResumen | null;
    emisorFactura?: ConfiguracionEmisorSri | null;
    creadoEn?: string;
  } | null>(null);
  const [descargandoPdfPedido, setDescargandoPdfPedido] = useState<boolean>(false);
  const [errorPdfPedido, setErrorPdfPedido] = useState<string | null>(null);
  const [postPagoEntrega, setPostPagoEntrega] = useState<{
    fechaEntrega: string;
    franjaHoraria: string;
    destinatarioNombre: string;
    destinatarioTelefono: string;
    instruccionesEntrega: string;
    envioAnonimo: boolean;
  }>({
    fechaEntrega: '',
    franjaHoraria: '',
    destinatarioNombre: '',
    destinatarioTelefono: '',
    instruccionesEntrega: '',
    envioAnonimo: false,
  });
  const [guardandoPostPago, setGuardandoPostPago] = useState<boolean>(false);
  const [avisoPostPagoOk, setAvisoPostPagoOk] = useState<string | null>(null);
  const [errorPostPago, setErrorPostPago] = useState<string | null>(null);
  const contenedorModalRef = useRef<HTMLDivElement | null>(null);
  const [emisorNegocio, setEmisorNegocio] = useState<ConfiguracionEmisorSri>(() =>
    obtenerEmisorDefectoPorNegocio('tinkay')
  );

  // Datos de Facturación SRI & Contacto WhatsApp
  const [paisWhatsapp, setPaisWhatsapp] = useState<string>(PAIS_TELEFONO_DEFECTO);
  const [soportaSelectorContactos, setSoportaSelectorContactos] = useState<boolean>(false);
  const [datosFactura, setDatosFactura] = useState({
    nombreCompleto: '',
    identificacion: '',
    correo: '',
    telefono: '',
  });

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      'contacts' in navigator &&
      'ContactsManager' in window
    ) {
      setSoportaSelectorContactos(true);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Cumplimiento PCI / privacidad: nunca persistir teléfono o datos de tarjeta en localStorage
    try {
      window.localStorage.removeItem(CLAVE_WHATSAPP_CHECKOUT_STORAGE);
    } catch {
      // Ignorar modo privado sin localStorage
    }
  }, []);

  const handleElegirDesdeContactos = async () => {
    if (typeof navigator === 'undefined') return;
    const navContactos = navigator as Navigator & {
      contacts?: {
        select: (
          props: string[],
          opts?: { multiple?: boolean }
        ) => Promise<Array<{ tel?: string[]; name?: string[] }>>;
      };
    };
    if (!navContactos.contacts?.select) return;
    try {
      const seleccionados = await navContactos.contacts.select(['tel'], { multiple: false });
      const telElegido = seleccionados?.[0]?.tel?.find((t) => Boolean(t && t.trim()));
      if (!telElegido) return;
      const parsed = extraerPaisYTelefonoLocal(telElegido, paisWhatsapp);
      setPaisWhatsapp(parsed.pais);
      setErrorPago(null);
      setDatosFactura((prev) => ({
        ...prev,
        telefono: parsed.telefonoLocal.replace(/[^\d\s-]/g, '').trim(),
      }));
    } catch {
      // Usuario canceló o navegador no autorizó la selección de contactos
    }
  };

  const linkUnicoTarjetaActivo = esLinkUnicoPagoTarjetaActivo(configCheckoutLocal);
  const urlLinkUnicoTarjeta = (configCheckoutLocal.linkUnicoPagoTarjeta?.url || '').trim();
  const tarjetaHabilitada =
    (pasarelaPluxActiva || linkUnicoTarjetaActivo) &&
    configCheckoutLocal.tarjetaCreditoHabilitada !== false;

  useEffect(() => {
    setConfigCheckoutLocal(configTiendaCheckout);
  }, [configTiendaCheckout]);

  useEffect(() => {
    if (!tarjetaHabilitada && metodoPago === 'plux') {
      setMetodoPago('transferencia');
      setOrdenPluxPreparada(null);
    } else if (!configCheckoutLocal.transferencia?.habilitada && tarjetaHabilitada && metodoPago === 'transferencia') {
      setMetodoPago('plux');
    }
  }, [tarjetaHabilitada, configCheckoutLocal.transferencia?.habilitada, metodoPago]);

  useEffect(() => {
    if (!checkoutAbierto) return;
    let cancelado = false;
    setPasoWizard(1);
    setErrorPago(null);
    huellaAutoPluxRef.current = null;
    setVerificandoEstadoCuenta(true);
    setOmitirInvitacionRegistro(false);

    if (typeof window !== 'undefined') {
      const prefGuardada = window.localStorage.getItem('tinkay_obsequio_bienvenida_aceptado');
      setAceptoObsequioBienvenida(prefGuardada !== '0');

      // Eliminar cualquier residuo heredado de WhatsApp en localStorage
      try {
        window.localStorage.removeItem(CLAVE_WHATSAPP_CHECKOUT_STORAGE);
      } catch {
        // Ignorar errores de almacenamiento local
      }
    }

    obtenerConfiguracionTiendaCheckoutAction('tinkay')
      .then((cfg) => {
        if (!cancelado && cfg) {
          setConfigCheckoutLocal(cfg);
          if (cfg.tarjetaCreditoHabilitada === false) {
            setPasarelaPluxActiva(false);
            setMetodoPago('transferencia');
            setOrdenPluxPreparada(null);
          }
        }
      })
      .catch(() => {});

    obtenerPasarelasCheckoutAction('tinkay')
      .then((res) => {
        if (cancelado || !res.ok) return;
        const plux = res.data.find((p) => p.pasarela === 'PLUX');
        const habilitada = Boolean(plux);
        setPasarelaPluxActiva(habilitada);
        if (plux?.ambiente) setAmbientePlux(plux.ambiente);
        if (!habilitada) {
          setMetodoPago('transferencia');
          setOrdenPluxPreparada(null);
        }
      })
      .catch(() => {});

    obtenerEmisorRideNegocioAction('tinkay')
      .then((emi) => {
        if (!cancelado && emi) setEmisorNegocio(emi);
      })
      .catch(() => {});

    // Verificar estado de registro en Tinkay + elegibilidad e imagen real del obsequio de bienvenida
    (async () => {
      try {
        const supabase = crearClienteNavegador();
        const [resRegalo, authRes] = await Promise.all([
          obtenerEstadoRegaloPrimeraCompraAction('tinkay').catch(() => null),
          supabase.auth.getUser(),
        ]);

        if (!cancelado && resRegalo) {
          setEstadoRegalo(resRegalo);
        }

        const user = authRes.data?.user;
        if (!user || cancelado) {
          if (!cancelado) {
            setUsuarioRegistradoTinkay(false);
            setVerificandoEstadoCuenta(false);
          }
          return;
        }
        const codigos = codigosNegocio('tinkay');
        const [{ data: memTinkay }, { data: perfilRaw }] = await Promise.all([
          supabase
            .schema('comun_seguridad')
            .from('seg_membresia')
            .select('mem_id')
            .eq('mem_usuario_id', user.id)
            .in('mem_negocio', codigos)
            .eq('mem_estado', 'ACTIVO')
            .limit(1)
            .maybeSingle(),
          supabase
            .schema('comun_seguridad')
            .from('seg_usuario')
            .select(
              'usu_nombres, usu_apellidos, usu_cedula, usu_whatsapp, usu_autorizacion_whatsapp, usu_superadmin_plataforma, usu_detalle_usuario'
            )
            .eq('usu_id', user.id)
            .maybeSingle(),
        ]);

        if (cancelado) return;
        const tieneMembresia = Boolean(memTinkay || perfilRaw?.usu_superadmin_plataforma);
        setUsuarioRegistradoTinkay(tieneMembresia);

        if (tieneMembresia && perfilRaw) {
          const proy = proyectarPerfilPorNegocio(perfilRaw, 'tinkay', true);
          if (proy) {
            const nombreComp = [proy.usu_nombres, proy.usu_apellidos]
              .filter(Boolean)
              .join(' ')
              .trim();
            const telRaw = proy.usu_whatsapp ? String(proy.usu_whatsapp).trim() : '';
            const normPerfil = extraerPaisYTelefonoLocal(telRaw, PAIS_TELEFONO_DEFECTO);
            if (normPerfil.detectoPrefijo) {
              setPaisWhatsapp(normPerfil.pais);
            }
            const digitosLocales = normPerfil.telefonoLocal;
            setDatosFactura((prev) => ({
              nombreCompleto: prev.nombreCompleto || nombreComp,
              identificacion: prev.identificacion || (proy.usu_cedula ? String(proy.usu_cedula) : ''),
              correo: prev.correo || user.email || '',
              telefono: prev.telefono || digitosLocales,
            }));
          }
        }
      } catch {
        if (!cancelado) setUsuarioRegistradoTinkay(false);
      } finally {
        if (!cancelado) setVerificandoEstadoCuenta(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, [checkoutAbierto]);

  const paisObj = useMemo(
    () =>
      PAISES_TELEFONO.find((p) => p.codigo === paisWhatsapp) ??
      PAISES_TELEFONO.find((p) => p.codigo === PAIS_TELEFONO_DEFECTO) ??
      { codigo: 'EC', nombre: 'Ecuador', prefijo: '+593' },
    [paisWhatsapp]
  );

  const telefonoNormalizado = useMemo(() => {
    const bruto = datosFactura.telefono.trim();
    if (!bruto) return '';
    if (bruto.startsWith('+')) return bruto;
    const soloDigitos = bruto.replace(/\D+/g, '').replace(/^0+/, '');
    if (!soloDigitos) return '';
    return `${paisObj.prefijo}${soloDigitos}`;
  }, [datosFactura.telefono, paisObj]);

  const esRetiroEnTienda =
    modalidadEntrega === 'unificada' && Boolean(entregaUnificada.retiroEnLocal);

  // Regla de negocio de checkout rápido:
  // El ÚNICO dato personal obligatorio para iniciar el pago es el número de WhatsApp
  // para coordinar la entrega. Nunca se exige cédula/RUC ni identificación para pagar.
  const requiereDatosFacturacion = false;
  const mostrarCamposFacturacion = false;
  const requiereWhatsappCoordinacion = true;

  const itemsPrincipales = useMemo(
    () => items.filter((it) => !it.producto.esComplemento && !it.producto.esExtra),
    [items]
  );
  const listaBaseLogistica = itemsPrincipales.length > 0 ? itemsPrincipales : items;
  const algunoNoIncluyeDelivery = listaBaseLogistica.some(
    (it) =>
      it.producto.deliveryIncluido === false &&
      it.producto.modalidadTransporte !== 'SOLO_RETIRO'
  );
  const recargoEspecialTotal = listaBaseLogistica.reduce(
    (acc, it) => acc + (it.producto.recargoLogisticoUsd || 0) * it.cantidad,
    0
  );

  const tieneUbicacionDomicilioConfirmada = Boolean(
    esRetiroEnTienda ||
      modalidadEntrega === 'individual' ||
      (typeof entregaUnificada.costoEnvioCalculado === 'number' &&
        entregaUnificada.dentroCobertura !== false &&
        (typeof entregaUnificada.lat === 'number' ||
          typeof entregaUnificada.lng === 'number' ||
          Boolean(entregaUnificada.enlaceMapa?.trim()) ||
          Boolean(
            entregaUnificada.direccion?.trim() &&
              !entregaUnificada.direccion.startsWith('Retiro en ')
          )))
  );

  const datosObsequio = useMemo(
    () =>
      estadoRegalo?.regalo ?? {
        sku: 'TIN-VAR-4',
        nombre: 'Bombón Ferrero x1 en Esfera Acrílica',
        valorReferencia: 1.5,
        imagenUrl:
          'https://oaybbpdxhlxjbpwnoymy.supabase.co/storage/v1/object/public/catalogo/tinkay/portadas/1793008388305-bouquet_rojo_recostado_esferas_ferrero.jpg',
      },
    [estadoRegalo]
  );

  const carritoTieneCondolencias = useMemo(
    () =>
      items.some((it) =>
        Boolean(
          it.producto.esCondolencias ||
            (it.producto.categoriaNombre || '').toLowerCase().includes('condol') ||
            (it.producto.categoriaPrincipal || '').toLowerCase().includes('condol')
        )
      ),
    [items]
  );

  const incluyeExtraObsequio = Boolean(
    !carritoTieneCondolencias &&
      usuarioRegistradoTinkay &&
      estadoRegalo?.aplicaRegalo &&
      aceptoObsequioBienvenida
  );
  const mostrarBannerBeneficioRegistro =
    !carritoTieneCondolencias &&
    !verificandoEstadoCuenta &&
    !usuarioRegistradoTinkay &&
    !omitirInvitacionRegistro;

  useEffect(() => {
    if (paso === 'exito' && contenedorModalRef.current) {
      contenedorModalRef.current.scrollTop = 0;
    }
    if (paso === 'exito' && resumenExito) {
      const valIni = validarFechaYHorarioEntrega(
        configLogistica,
        resumenExito.fechaEntrega,
        resumenExito.horarioEntrega
      );
      setPostPagoEntrega({
        fechaEntrega: valIni.fechaNormalizada,
        franjaHoraria: valIni.franjaNormalizada,
        destinatarioNombre: resumenExito.destinatarioNombre || '',
        destinatarioTelefono: resumenExito.destinatarioTelefono || '',
        instruccionesEntrega:
          resumenExito.instruccionesEntrega || resumenExito.referenciaEntrega || '',
        envioAnonimo: Boolean(resumenExito.envioAnonimo),
      });
      setAvisoPostPagoOk(null);
      setErrorPostPago(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);

  useEffect(() => {
    if (!checkoutAbierto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && paso !== 'procesando') {
        setCheckoutAbierto(false);
        setPaso('formulario');
        setErrorPago(null);
        setOrdenPluxPreparada(null);
        setComprobanteSubido(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [checkoutAbierto, paso, setCheckoutAbierto]);

  const huellaActual = useMemo(
    () =>
      JSON.stringify({
        nombre: datosFactura.nombreCompleto.trim(),
        id: datosFactura.identificacion.trim(),
        correo: datosFactura.correo.trim().toLowerCase(),
        tel: telefonoNormalizado,
        retiro: esRetiroEnTienda,
        total: Math.round(totalPagar * 100),
        itemsLen: items.length,
        obsequio: incluyeExtraObsequio,
      }),
    [
      datosFactura,
      telefonoNormalizado,
      esRetiroEnTienda,
      totalPagar,
      items.length,
      incluyeExtraObsequio,
    ]
  );

  useEffect(() => {
    if (ordenPluxPreparada && ordenPluxPreparada.huella !== huellaActual) {
      setOrdenPluxPreparada(null);
      huellaAutoPluxRef.current = null;
    }
  }, [huellaActual, ordenPluxPreparada]);

  // Al seleccionar Tarjeta (PLUX) en el paso de Pago, preparar automáticamente la orden
  // para visualizar directamente el botón oficial "Pagar ahora" de PLUX sin pasos intermedios.
  useEffect(() => {
    if (
      !checkoutAbierto ||
      paso !== 'formulario' ||
      verificandoEstadoCuenta ||
      pasoWizard !== 4 ||
      metodoPago !== 'plux' ||
      linkUnicoTarjetaActivo ||
      !tarjetaHabilitada ||
      ordenPluxPreparada ||
      preparandoOrdenPlux ||
      items.length === 0
    ) {
      return;
    }
    if (huellaAutoPluxRef.current === huellaActual) return;
    huellaAutoPluxRef.current = huellaActual;
    void handlePrepararOrdenPlux();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    checkoutAbierto,
    paso,
    verificandoEstadoCuenta,
    pasoWizard,
    metodoPago,
    linkUnicoTarjetaActivo,
    tarjetaHabilitada,
    ordenPluxPreparada,
    preparandoOrdenPlux,
    huellaActual,
    items.length,
  ]);

  const horariosPostPago = useMemo(
    () => resolverHorariosRepartoParaFecha(configLogistica, postPagoEntrega.fechaEntrega),
    [configLogistica, postPagoEntrega.fechaEntrega]
  );

  if (!checkoutAbierto) return null;

  const copiarTexto = async (clave: string, valor: string) => {
    try {
      await navigator.clipboard.writeText(valor);
      setDatoCopiado(clave);
      setTimeout(() => setDatoCopiado(null), 1800);
    } catch {
      // Ignorar si clipboard no está disponible
    }
  };

  const entregaTextoConfirmado =
    modalidadEntrega === 'unificada'
      ? entregaUnificada.retiroEnLocal
        ? `Retiro en ${configLogistica.origenNombre} (${entregaUnificada.fechaEntrega})`
        : `${entregaUnificada.zonaDetectadaNombre || entregaUnificada.ciudad || 'Domicilio'} — ${entregaUnificada.fechaEntrega} (${entregaUnificada.franjaHoraria})`
      : 'Multidestino individual';

  const construirPayloadPedido = (metodo: 'plux' | 'transferencia' | 'tarjeta_link_unico') => {
    const nombreEfectivo = datosFactura.nombreCompleto.trim();
    const idEfectiva = '';
    const correoCandidato = datosFactura.correo.trim();
    const correoEfectivo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoCandidato)
      ? correoCandidato
      : '';
    const telEfectivo = esRetiroEnTienda && !telefonoNormalizado ? '' : telefonoNormalizado;

    return {
      negocio: 'tinkay',
      metodoPago: metodo,
      comprador: {
        nombreCompleto: nombreEfectivo,
        identificacion: idEfectiva,
        correo: correoEfectivo,
        telefono: telEfectivo,
      },
      comprobanteTransferencia:
        metodo === 'transferencia' || metodo === 'tarjeta_link_unico' ? comprobanteSubido : null,
      modalidadEntrega,
      entregaUnificada:
        modalidadEntrega === 'unificada'
          ? {
              retiroEnLocal: entregaUnificada.retiroEnLocal,
              destinatarioNombre:
                entregaUnificada.destinatarioNombre || nombreEfectivo || 'Cliente en Tienda',
              destinatarioTelefono: entregaUnificada.destinatarioTelefono || telEfectivo,
              direccion: entregaUnificada.retiroEnLocal
                ? `Retiro en ${configLogistica.origenNombre}`
                : entregaUnificada.direccion || 'Quito, Ecuador',
              referencia: entregaUnificada.referencia,
              colores: entregaUnificada.colores || undefined,
              ciudad: entregaUnificada.ciudad,
              fechaEntrega: entregaUnificada.fechaEntrega,
              franjaHoraria: entregaUnificada.franjaHoraria,
              horaExacta: entregaUnificada.horaExacta,
              enlaceMapa: entregaUnificada.enlaceMapa,
              lat: entregaUnificada.lat,
              lng: entregaUnificada.lng,
              zonaDetectadaNombre: entregaUnificada.zonaDetectadaNombre,
              reglaLogisticaAplicada: entregaUnificada.reglaLogisticaAplicada,
              distanciaVialKm: entregaUnificada.distanciaVialKm,
              costoEnvioCalculado: totalFlete,
              etiquetaCotizacion: entregaUnificada.etiquetaCotizacion,
              formulaCalculoInterno: entregaUnificada.formulaCalculoInterno,
              detalleDireccionGeo: entregaUnificada.detalleDireccionGeo ?? null,
            }
          : undefined,
      items: items.map((it) => ({
        productoId: it.producto.id,
        productoNombre: it.producto.nombre,
        varianteSku: it.variante.sku,
        varianteNombre: it.variante.nombre,
        cantidad: it.cantidad,
        pvpUnitario: it.variante.pvp,
        tarifaIva: it.variante.tarifaIva,
        imagen:
          it.personalizacionFloral?.fotoReferenciaUrl ||
          it.producto.fotos?.[0] ||
          it.variante.foto ||
          undefined,
        deliveryIncluidoProducto: it.producto.deliveryIncluido !== false,
        recargoLogisticoUsd: it.producto.recargoLogisticoUsd || 0,
        dedicatoria: it.dedicatoria
          ? {
              para: it.dedicatoria.para,
              de: it.dedicatoria.de,
              mensaje: it.dedicatoria.mensaje,
              tipoTarjeta: it.dedicatoria.tipoTarjeta,
              musicaUrl: it.dedicatoria.musicaUrl,
              musicaTitulo: it.dedicatoria.musicaTitulo,
              lyricsTexto: it.dedicatoria.lyricsTexto,
            }
          : undefined,
        personalizacionFloral: it.personalizacionFloral ?? undefined,
        entregaIndividual: it.entregaIndividual
          ? {
              retiroEnLocal: it.entregaIndividual.retiroEnLocal,
              destinatarioNombre: it.entregaIndividual.destinatarioNombre,
              destinatarioTelefono: it.entregaIndividual.destinatarioTelefono,
              direccion: it.entregaIndividual.direccion,
              referencia: it.entregaIndividual.referencia,
              ciudad: it.entregaIndividual.ciudad,
              fechaEntrega: it.entregaIndividual.fechaEntrega,
              franjaHoraria: it.entregaIndividual.franjaHoraria,
              horaExacta: it.entregaIndividual.horaExacta,
              enlaceMapa: it.entregaIndividual.enlaceMapa,
              lat: it.entregaIndividual.lat,
              lng: it.entregaIndividual.lng,
              zonaDetectadaNombre: it.entregaIndividual.zonaDetectadaNombre,
              reglaLogisticaAplicada: it.entregaIndividual.reglaLogisticaAplicada,
              distanciaVialKm: it.entregaIndividual.distanciaVialKm,
              costoEnvioCalculado: it.entregaIndividual.costoEnvioCalculado,
              etiquetaCotizacion: it.entregaIndividual.etiquetaCotizacion,
              formulaCalculoInterno: it.entregaIndividual.formulaCalculoInterno,
              detalleDireccionGeo: it.entregaIndividual.detalleDireccionGeo ?? null,
            }
          : undefined,
      })),
      subtotalBaseImponible,
      totalIva,
      totalFlete,
      totalRecargoHorarioExacto,
      totalPagar,
      regaloPrimeraCompra: incluyeExtraObsequio ? datosObsequio : null,
      conversacionWebId:
        typeof window !== 'undefined'
          ? window.localStorage.getItem('eco_chat_conv_tinkay') || undefined
          : undefined,
      atribucionPublicitaria:
        typeof window !== 'undefined'
          ? {
              ...leerAtribucionNavegador('tinkay'),
              eventSourceUrl: window.location.href,
            }
          : null,
    };
  };

  const validarPasoActual = (pasoObjetivo: 1 | 2 | 3): string | null => {
    if (items.length === 0) {
      return 'Debes tener al menos un producto en tu carrito para continuar.';
    }
    if (pasoObjetivo === 1) {
      if (!esRetiroEnTienda && modalidadEntrega === 'unificada') {
        if (entregaUnificada.dentroCobertura === false) {
          return 'La ubicación seleccionada está fuera de nuestra cobertura de entrega.';
        }
        if (!tieneUbicacionDomicilioConfirmada) {
          return 'Selecciona tu ubicación de entrega en el mapa o pega un enlace de Google Maps para calcular el valor exacto del envío (o elige Retiro Tienda).';
        }
      }
      if (modalidadEntrega === 'unificada') {
        const valFecha = validarFechaYHorarioEntrega(
          configLogistica,
          entregaUnificada.fechaEntrega,
          entregaUnificada.franjaHoraria
        );
        if (!valFecha.valida) {
          return valFecha.motivo || 'Selecciona una fecha y horario de entrega disponibles.';
        }
      }
      return null;
    }

    if (pasoObjetivo === 2) return null;

    const digitosTel = telefonoNormalizado.replace(/\D+/g, '');
    if (digitosTel.length < 9) {
      return 'Ingresa tu número de WhatsApp: es obligatorio para coordinar la entrega de tu pedido.';
    }

    return null;
  };

  const validarCheckout = (metodo: 'plux' | 'transferencia'): string | null => {
    const errPaso1 = validarPasoActual(1);
    if (errPaso1) return errPaso1;
    const errPaso2 = validarPasoActual(2);
    if (errPaso2) return errPaso2;
    const errPaso3 = validarPasoActual(3);
    if (errPaso3) return errPaso3;

    if (metodo === 'transferencia' && !comprobanteSubido?.url) {
      return 'Debes subir el comprobante de transferencia (imagen o PDF) para confirmar tu pedido.';
    }

    return null;
  };

  const irAlPaso = (destino: 1 | 2 | 3 | 4) => {
    setErrorPago(null);
    if (destino <= pasoWizard) {
      setPasoWizard(destino);
      return;
    }
    for (let p = 1; p < destino; p += 1) {
      const err = validarPasoActual(p as 1 | 2 | 3);
      if (err) {
        setErrorPago(err);
        setPasoWizard(p as 1 | 2 | 3);
        return;
      }
    }
    setPasoWizard(destino);
  };

  const handleSubirArchivoComprobante = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivoOriginal = e.target.files?.[0];
    if (!archivoOriginal) return;
    setErrorPago(null);

    const mime = (archivoOriginal.type || '').toLowerCase();
    const nombreLower = archivoOriginal.name.toLowerCase();
    const esPdf = mime === 'application/pdf' || nombreLower.endsWith('.pdf');
    const esImagen = mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|heic)$/i.test(nombreLower);

    if (!esPdf && !esImagen) {
      setErrorPago('Formato no permitido. Sube una imagen (JPG, PNG, WEBP) o un archivo PDF.');
      return;
    }

    setSubiendoComprobante(true);
    try {
      const archivoOptimizado = esImagen
        ? await comprimirImagenComprobanteSiNecesario(archivoOriginal)
        : archivoOriginal;

      const fd = new FormData();
      fd.set('negocio', 'tinkay');
      fd.set('archivo', archivoOptimizado);

      const res = await subirComprobanteTransferenciaAction(fd);
      if (!res.ok) {
        setErrorPago(res.error);
        return;
      }
      setComprobanteSubido(res.comprobante);
    } catch {
      setErrorPago('No se pudo cargar el comprobante. Intenta nuevamente.');
    } finally {
      setSubiendoComprobante(false);
    }
  };

  const notificarErrorPagoPlux = (detalle: DetalleErrorPlux) => {
    setErrorPluxDetalle(detalle);

    const codigoOrd = ordenPluxPreparada?.codigoOrden || codigoOrdenGenerado || '';
    const claveDedup = `${codigoOrd || huellaActual}:${detalle.codigo}`;
    if (alertaPluxEnviadaRef.current === claveDedup) return;
    alertaPluxEnviadaRef.current = claveDedup;

    const itemsResumen = items
      .map((it) => `${it.cantidad}x ${it.producto.nombre}`)
      .join(', ')
      .slice(0, 220);

    const textoMia =
      `Hola 👋 Noté que tuviste un inconveniente al intentar pagar con tarjeta` +
      `${codigoOrd ? ` tu pedido ${codigoOrd}` : ''} ($${totalPagar.toFixed(2)} USD). ` +
      `Puedes completarlo al instante por Transferencia / DeUna o escribirnos directo por WhatsApp y te ayudo enseguida.`;

    if (typeof window !== 'undefined') {
      const ctxWeb = obtenerContextoVisitanteOmnicanal();

      // 1. Notificar a Mía (Web) en el widget flotante
      window.dispatchEvent(
        new CustomEvent('tinkay:mia-alerta-pago', {
          detail: {
            textoMia,
            abrirChat: false,
            nombre: datosFactura.nombreCompleto.trim() || undefined,
            telefono: telefonoNormalizado || undefined,
            correo: datosFactura.correo.trim() || undefined,
          },
        })
      );

      // 2. Registrar alerta en Mía (Web) -> Ventas y Chats en Vivo + campana/push del equipo
      void fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: ctxWeb.claveHiloWeb,
          visitante: {
            nombre: datosFactura.nombreCompleto.trim() || undefined,
            telefono: telefonoNormalizado || undefined,
            correo: datosFactura.correo.trim() || undefined,
          },
          alerta_error_pago: {
            codigoOrden: codigoOrd,
            totalUsd: totalPagar,
            itemsResumen,
            detalleTecnico: `${detalle.codigo}: ${detalle.detalleTecnico}`,
            whatsapp: telefonoNormalizado || datosFactura.telefono || '',
            nombre: datosFactura.nombreCompleto.trim() || '',
            correo: datosFactura.correo.trim() || '',
          },
        }),
        keepalive: true,
      }).catch(() => {});
    }
  };

  const handlePrepararOrdenPlux = async () => {
    setErrorPago(null);
    setErrorPluxDetalle(null);
    if (!tarjetaHabilitada) {
      setErrorPago('El procesamiento con tarjeta de crédito/débito está temporalmente deshabilitado.');
      return;
    }
    const errorValidacion = validarCheckout('plux');
    if (errorValidacion) {
      setErrorPago(errorValidacion);
      return;
    }

    setPreparandoOrdenPlux(true);
    try {
      const resultado = await registrarPedidoTiendaAction(construirPayloadPedido('plux'));
      if (!resultado.ok || !resultado.tokenAprobacion) {
        const msgErr = !resultado.ok
          ? resultado.error
          : 'No se pudo generar el token seguro de orden para PLUX.';
        setErrorPago(msgErr);
        notificarErrorPagoPlux({
          codigo: 'PLUX_ORDEN_ERROR',
          mensajeUsuario: msgErr,
          detalleTecnico: msgErr,
        });
        return;
      }

      setOrdenPluxPreparada({
        id: resultado.id,
        codigoOrden: resultado.codigoOrden,
        tokenAprobacion: resultado.tokenAprobacion,
        tokenEdicionTarjeta: resultado.tokenEdicionTarjeta,
        respaldoFirmado: resultado.respaldoFirmado,
        huella: huellaActual,
      });
    } catch (err: unknown) {
      const msgErr =
        err instanceof Error && err.message
          ? err.message
          : 'Error inesperado al preparar el pago con PLUX.';
      setErrorPago(msgErr);
      notificarErrorPagoPlux({
        codigo: 'PLUX_ORDEN_EXCEPCION',
        mensajeUsuario: 'No pudimos conectar con la pasarela de tarjeta en este momento.',
        detalleTecnico: msgErr,
      });
    } finally {
      setPreparandoOrdenPlux(false);
    }
  };

  const handleConfirmarTransferencia = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorPago(null);

    const esPagoLinkUnicoConComprobante = metodoPago === 'plux' && linkUnicoTarjetaActivo;

    if (metodoPago === 'plux' && !linkUnicoTarjetaActivo) {
      if (ordenPluxPreparada || preparandoOrdenPlux) {
        return;
      }
      await handlePrepararOrdenPlux();
      return;
    }

    const errorValidacion = validarCheckout('transferencia');
    if (errorValidacion) {
      setErrorPago(errorValidacion);
      return;
    }

    setPaso('procesando');
    const resultado = await registrarPedidoTiendaAction(
      construirPayloadPedido(esPagoLinkUnicoConComprobante ? 'tarjeta_link_unico' : 'transferencia')
    );

    if (!resultado.ok) {
      setErrorPago(resultado.error);
      setPaso('formulario');
      return;
    }

    const snapshotItemsComprados = items.map((it) => ({
      nombre: it.producto.nombre,
      variante: it.variante.nombre,
      cantidad: it.cantidad,
      subtotal: Number((it.variante.pvp * it.cantidad).toFixed(2)),
      personalizacionResumen: it.personalizacionFloral?.resumenTexto || undefined,
      dedicatoriaResumen: it.dedicatoria?.mensaje
        ? `${
            it.dedicatoria.para &&
            it.dedicatoria.tipoTarjeta !== 'IMPRESA' &&
            it.dedicatoria.tipoTarjeta !== 'CONDOLENCIAS'
              ? `Para: ${it.dedicatoria.para} · `
              : ''
          }"${it.dedicatoria.mensaje.slice(0, 70)}${
            it.dedicatoria.mensaje.length > 70 ? '…' : ''
          }"`
        : undefined,
    }));

    const subtotalProductosSnap =
      Math.round(snapshotItemsComprados.reduce((acc, it) => acc + it.subtotal, 0) * 100) / 100;
    const modalidadEtiquetaSnap = esRetiroEnTienda
      ? `Retiro en ${configLogistica.origenNombre}`
      : modalidadEntrega === 'unificada'
      ? entregaUnificada.zonaDetectadaNombre || entregaUnificada.ciudad || 'Envío a domicilio'
      : 'Entrega multidestino';
    const horarioEntregaSnap =
      modalidadEntrega === 'unificada'
        ? entregaUnificada.franjaHoraria === 'hora_exacta' && entregaUnificada.horaExacta
          ? `Hora exacta ${entregaUnificada.horaExacta}`
          : entregaUnificada.franjaHoraria
        : undefined;

    setResumenExito({
      totalPagado: totalPagar,
      subtotalProductos: subtotalProductosSnap,
      costoEnvio: totalFlete,
      recargoHorarioExacto: totalRecargoHorarioExacto,
      ivaIncluido: totalIva,
      entregaTexto: entregaTextoConfirmado,
      modalidadEntregaEtiqueta: modalidadEtiquetaSnap,
      fechaEntrega: modalidadEntrega === 'unificada' ? entregaUnificada.fechaEntrega : undefined,
      horarioEntrega: horarioEntregaSnap,
      destinatarioNombre:
        modalidadEntrega === 'unificada'
          ? entregaUnificada.destinatarioNombre?.trim() || undefined
          : undefined,
      destinatarioTelefono:
        modalidadEntrega === 'unificada'
          ? entregaUnificada.destinatarioTelefono?.trim() || undefined
          : undefined,
      direccionEntrega:
        modalidadEntrega === 'unificada'
          ? esRetiroEnTienda
            ? `Retiro en ${configLogistica.origenNombre}`
            : entregaUnificada.direccion?.trim() || undefined
          : 'Múltiples direcciones',
      referenciaEntrega:
        modalidadEntrega === 'unificada' && !esRetiroEnTienda
          ? entregaUnificada.referencia?.trim() || undefined
          : undefined,
      esTransferencia: true,
      estadoEtiqueta: 'En verificación',
      metodoPagoEtiqueta: esPagoLinkUnicoConComprobante
        ? 'Tarjeta (Link PagoPlux · por validar)'
        : 'Transferencia / QR DeUna',
      nombreCliente: datosFactura.nombreCompleto?.trim() || 'Cliente',
      whatsappCliente: telefonoNormalizado || datosFactura.telefono || '',
      correoCliente: datosFactura.correo?.trim() || undefined,
      comprobanteAdjuntoNombre: comprobanteSubido?.nombreArchivo || undefined,
      itemsComprados: snapshotItemsComprados,
      incluyoObsequio: incluyeExtraObsequio,
      nombreObsequio: incluyeExtraObsequio ? datosObsequio.nombre : undefined,
      tokenAprobacion: resultado.tokenAprobacion,
      tokenEdicionTarjeta: resultado.tokenEdicionTarjeta,
      creadoEn: new Date().toISOString(),
    });
    setErrorPdfPedido(null);
    setCodigoOrdenGenerado(resultado.codigoOrden);
    setPaso('exito');
    vaciarCarrito();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('tinkay_obsequio_bienvenida_aceptado');
      window.dispatchEvent(new CustomEvent('eco:refrescar-notificaciones'));
    }
  };

  const handleCerrar = () => {
    setCheckoutAbierto(false);
    setPaso('formulario');
    setPasoWizard(1);
    setErrorPago(null);
    setErrorPluxDetalle(null);
    alertaPluxEnviadaRef.current = null;
    setOrdenPluxPreparada(null);
    huellaAutoPluxRef.current = null;
    setComprobanteSubido(null);
  };

  const urlWhatsappComprobantePrevio = construirUrlWhatsappTienda(
    configCheckoutLocal.whatsappTienda,
    `Hola Tinkay, deseo enviar el comprobante de pago de mi pedido floral por $${totalPagar.toFixed(
      2
    )} USD (${esRetiroEnTienda ? 'Retiro en tienda' : 'Envío a domicilio'}).`
  );

  const urlWhatsappExito = construirUrlWhatsappTienda(
    configCheckoutLocal.whatsappTienda,
    resumenExito?.esTransferencia
      ? `Hola Tinkay, realicé el pedido ${codigoOrdenGenerado} por $${(
          resumenExito?.totalPagado ?? totalPagar
        ).toFixed(2)} USD mediante Transferencia (Estado: Nuevo - Por Confirmar). Deseo confirmar el recibo y coordinar mi entrega.`
      : `Hola Tinkay, acabo de confirmar mi pedido ${codigoOrdenGenerado} por $${(
          resumenExito?.totalPagado ?? totalPagar
        ).toFixed(2)} USD con tarjeta (Estado: Nuevo - Confirmado). Quedo atento(a) a la coordinación de mi entrega.`
  );

  const transf = configCheckoutLocal.transferencia;

  const handleDescargarPdfPedido = async () => {
    if (!resumenExito || descargandoPdfPedido) return;
    setDescargandoPdfPedido(true);
    setErrorPdfPedido(null);
    try {
      const origin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : 'https://tinkay-web.vercel.app';
      const urlEstadoPedido = resumenExito.tokenAprobacion
        ? `${origin}/pedido/${encodeURIComponent(resumenExito.tokenAprobacion)}`
        : null;
      const urlEditarTarjeta = resumenExito.tokenEdicionTarjeta
        ? `${origin}/tarjeta-editar/${encodeURIComponent(resumenExito.tokenEdicionTarjeta)}`
        : null;

      const { generarPdfPedidoTiendaBytes } = await import('@eco/comercio/pdf-pedido-tienda');
      const bytes = await generarPdfPedidoTiendaBytes({
        negocio: 'tinkay',
        codigoOrden: codigoOrdenGenerado || 'TNK-ORD',
        estadoEtiqueta:
          resumenExito.estadoEtiqueta ||
          (resumenExito.esTransferencia ? 'En verificación' : 'Confirmado'),
        esTransferencia: resumenExito.esTransferencia,
        creadoEn: resumenExito.creadoEn,
        metodoPagoEtiqueta:
          resumenExito.metodoPagoEtiqueta ||
          (resumenExito.esTransferencia
            ? 'Transferencia / QR DeUna'
            : 'Tarjeta de Crédito / Débito (PLUX)'),
        autorizacionPlux: resumenExito.autorizacionPlux || null,
        comprobanteAdjuntoNombre: resumenExito.comprobanteAdjuntoNombre || null,
        nombreCliente: resumenExito.nombreCliente || null,
        whatsappCliente: resumenExito.whatsappCliente || null,
        correoCliente: resumenExito.correoCliente || null,
        modalidadEntregaEtiqueta: resumenExito.modalidadEntregaEtiqueta || 'Entrega programada',
        entregaTexto: resumenExito.entregaTexto,
        destinatarioNombre: resumenExito.destinatarioNombre || null,
        destinatarioTelefono: resumenExito.destinatarioTelefono || null,
        direccionEntrega: resumenExito.direccionEntrega || null,
        referenciaEntrega: resumenExito.referenciaEntrega || null,
        instruccionesEntrega:
          resumenExito.instruccionesEntrega || resumenExito.referenciaEntrega || null,
        envioAnonimo: Boolean(resumenExito.envioAnonimo),
        fechaEntrega: resumenExito.fechaEntrega || null,
        horarioEntrega: resumenExito.horarioEntrega || null,
        items: (resumenExito.itemsComprados || []).map((it) => ({
          nombre: it.nombre,
          variante: it.variante,
          cantidad: it.cantidad,
          subtotal: it.subtotal,
          personalizacionResumen: it.personalizacionResumen,
          dedicatoriaResumen: it.dedicatoriaResumen,
        })),
        incluyoObsequio: resumenExito.incluyoObsequio,
        nombreObsequio: resumenExito.nombreObsequio || null,
        subtotalProductos: resumenExito.subtotalProductos,
        costoEnvio: resumenExito.costoEnvio,
        recargoHorarioExacto: resumenExito.recargoHorarioExacto,
        ivaIncluido: resumenExito.ivaIncluido,
        totalPagado: resumenExito.totalPagado,
        urlEstadoPedido,
        urlEditarTarjeta,
        whatsappTienda: configCheckoutLocal.whatsappTienda,
      });

      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `Pedido_${(codigoOrdenGenerado || 'Tinkay').replace(/[^A-Za-z0-9_-]/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
    } catch {
      if (resumenExito.tokenAprobacion && typeof window !== 'undefined') {
        window.open(
          `/api/pedido/${encodeURIComponent(resumenExito.tokenAprobacion)}/pdf`,
          '_blank',
          'noopener,noreferrer'
        );
      } else {
        setErrorPdfPedido('No se pudo generar el PDF en este momento. Intenta nuevamente.');
      }
    } finally {
      setDescargandoPdfPedido(false);
    }
  };

  const handleGuardarDatosPostPago = async () => {
    if (!resumenExito || guardandoPostPago) return;
    setErrorPostPago(null);
    setAvisoPostPagoOk(null);

    const val = validarFechaYHorarioEntrega(
      configLogistica,
      postPagoEntrega.fechaEntrega,
      postPagoEntrega.franjaHoraria
    );
    if (!val.valida) {
      setErrorPostPago(val.motivo || 'Selecciona una fecha y rango de horario disponibles.');
      if (val.fechaSugerida && val.franjaSugerida) {
        setPostPagoEntrega((prev) => ({
          ...prev,
          fechaEntrega: val.fechaSugerida!,
          franjaHoraria: val.franjaSugerida!,
        }));
      }
      return;
    }

    if (!resumenExito.tokenEdicionTarjeta) {
      setResumenExito((prev) =>
        prev
          ? {
              ...prev,
              fechaEntrega: val.fechaNormalizada,
              horarioEntrega: val.franjaNormalizada,
              destinatarioNombre: postPagoEntrega.destinatarioNombre.trim() || prev.destinatarioNombre,
              destinatarioTelefono:
                postPagoEntrega.destinatarioTelefono.trim() || prev.destinatarioTelefono,
              instruccionesEntrega: postPagoEntrega.instruccionesEntrega.trim() || undefined,
              referenciaEntrega:
                postPagoEntrega.instruccionesEntrega.trim() || prev.referenciaEntrega,
              envioAnonimo: postPagoEntrega.envioAnonimo,
            }
          : prev
      );
      setAvisoPostPagoOk('Datos de entrega actualizados en tu comprobante.');
      return;
    }

    setGuardandoPostPago(true);
    try {
      const res = await actualizarDatosEntregaPostPagoAction({
        tokenEdicion: resumenExito.tokenEdicionTarjeta,
        negocio: 'tinkay',
        fechaEntrega: val.fechaNormalizada,
        franjaHoraria: val.franjaNormalizada,
        destinatarioNombre: postPagoEntrega.destinatarioNombre.trim(),
        destinatarioTelefono: postPagoEntrega.destinatarioTelefono.trim(),
        instruccionesEntrega: postPagoEntrega.instruccionesEntrega.trim(),
        envioAnonimo: postPagoEntrega.envioAnonimo,
      });
      if (!res.ok) {
        setErrorPostPago(res.error || 'No se pudieron guardar los datos de entrega.');
        return;
      }
      setResumenExito((prev) =>
        prev
          ? {
              ...prev,
              fechaEntrega: res.fechaNormalizada || val.fechaNormalizada,
              horarioEntrega: res.franjaNormalizada || val.franjaNormalizada,
              destinatarioNombre:
                postPagoEntrega.destinatarioNombre.trim() || prev.destinatarioNombre,
              destinatarioTelefono:
                postPagoEntrega.destinatarioTelefono.trim() || prev.destinatarioTelefono,
              instruccionesEntrega: postPagoEntrega.instruccionesEntrega.trim() || undefined,
              referenciaEntrega:
                postPagoEntrega.instruccionesEntrega.trim() || prev.referenciaEntrega,
              envioAnonimo: postPagoEntrega.envioAnonimo,
            }
          : prev
      );
      setAvisoPostPagoOk('Datos de entrega y destinatario guardados.');
    } catch {
      setErrorPostPago('No se pudieron guardar los datos de entrega en este momento.');
    } finally {
      setGuardandoPostPago(false);
    }
  };

  const formatearFechaCortaExito = (fecha?: string): string => {
    if (!fecha) return '';
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha.trim());
    if (!m) return fecha;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (Number.isNaN(d.getTime())) return fecha;
    return d.toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const resumenArticuloMinimo = (() => {
    const lista = resumenExito?.itemsComprados || [];
    const primero = lista[0];
    if (!primero) return 'Pedido floral';
    const nombreLimpio = formatearNombreProductoConVariante(primero.nombre, primero.variante);
    const extras = lista.length - 1;
    return `${primero.cantidad}x ${nombreLimpio}${extras > 0 ? ` + ${extras} más` : ''}`;
  })();

  const sublineaTotalExito = (() => {
    if (!resumenExito) return '';
    const partes: string[] = [];
    if (resumenExito.subtotalProductos > 0 && (resumenExito.costoEnvio > 0 || resumenExito.recargoHorarioExacto > 0)) {
      partes.push(`Productos $${resumenExito.subtotalProductos.toFixed(2)}`);
    }
    if (resumenExito.costoEnvio > 0) {
      partes.push(`Envío $${resumenExito.costoEnvio.toFixed(2)}`);
    }
    if (resumenExito.recargoHorarioExacto > 0) {
      partes.push(`Horario exacto $${resumenExito.recargoHorarioExacto.toFixed(2)}`);
    }
    return partes.join(' + ');
  })();

  return (
    <div className="modal-backdrop-ecommerce" onClick={handleCerrar}>
      <div
        ref={contenedorModalRef}
        className="modal-contenido-checkout"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Caja de pago rápido"
      >
        <button
          type="button"
          className="btn-cerrar-modal"
          onClick={handleCerrar}
          title="Cerrar ventana de pago"
          aria-label="Cerrar checkout"
        >
          <X size={20} />
        </button>

        {paso === 'procesando' && (
          <div className="pantalla-procesando-pago">
            <div className="spinner-botanico" />
            <h3>Registrando tu pedido seguro...</h3>
            <p>Conectando con la plataforma de Tinkay Floristería.</p>
          </div>
        )}

        {paso === 'exito' && (
          <div className="pantalla-exito-pago">
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '999px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: resumenExito?.esTransferencia ? '#FEF3C7' : '#DCFCE7',
                color: resumenExito?.esTransferencia ? '#B45309' : '#166534',
              }}
            >
              <CheckCircle2 size={32} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: '1.28rem',
                  fontWeight: 800,
                  color: '#1F1C19',
                  letterSpacing: '-0.02em',
                }}
              >
                {resumenExito?.esTransferencia ? '¡Pedido recibido!' : '¡Pago confirmado!'}
              </h2>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    color: '#2D4734',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {codigoOrdenGenerado}
                </span>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    background: resumenExito?.esTransferencia ? '#FEF3C7' : '#DCFCE7',
                    color: resumenExito?.esTransferencia ? '#92400E' : '#166534',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                  }}
                >
                  {resumenExito?.estadoEtiqueta ||
                    (resumenExito?.esTransferencia ? 'En verificación' : 'Confirmado')}
                </span>
              </div>
            </div>

            {/* Resumen mínimo y claro del pedido */}
            <div
              style={{
                width: '100%',
                background: '#FAF8F5',
                border: '1px solid #E6E2DA',
                borderRadius: '14px',
                padding: '14px 16px',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              {/* Total pagado + mini desglose si aplica */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  gap: '10px',
                  paddingBottom: '9px',
                  borderBottom: '1px solid #EAE5DC',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#57524C' }}>
                    {resumenExito?.esTransferencia ? 'Total del pedido' : 'Total pagado'}
                  </span>
                  {sublineaTotalExito && (
                    <span style={{ fontSize: '0.72rem', color: '#847D74' }}>
                      {sublineaTotalExito}
                    </span>
                  )}
                </div>
                <strong
                  style={{
                    fontSize: '1.14rem',
                    fontWeight: 800,
                    color: '#1F1C19',
                    fontVariantNumeric: 'tabular-nums',
                    whiteSpace: 'nowrap',
                  }}
                >
                  ${(resumenExito?.totalPagado ?? totalPagar).toFixed(2)} USD
                </strong>
              </div>

              {/* Artículo principal */}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '0.84rem' }}>
                <span style={{ color: '#847D74', flexShrink: 0 }}>Pedido</span>
                <span style={{ color: '#1F1C19', fontWeight: 700, textAlign: 'right' }}>
                  {resumenArticuloMinimo}
                  {resumenExito?.incluyoObsequio ? ' + obsequio' : ''}
                </span>
              </div>

              {/* Entrega */}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '0.84rem' }}>
                <span style={{ color: '#847D74', flexShrink: 0 }}>Entrega</span>
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  <span style={{ color: '#1F1C19', fontWeight: 600 }}>
                    {[
                      formatearFechaCortaExito(resumenExito?.fechaEntrega),
                      resumenExito?.horarioEntrega,
                    ]
                      .filter(Boolean)
                      .join(' · ') || resumenExito?.entregaTexto || 'Registrada'}
                  </span>
                  {resumenExito?.modalidadEntregaEtiqueta && (
                    <span style={{ fontSize: '0.74rem', color: '#57524C' }}>
                      {resumenExito.modalidadEntregaEtiqueta}
                    </span>
                  )}
                </div>
              </div>

              {/* Pago + autorización */}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '0.84rem' }}>
                <span style={{ color: '#847D74', flexShrink: 0 }}>Pago</span>
                <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  <span style={{ color: '#1F1C19', fontWeight: 600 }}>
                    {resumenExito?.esTransferencia ? 'Transferencia / DeUna' : 'Tarjeta (PLUX)'}
                  </span>
                  {resumenExito?.autorizacionPlux && (
                    <span
                      style={{
                        fontSize: '0.73rem',
                        color: '#57524C',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      Aut. {resumenExito.autorizacionPlux}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Cierre post-pago: 2 partes (1. Fecha/Horario + Política, 2. Quien recibe + Anonimato) */}
            <div
              style={{
                width: '100%',
                background: '#FFFFFF',
                border: '1px solid #E2DDD3',
                borderRadius: '14px',
                padding: '14px',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <strong style={{ fontSize: '0.88rem', color: '#1F1C19' }}>
                  Confirma tu entrega y quien recibe
                </strong>
                <span style={{ fontSize: '0.73rem', color: '#6B655E', lineHeight: 1.4 }}>
                  Tu orden ya quedó registrada hoy. Completa o ajusta estos 2 puntos antes de preparar tu arreglo:
                </span>
              </div>

              {/* Parte 1: Fecha / Horario de entrega + Política */}
              <div
                style={{
                  background: '#FAF8F5',
                  border: '1px solid #EAE5DC',
                  borderRadius: '11px',
                  padding: '11px 12px',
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
                    gap: '6px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontSize: '0.77rem',
                      fontWeight: 800,
                      color: '#2D4734',
                    }}
                  >
                    <Calendar size={14} />
                    <span>1. Fecha y horario de entrega</span>
                  </span>
                  <Link
                    href="/politicas-entrega"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: '#2D4734',
                      textDecoration: 'underline',
                    }}
                  >
                    Política de horarios ↗
                  </Link>
                </div>

                <div className="grid-form-responsive-2col" style={{ gap: '8px' }}>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: '#57524C',
                        marginBottom: '3px',
                      }}
                    >
                      Fecha de entrega
                    </label>
                    <input
                      type="date"
                      min={hoyEcuadorYmd}
                      value={postPagoEntrega.fechaEntrega}
                      onChange={(e) => {
                        const nuevaFecha = e.target.value;
                        const hNueva = resolverHorariosRepartoParaFecha(configLogistica, nuevaFecha);
                        setAvisoPostPagoOk(null);
                        setErrorPostPago(null);
                        setPostPagoEntrega((prev) => ({
                          ...prev,
                          fechaEntrega: nuevaFecha,
                          franjaHoraria: hNueva.franjas.some((f) => f.etiqueta === prev.franjaHoraria)
                            ? prev.franjaHoraria
                            : hNueva.franjas[0]?.etiqueta || prev.franjaHoraria,
                        }));
                      }}
                      className="input-checkout"
                    />
                  </div>
                  <div>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: '#57524C',
                        marginBottom: '3px',
                      }}
                    >
                      Rango horario
                    </label>
                    <SelectConBuscador
                      value={postPagoEntrega.franjaHoraria}
                      disabled={horariosPostPago.cerradoTotal || horariosPostPago.franjas.length === 0}
                      onChange={(e) => {
                        setAvisoPostPagoOk(null);
                        setErrorPostPago(null);
                        setPostPagoEntrega((prev) => ({
                          ...prev,
                          franjaHoraria: e.target.value,
                        }));
                      }}
                      className="input-checkout"
                    >
                      {horariosPostPago.franjas.map((franja) => (
                        <option key={franja.id} value={franja.etiqueta}>
                          {franja.etiqueta}
                        </option>
                      ))}
                    </SelectConBuscador>
                  </div>
                </div>

                {(horariosPostPago.cerradoTotal || horariosPostPago.franjas.length === 0) && (
                  <div
                    style={{
                      fontSize: '0.73rem',
                      color: '#92400E',
                      background: '#FEF3C7',
                      border: '1px solid #FDE68A',
                      borderRadius: '8px',
                      padding: '6px 9px',
                      lineHeight: 1.4,
                    }}
                  >
                    {horariosPostPago.cerradoTotal
                      ? horariosPostPago.notaCliente ||
                        'Sin despachos en esta fecha. Selecciona otro día.'
                      : `El corte para entregas hoy es ${horariosPostPago.horaCorteMismoDia}. Selecciona a partir de mañana.`}
                  </div>
                )}

                {horariosPostPago.esFechaEspecial && horariosPostPago.notaCliente && !horariosPostPago.cerradoTotal && (
                  <div
                    style={{
                      fontSize: '0.72rem',
                      color: '#78350F',
                      background: '#FFFBEB',
                      border: '1px solid #FDE68A',
                      borderRadius: '8px',
                      padding: '6px 9px',
                    }}
                  >
                    <strong>{horariosPostPago.nombreFechaEspecial}:</strong>{' '}
                    {horariosPostPago.notaCliente}
                  </div>
                )}
              </div>

              {/* Parte 2: Datos de quien recibe + Privacidad / Anonimato */}
              <div
                style={{
                  background: '#FDF4F7',
                  border: '1px solid #ECCCD8',
                  borderRadius: '11px',
                  padding: '11px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '0.77rem',
                    fontWeight: 800,
                    color: '#9D3B63',
                  }}
                >
                  <User size={14} />
                  <span>2. Datos de quien recibe y privacidad</span>
                </span>

                <div className="grid-form-responsive-2col" style={{ gap: '8px' }}>
                  <input
                    type="text"
                    placeholder="Nombre de quien recibe"
                    value={postPagoEntrega.destinatarioNombre}
                    onChange={(e) => {
                      setAvisoPostPagoOk(null);
                      setPostPagoEntrega((prev) => ({
                        ...prev,
                        destinatarioNombre: e.target.value,
                      }));
                    }}
                    className="input-checkout"
                  />
                  <input
                    type="tel"
                    placeholder="Teléfono / WhatsApp de quien recibe"
                    value={postPagoEntrega.destinatarioTelefono}
                    onChange={(e) => {
                      setAvisoPostPagoOk(null);
                      setPostPagoEntrega((prev) => ({
                        ...prev,
                        destinatarioTelefono: e.target.value,
                      }));
                    }}
                    className="input-checkout"
                  />
                </div>

                <textarea
                  rows={2}
                  placeholder="Instrucciones adicionales (ej. llamar al llegar, dejar en recepción, edificio/piso...)"
                  value={postPagoEntrega.instruccionesEntrega}
                  onChange={(e) => {
                    setAvisoPostPagoOk(null);
                    setPostPagoEntrega((prev) => ({
                      ...prev,
                      instruccionesEntrega: e.target.value,
                    }));
                  }}
                  className="input-checkout"
                  style={{ resize: 'vertical', minHeight: '52px', fontFamily: 'inherit' }}
                />

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#4B3A41' }}>
                    ¿El detalle es anónimo o podemos indicar quién envía?
                  </span>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '7px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setAvisoPostPagoOk(null);
                        setPostPagoEntrega((prev) => ({ ...prev, envioAnonimo: false }));
                      }}
                      title="Autorizar indicar tu nombre si quien recibe pregunta"
                      aria-label="Indicar remitente"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: '2px',
                        padding: '8px 10px',
                        borderRadius: '9px',
                        border: !postPagoEntrega.envioAnonimo
                          ? '1.5px solid #2D4734'
                          : '1px solid #DFC6D0',
                        background: !postPagoEntrega.envioAnonimo ? '#ECF7F0' : '#FFFFFF',
                        color: '#1F1C19',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <strong style={{ fontSize: '0.75rem', color: '#2D4734' }}>
                        Indicar remitente
                      </strong>
                      <span style={{ fontSize: '0.68rem', color: '#57524C', lineHeight: 1.3 }}>
                        Pueden decir quién envía si preguntan
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAvisoPostPagoOk(null);
                        setPostPagoEntrega((prev) => ({ ...prev, envioAnonimo: true }));
                      }}
                      title="Envío anónimo: no dar información de quién envía el presente"
                      aria-label="Envío anónimo"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-start',
                        gap: '2px',
                        padding: '8px 10px',
                        borderRadius: '9px',
                        border: postPagoEntrega.envioAnonimo
                          ? '1.5px solid #9D3B63'
                          : '1px solid #DFC6D0',
                        background: postPagoEntrega.envioAnonimo ? '#FCE7F0' : '#FFFFFF',
                        color: '#1F1C19',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <strong
                        style={{
                          fontSize: '0.75rem',
                          color: '#9D3B63',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                      >
                        <EyeOff size={12} />
                        <span>Envío anónimo</span>
                      </strong>
                      <span style={{ fontSize: '0.68rem', color: '#57524C', lineHeight: 1.3 }}>
                        No revelar datos de quién envía
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {errorPostPago && (
                <div
                  role="alert"
                  style={{
                    fontSize: '0.75rem',
                    color: '#B91C1C',
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    borderRadius: '8px',
                    padding: '7px 10px',
                    fontWeight: 600,
                  }}
                >
                  {errorPostPago}
                </div>
              )}

              {avisoPostPagoOk && (
                <div
                  role="status"
                  style={{
                    fontSize: '0.75rem',
                    color: '#166534',
                    background: '#DCFCE7',
                    border: '1px solid #86EFAC',
                    borderRadius: '8px',
                    padding: '7px 10px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Check size={14} />
                  <span>{avisoPostPagoOk}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGuardarDatosPostPago}
                disabled={guardandoPostPago}
                title="Guardar fecha, horario, destinatario y preferencia de anonimato"
                aria-label="Guardar entrega"
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: 'none',
                  background: '#2D4734',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: guardandoPostPago ? 'wait' : 'pointer',
                  opacity: guardandoPostPago ? 0.8 : 1,
                }}
              >
                {guardandoPostPago ? (
                  <Loader2 size={15} style={{ animation: 'spin 0.8s linear infinite' }} />
                ) : (
                  <Clock size={15} />
                )}
                <span>{guardandoPostPago ? 'Guardando...' : 'Guardar entrega'}</span>
              </button>
            </div>

            {/* Acción principal: Descargar comprobante PDF completo */}
            <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <button
                type="button"
                onClick={handleDescargarPdfPedido}
                disabled={descargandoPdfPedido}
                title="Descargar comprobante PDF con detalles, link de seguimiento y edición de tarjeta"
                aria-label="Descargar PDF"
                style={{
                  width: '100%',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '13px 18px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#221E1B',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: descargandoPdfPedido ? 'wait' : 'pointer',
                  opacity: descargandoPdfPedido ? 0.78 : 1,
                }}
              >
                {descargandoPdfPedido ? (
                  <Loader2 size={17} style={{ animation: 'spin 0.8s linear infinite' }} />
                ) : (
                  <Download size={17} />
                )}
                <span>{descargandoPdfPedido ? 'Generando PDF...' : 'Descargar PDF'}</span>
              </button>
              <span style={{ fontSize: '0.74rem', color: '#57524C', lineHeight: 1.4 }}>
                El PDF incluye el detalle completo, el link para consultar el estado y el acceso para editar tu tarjeta.
              </span>
              {errorPdfPedido && (
                <span style={{ fontSize: '0.75rem', color: '#B91C1C', fontWeight: 600 }}>
                  {errorPdfPedido}
                </span>
              )}
            </div>

            {/* Accesos directos: Editar tarjeta + Ver estado en tienda */}
            {(resumenExito?.tokenEdicionTarjeta || resumenExito?.tokenAprobacion) && (
              <div
                style={{
                  width: '100%',
                  display: 'grid',
                  gridTemplateColumns:
                    resumenExito?.tokenEdicionTarjeta && resumenExito?.tokenAprobacion
                      ? 'repeat(2, minmax(0, 1fr))'
                      : '1fr',
                  gap: '8px',
                }}
              >
                {resumenExito?.tokenEdicionTarjeta && (
                  <a
                    href={`/tarjeta-editar/${encodeURIComponent(resumenExito.tokenEdicionTarjeta)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Escribir o editar tu tarjeta personalizada gratis"
                    aria-label="Editar tarjeta"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '11px 12px',
                      borderRadius: '12px',
                      background: '#C25E85',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      textDecoration: 'none',
                    }}
                  >
                    <Heart size={15} />
                    <span>Editar tarjeta</span>
                  </a>
                )}

                {resumenExito?.tokenAprobacion && (
                  <a
                    href={`/pedido/${encodeURIComponent(resumenExito.tokenAprobacion)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Consultar el estado de tu pedido en la tienda"
                    aria-label="Ver estado"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                      padding: '11px 12px',
                      borderRadius: '12px',
                      background: '#2D4734',
                      color: '#FFFFFF',
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      textDecoration: 'none',
                    }}
                  >
                    <ExternalLink size={15} />
                    <span>Ver estado</span>
                  </a>
                )}
              </div>
            )}

            {resumenExito?.facturaElectronica && (
              <div
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  textAlign: 'left',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '7px',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    color: '#065F46',
                    marginBottom: '8px',
                  }}
                >
                  <FileText size={15} />
                  <span>
                    Factura SRI N° {resumenExito.facturaElectronica.numero_comprobante}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const fac = resumenExito.facturaElectronica!;
                      imprimirFacturaRideSri({
                        negocio: 'tinkay',
                        emisor: resumenExito.emisorFactura || emisorNegocio,
                        numeroComprobante: fac.numero_comprobante,
                        claveAcceso: fac.clave_acceso,
                        estadoSri: fac.estado,
                        ambiente: fac.ambiente,
                        fechaEmision: fac.fecha_emision,
                        fechaAutorizacion: fac.fecha_autorizacion,
                        comprador: {
                          razonSocial:
                            fac.comprador?.razon_social ||
                            datosFactura.nombreCompleto ||
                            'CONSUMIDOR FINAL',
                          identificacion:
                            fac.comprador?.identificacion ||
                            datosFactura.identificacion ||
                            '9999999999999',
                          correo: fac.comprador?.correo || datosFactura.correo,
                          telefono: fac.comprador?.telefono || telefonoNormalizado,
                          direccion: fac.comprador?.direccion || 'Quito, Ecuador',
                        },
                        lineas: fac.lineas,
                        rubroPrincipal: fac.rubro_facturado,
                        codigoRubroPrincipal: fac.codigo_rubro,
                        subtotal15: fac.subtotal_15,
                        subtotal0: fac.subtotal_0,
                        subtotalGeneral: fac.subtotal,
                        iva15: fac.iva,
                        total: fac.total,
                        formaPagoTexto: '19 - TARJETA DE CRÉDITO / DÉBITO (PLUX)',
                        referenciaPago: resumenExito.autorizacionPlux || codigoOrdenGenerado,
                      });
                    }}
                    title="Abrir comprobante electrónico RIDE para imprimir o guardar como PDF"
                    aria-label="Imprimir RIDE"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#065F46',
                      color: '#FFFFFF',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Printer size={14} />
                    <span>Imprimir RIDE</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const fac = resumenExito.facturaElectronica!;
                      descargarArchivoFacturaRideSri({
                        negocio: 'tinkay',
                        emisor: resumenExito.emisorFactura || emisorNegocio,
                        numeroComprobante: fac.numero_comprobante,
                        claveAcceso: fac.clave_acceso,
                        estadoSri: fac.estado,
                        ambiente: fac.ambiente,
                        fechaEmision: fac.fecha_emision,
                        fechaAutorizacion: fac.fecha_autorizacion,
                        comprador: {
                          razonSocial:
                            fac.comprador?.razon_social ||
                            datosFactura.nombreCompleto ||
                            'CONSUMIDOR FINAL',
                          identificacion:
                            fac.comprador?.identificacion ||
                            datosFactura.identificacion ||
                            '9999999999999',
                          correo: fac.comprador?.correo || datosFactura.correo,
                          telefono: fac.comprador?.telefono || telefonoNormalizado,
                          direccion: fac.comprador?.direccion || 'Quito, Ecuador',
                        },
                        lineas: fac.lineas,
                        rubroPrincipal: fac.rubro_facturado,
                        codigoRubroPrincipal: fac.codigo_rubro,
                        subtotal15: fac.subtotal_15,
                        subtotal0: fac.subtotal_0,
                        subtotalGeneral: fac.subtotal,
                        iva15: fac.iva,
                        total: fac.total,
                        formaPagoTexto: '19 - TARJETA DE CRÉDITO / DÉBITO (PLUX)',
                        referenciaPago: resumenExito.autorizacionPlux || codigoOrdenGenerado,
                      });
                    }}
                    title="Descargar archivo RIDE de la factura electrónica"
                    aria-label="Descargar RIDE"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #059669',
                      backgroundColor: '#FFFFFF',
                      color: '#065F46',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Download size={14} />
                    <span>Descargar RIDE</span>
                  </button>
                </div>
              </div>
            )}

            {/* Soporte y cierre */}
            <div
              style={{
                width: '100%',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: '8px',
                paddingTop: '2px',
              }}
            >
              <a
                href={urlWhatsappExito}
                target="_blank"
                rel="noopener noreferrer"
                title={`Contactar a Tinkay por WhatsApp (${configCheckoutLocal.whatsappTienda})`}
                aria-label="WhatsApp"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: '#FFFFFF',
                  border: '1px solid #16A34A',
                  color: '#15803D',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  textDecoration: 'none',
                }}
              >
                <MessageCircle size={16} />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCerrar}
                title="Cerrar y volver a la floristería"
                aria-label="Volver a tienda"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  background: '#FAF8F5',
                  border: '1px solid #D5CFC4',
                  color: '#1F1C19',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                }}
              >
                Volver a tienda
              </button>
            </div>
          </div>
        )}

        {paso === 'formulario' && verificandoEstadoCuenta && (
          <div className="pantalla-procesando-pago">
            <div className="spinner-botanico" />
            <h3>Preparando tu caja de pago...</h3>
            <p>Verificando beneficios de tu cuenta en Tinkay Floristería.</p>
          </div>
        )}

        {paso === 'formulario' && !verificandoEstadoCuenta && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div className="cabecera-checkout" style={{ paddingRight: '38px', marginBottom: '12px' }}>
              <h2>{carritoTieneCondolencias ? 'Confirmación de Pedido' : 'Caja de Pago Rápido'}</h2>
              <div className="sello-seguridad">
                <ShieldCheck size={16} />
                <span>Pago Seguro</span>
              </div>
            </div>

            {/* Indicador de 4 Pasos del Checkout */}
            <nav className="checkout-stepper-pasos" aria-label="Pasos del proceso de pago">
              {(
                [
                  { num: 1, label: 'Entrega' },
                  { num: 2, label: 'Pedido' },
                  { num: 3, label: 'Contacto' },
                  { num: 4, label: 'Pago' },
                ] as const
              ).map((st) => {
                const activo = pasoWizard === st.num;
                const completado = pasoWizard > st.num;
                return (
                  <button
                    key={st.num}
                    type="button"
                    disabled={items.length === 0 && st.num > 1}
                    onClick={() => irAlPaso(st.num)}
                    aria-current={activo ? 'step' : undefined}
                    className={`checkout-step-item ${activo ? 'activo' : ''} ${
                      completado ? 'completado' : ''
                    }`}
                  >
                    <span className="checkout-step-num">
                      {completado ? <Check size={12} /> : st.num}
                    </span>
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </nav>

            <form
              onSubmit={handleConfirmarTransferencia}
              autoComplete="on"
              className="form-checkout-flujo"
              style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
            >
              {items.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '32px 16px',
                    borderRadius: '14px',
                    background: '#FAF8F5',
                    border: '1px dashed var(--linea)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <ShoppingBag size={30} color="#94A3B8" />
                  <strong style={{ fontSize: '0.96rem', color: 'var(--tinta)' }}>
                    Tu carrito está vacío
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--gris)' }}>
                    Agrega al menos un arreglo floral para continuar con el pago.
                  </p>
                  <button
                    type="button"
                    onClick={handleCerrar}
                    className="btn btn-primario"
                    style={{ marginTop: '4px', padding: '9px 18px', fontSize: '0.84rem' }}
                  >
                    Volver a Tienda
                  </button>
                </div>
              ) : (
                <>
              {/* ============================================================
                  PASO 2: VISUALIZAR Y EDITAR PRODUCTOS DEL CARRITO CON ENVÍO YA CALCULADO
                 ============================================================ */}
              {pasoWizard === 2 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* Aviso compacto no bloqueante de beneficio por registro (nunca en Condolencias) */}
                  {mostrarBannerBeneficioRegistro && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        flexWrap: 'wrap',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: '#F8F7F4',
                        border: '1px solid #E6E2DA',
                        fontSize: '0.8rem',
                        color: '#3A3530',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 220px', minWidth: 0 }}>
                        <Gift size={16} color="var(--verde)" style={{ flexShrink: 0 }} />
                        <span>
                          <strong>¿Primera compra?</strong> Regístrate y recibe{' '}
                          <strong>{datosObsequio.nombre}</strong> ($0.00) + envío gratis en{' '}
                          {configLogistica.zonaGratisNombre || 'Centro-Norte de Quito'}.
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        <Link
                          href="/registro?destino=%2F%3Fcheckout%3D1%26obsequio%3D1&obsequio=1"
                          onClick={() => {
                            if (typeof window !== 'undefined') {
                              window.localStorage.setItem('tinkay_obsequio_bienvenida_aceptado', '1');
                              document.cookie = `tranqi_destino=${encodeURIComponent(
                                '/?checkout=1&obsequio=1'
                              )}; path=/; max-age=86400`;
                            }
                          }}
                          style={{
                            padding: '6px 12px',
                            borderRadius: '999px',
                            background: 'var(--verde)',
                            color: '#FFFFFF',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            textDecoration: 'none',
                          }}
                        >
                          Crear cuenta
                        </Link>
                        <Link
                          href="/ingresar?destino=%2F%3Fcheckout%3D1%26obsequio%3D1"
                          onClick={() => {
                            if (typeof window !== 'undefined') {
                              window.localStorage.setItem('tinkay_obsequio_bienvenida_aceptado', '1');
                              document.cookie = `tranqi_destino=${encodeURIComponent(
                                '/?checkout=1&obsequio=1'
                              )}; path=/; max-age=86400`;
                            }
                          }}
                          style={{
                            color: 'var(--verde)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            textDecoration: 'underline',
                          }}
                        >
                          Ingresar
                        </Link>
                        <button
                          type="button"
                          onClick={() => setOmitirInvitacionRegistro(true)}
                          aria-label="Ocultar aviso de registro"
                          title="Ocultar aviso"
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#847D74',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'inline-flex',
                            alignItems: 'center',
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      background: '#FAF8F5',
                      border: '1px solid #E7E5E4',
                      borderRadius: '14px',
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <label className="titulo-seccion-form" style={{ marginBottom: 0 }}>
                        2. Revisa y edita tu pedido ({items.reduce((s, it) => s + it.cantidad, 0)})
                      </label>
                    </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {items.map((it) => (
                            <div
                              key={it.id}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                padding: '10px',
                                borderRadius: '12px',
                                background: '#FFFFFF',
                                border: '1px solid #E7E5E4',
                              }}
                            >
                              <img
                                src={
                                  it.personalizacionFloral?.fotoReferenciaUrl ||
                                  it.producto.fotos[0]
                                }
                                alt={it.producto.nombre}
                                className="foto-mini-resumen"
                                style={{ flexShrink: 0 }}
                              />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <strong style={{ display: 'block', fontSize: '0.86rem', color: '#1C1917' }}>
                                  {it.producto.nombre}
                                </strong>
                                <span style={{ display: 'block', fontSize: '0.75rem', color: '#57534E' }}>
                                  {it.variante.nombre} · ${it.variante.pvp.toFixed(2)} c/u
                                </span>
                                {it.personalizacionFloral?.resumenTexto && (
                                  <small
                                    style={{
                                      display: 'inline-block',
                                      marginTop: '3px',
                                      fontSize: '0.71rem',
                                      lineHeight: 1.35,
                                      color: '#831843',
                                      background: '#FDF2F8',
                                      border: '1px solid #FBCFE8',
                                      borderRadius: '6px',
                                      padding: '3px 7px',
                                    }}
                                  >
                                    🎨 {it.personalizacionFloral.resumenTexto}
                                  </small>
                                )}
                                {it.temporada && (
                                  <small
                                    style={{
                                      display: 'inline-block',
                                      marginTop: '3px',
                                      fontSize: '0.69rem',
                                      fontWeight: 700,
                                      lineHeight: 1.35,
                                      color: '#9F1239',
                                      background: '#FFF1F2',
                                      border: '1px solid #FECDD3',
                                      borderRadius: '6px',
                                      padding: '3px 7px',
                                    }}
                                  >
                                    🌹 Precio de temporada {it.temporada.etiqueta} (
                                    {it.temporada.porcentaje > 0 ? '+' : ''}
                                    {it.temporada.porcentaje}%) · normal ${it.temporada.pvpSinTemporada.toFixed(2)}
                                  </small>
                                )}
                                {(it.personalizacionFloral?.descuentoColorOfertaPct ?? 0) > 0 && (
                                  <small
                                    style={{
                                      display: 'inline-block',
                                      marginTop: '3px',
                                      fontSize: '0.69rem',
                                      fontWeight: 700,
                                      lineHeight: 1.35,
                                      color: '#065F46',
                                      background: '#ECFDF5',
                                      border: '1px solid #6EE7B7',
                                      borderRadius: '6px',
                                      padding: '3px 7px',
                                    }}
                                  >
                                    🔥 Descuento color en oferta (-
                                    {it.personalizacionFloral?.descuentoColorOfertaPct}%) aplicado
                                  </small>
                                )}
                                {(it.personalizacionFloral?.requiereConfirmacionColor ||
                                  (it.personalizacionFloral?.coloresBajoConfirmacion?.length ?? 0) > 0) && (
                                  <small
                                    style={{
                                      display: 'block',
                                      marginTop: '3px',
                                      fontSize: '0.69rem',
                                      fontWeight: 700,
                                      lineHeight: 1.35,
                                      color: '#92400E',
                                      background: '#FFFBEB',
                                      border: '1px solid #F59E0B',
                                      borderRadius: '6px',
                                      padding: '3px 7px',
                                    }}
                                  >
                                    ⚠️ Bajo confirmación o para reservas (1 día): no aplica entrega
                                    inmediata hoy, verificar disponibilidad con la tienda.
                                  </small>
                                )}
                                {it.dedicatoria?.mensaje && (
                                  <small className="mini-dedicatoria-preview" style={{ display: 'block', marginTop: '2px' }}>
                                    💌 Tarjeta: &quot;{it.dedicatoria.mensaje.slice(0, 40)}&quot;
                                  </small>
                                )}
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '7px' }}>
                                  <div
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      border: '1px solid #D6D3D1',
                                      borderRadius: '999px',
                                      background: '#FAF8F5',
                                      overflow: 'hidden',
                                    }}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => actualizarCantidad(it.id, it.cantidad - 1)}
                                      title="Disminuir cantidad"
                                      aria-label={`Disminuir cantidad de ${it.producto.nombre}`}
                                      style={{
                                        border: 'none',
                                        background: 'transparent',
                                        padding: '4px 8px',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        color: '#1C1917',
                                      }}
                                    >
                                      <Minus size={13} />
                                    </button>
                                    <span style={{ fontSize: '0.78rem', fontWeight: 800, minWidth: '22px', textAlign: 'center' }}>
                                      {it.cantidad}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => actualizarCantidad(it.id, it.cantidad + 1)}
                                      title="Aumentar cantidad"
                                      aria-label={`Aumentar cantidad de ${it.producto.nombre}`}
                                      style={{
                                        border: 'none',
                                        background: 'transparent',
                                        padding: '4px 8px',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        color: '#1C1917',
                                      }}
                                    >
                                      <Plus size={13} />
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => eliminarItem(it.id)}
                                    title="Eliminar producto del carrito"
                                    aria-label={`Eliminar ${it.producto.nombre}`}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      padding: '4px 8px',
                                      borderRadius: '8px',
                                      border: '1px solid #FECACA',
                                      background: '#FEF2F2',
                                      color: '#B91C1C',
                                      fontSize: '0.72rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <Trash2 size={12} />
                                    <span>Eliminar</span>
                                  </button>
                                </div>
                              </div>
                              <strong style={{ fontSize: '0.92rem', color: '#1C1917', flexShrink: 0 }}>
                                ${(it.variante.pvp * it.cantidad).toFixed(2)}
                              </strong>
                            </div>
                          ))}

                          {incluyeExtraObsequio && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '10px',
                                background: '#ECFDF5',
                                border: '1px solid #A7F3D0',
                                borderRadius: '12px',
                                padding: '8px 10px',
                              }}
                            >
                              <img
                                src={datosObsequio.imagenUrl}
                                alt={datosObsequio.nombre}
                                className="foto-mini-resumen"
                              />
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <strong style={{ display: 'block', fontSize: '0.82rem', color: '#065F46' }}>
                                  {datosObsequio.nombre}
                                </strong>
                                <span style={{ color: '#047857', fontWeight: 700, fontSize: '0.72rem' }}>
                                  1x Obsequio por registro y primera compra
                                </span>
                              </div>
                              <span style={{ color: '#059669', fontWeight: 800, fontSize: '0.86rem' }}>
                                $0.00
                              </span>
                            </div>
                          )}
                        </div>

                        {usuarioRegistradoTinkay && estadoRegalo?.aplicaRegalo && (
                          <div
                            style={{
                              padding: '8px 10px',
                              borderRadius: '10px',
                              background: incluyeExtraObsequio ? '#ECFDF5' : '#FFFFFF',
                              border: incluyeExtraObsequio ? '1px solid #A7F3D0' : '1px solid #E2E8F0',
                              color: incluyeExtraObsequio ? '#065F46' : '#475569',
                              fontSize: '0.75rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <Gift size={14} style={{ flexShrink: 0 }} />
                              <span>
                                {incluyeExtraObsequio
                                  ? `Obsequio incluido ($0.00): ${datosObsequio.nombre}`
                                  : 'Obsequio de bienvenida disponible sin costo'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const siguiente = !aceptoObsequioBienvenida;
                                setAceptoObsequioBienvenida(siguiente);
                                if (typeof window !== 'undefined') {
                                  window.localStorage.setItem(
                                    'tinkay_obsequio_bienvenida_aceptado',
                                    siguiente ? '1' : '0'
                                  );
                                }
                              }}
                              style={{
                                border: '1px solid currentColor',
                                background: '#FFFFFF',
                                color: 'inherit',
                                borderRadius: '999px',
                                padding: '3px 9px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                flexShrink: 0,
                              }}
                            >
                              {incluyeExtraObsequio ? 'Quitar' : 'Agregar'}
                            </button>
                          </div>
                        )}

                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: '10px',
                            background: 'rgba(61, 90, 69, 0.06)',
                            border: '1px solid rgba(61, 90, 69, 0.16)',
                            fontSize: '0.8rem',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Subtotal + IVA:</span>
                            <span>${(subtotalBaseImponible + totalIva).toFixed(2)}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                            <span>
                              {esRetiroEnTienda
                                ? 'Retiro en tienda:'
                                : totalFlete > 0
                                ? `Envío${entregaUnificada.zonaDetectadaNombre ? ` (${entregaUnificada.zonaDetectadaNombre})` : ''}:`
                                : 'Envío:'}
                            </span>
                            <span style={{ color: totalFlete === 0 ? 'var(--verde)' : 'inherit' }}>
                              {totalFlete === 0 ? 'GRATIS ($0.00)' : `+$${totalFlete.toFixed(2)}`}
                            </span>
                          </div>
                          {totalRecargoHorarioExacto > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                              <span>Horario exacto:</span>
                              <span>+${totalRecargoHorarioExacto.toFixed(2)}</span>
                            </div>
                          )}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'baseline',
                              marginTop: '4px',
                              paddingTop: '6px',
                              borderTop: '1px solid rgba(61, 90, 69, 0.16)',
                              fontSize: '0.96rem',
                            }}
                          >
                            <strong>Total a pagar:</strong>
                            <strong style={{ color: '#2D4734' }}>${totalPagar.toFixed(2)} USD</strong>
                          </div>
                        </div>
                      </div>

                      <div className="checkout-nav-pasos">
                        <button
                          type="button"
                          onClick={() => irAlPaso(1)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            border: '1px solid var(--linea)',
                            background: '#FFFFFF',
                            color: 'var(--tinta)',
                            fontSize: '0.84rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <ChevronLeft size={15} />
                          <span>Atrás</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => irAlPaso(3)}
                          className="btn btn-primario"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '11px 20px',
                            borderRadius: '12px',
                            fontSize: '0.88rem',
                            fontWeight: 700,
                          }}
                        >
                          <span>Continuar</span>
                          <ChevronRight size={16} />
                        </button>
                      </div>
                </div>
              )}

              {/* ============================================================
                  PASO 1: MODALIDAD Y UBICACIÓN DE ENTREGA (PRIMERO PARA CALCULAR EL TOTAL)
                 ============================================================ */}
              {pasoWizard === 1 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {modalidadEntrega === 'unificada' && (
                    <div
                      className="grupo-campos-checkout"
                      style={{
                        background: '#FAF8F5',
                        border: '1px solid #E7E5E4',
                        borderRadius: '14px',
                        padding: '14px',
                      }}
                    >
                      <label className="titulo-seccion-form" style={{ marginBottom: '10px' }}>
                        1. ¿Cómo deseas recibir tu pedido?
                      </label>
                    <div className="grid-toggle-entrega">
                      <button
                        type="button"
                        onClick={() => {
                          setModalidadEntrega('unificada');
                          setErrorPago(null);
                          const tieneCoordenadasPrevias =
                            typeof entregaUnificada.lat === 'number' &&
                            typeof entregaUnificada.lng === 'number';
                          actualizarEntregaUnificada({
                            retiroEnLocal: false,
                            direccion: entregaUnificada.direccion?.startsWith('Retiro en ')
                              ? ''
                              : entregaUnificada.direccion,
                            ...(tieneCoordenadasPrevias
                              ? {}
                              : {
                                  costoEnvioCalculado: undefined,
                                  dentroCobertura: true,
                                }),
                          });
                          if (!tieneCoordenadasPrevias) {
                            setMostrarMapaEntrega(true);
                          }
                        }}
                        title="Recibir el arreglo en una dirección a domicilio"
                        aria-label="Envío Domicilio"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: !esRetiroEnTienda ? '2px solid #2D4734' : '1px solid #CBD5E1',
                          background: !esRetiroEnTienda ? '#F0FDF4' : '#FFFFFF',
                          color: '#0F172A',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <Truck size={18} color={!esRetiroEnTienda ? '#166534' : '#64748B'} />
                        <div>
                          <strong style={{ display: 'block', fontSize: '0.82rem' }}>
                            Envío Domicilio
                          </strong>
                          <small style={{ fontSize: '0.7rem', color: '#475569' }}>
                            {!esRetiroEnTienda && totalFlete === 0
                              ? 'Gratis en cobertura'
                              : !esRetiroEnTienda
                              ? `$${totalFlete.toFixed(2)} USD`
                              : 'Quito y Valles'}
                          </small>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setModalidadEntrega('unificada');
                          setMostrarMapaEntrega(false);
                          setErrorPago(null);
                          actualizarEntregaUnificada({
                            retiroEnLocal: true,
                            costoEnvioCalculado: 0,
                            dentroCobertura: true,
                            direccion: `Retiro en ${configLogistica.origenNombre}`,
                            franjaHoraria:
                              entregaUnificada.franjaHoraria === 'hora_exacta'
                                ? 'A) 09:00 - 13:00'
                                : entregaUnificada.franjaHoraria,
                          });
                        }}
                        title="Retirar gratis en nuestra tienda sin costo de envío ni datos requeridos"
                        aria-label="Retiro Tienda"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          border: esRetiroEnTienda ? '2px solid #2D4734' : '1px solid #CBD5E1',
                          background: esRetiroEnTienda ? '#F0FDF4' : '#FFFFFF',
                          color: '#0F172A',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <Store size={18} color={esRetiroEnTienda ? '#166534' : '#64748B'} />
                        <div>
                          <strong style={{ display: 'block', fontSize: '0.82rem' }}>
                            Retiro Tienda
                          </strong>
                          <small style={{ fontSize: '0.7rem', color: '#15803D', fontWeight: 700 }}>
                            Gratis ($0.00)
                          </small>
                        </div>
                      </button>
                    </div>

                    {esRetiroEnTienda ? (
                      <div className="grid-form-responsive-2col" style={{ paddingTop: '4px' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>
                            Fecha de retiro
                          </label>
                          <input
                            type="date"
                            min={hoyEcuadorYmd}
                            value={entregaUnificada.fechaEntrega}
                            onChange={(e) =>
                              actualizarEntregaUnificada({ fechaEntrega: e.target.value })
                            }
                            className="input-checkout"
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>
                            Rango de Horario
                          </label>
                          <SelectConBuscador
                            value={entregaUnificada.franjaHoraria}
                            onChange={(e) =>
                              actualizarEntregaUnificada({
                                franjaHoraria: e.target.value as FranjaHoraria,
                              })
                            }
                            className="input-checkout"
                          >
                            {franjasOpcionesActivas.map((franja) => (
                              <option key={franja.id} value={franja.etiqueta}>
                                {franja.etiqueta}
                              </option>
                            ))}
                          </SelectConBuscador>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {tieneUbicacionDomicilioConfirmada && !mostrarMapaEntrega ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '8px',
                                padding: '8px 10px',
                                borderRadius: '9px',
                                background: '#FFFFFF',
                                border: '1px solid #CBD5E1',
                                fontSize: '0.78rem',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <MapPin size={15} color="#166534" />
                                <span>
                                  <strong>
                                    {entregaUnificada.zonaDetectadaNombre ||
                                      entregaUnificada.direccion ||
                                      'Ubicación seleccionada'}
                                  </strong>{' '}
                                  · {totalFlete === 0 ? 'Envío Gratis' : `Envío $${totalFlete.toFixed(2)}`}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => setMostrarMapaEntrega(true)}
                                title="Cambiar punto GPS o dirección de entrega"
                                aria-label="Cambiar Ubicación"
                                style={{
                                  padding: '4px 9px',
                                  borderRadius: '6px',
                                  border: '1px solid #CBD5E1',
                                  background: '#F8FAFC',
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                              >
                                Cambiar
                              </button>
                            </div>
                            <div className="grid-form-responsive-2col" style={{ gap: '8px' }}>
                              <div>
                                <label
                                  style={{
                                    display: 'block',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: '#475569',
                                    marginBottom: '3px',
                                  }}
                                >
                                  Fecha de entrega
                                </label>
                                <input
                                  type="date"
                                  min={hoyEcuadorYmd}
                                  value={entregaUnificada.fechaEntrega}
                                  onChange={(e) => {
                                    setErrorPago(null);
                                    actualizarEntregaUnificada({ fechaEntrega: e.target.value });
                                  }}
                                  className="input-checkout"
                                />
                              </div>
                              <div>
                                <label
                                  style={{
                                    display: 'block',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    color: '#475569',
                                    marginBottom: '3px',
                                  }}
                                >
                                  Rango de Horario
                                </label>
                                <SelectConBuscador
                                  value={entregaUnificada.franjaHoraria}
                                  disabled={
                                    horariosFechaActiva.cerradoTotal ||
                                    horariosFechaActiva.franjas.length === 0
                                  }
                                  onChange={(e) =>
                                    actualizarEntregaUnificada({
                                      franjaHoraria: e.target.value as FranjaHoraria,
                                    })
                                  }
                                  className="input-checkout"
                                >
                                  {franjasOpcionesActivas.map((franja) => (
                                    <option key={franja.id} value={franja.etiqueta}>
                                      {franja.etiqueta}
                                    </option>
                                  ))}
                                </SelectConBuscador>
                              </div>
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'flex-end',
                              }}
                            >
                              <Link
                                href="/politicas-entrega"
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  color: '#2D4734',
                                  textDecoration: 'underline',
                                }}
                              >
                                Ver política de horarios y entregas ↗
                              </Link>
                            </div>
                          </div>
                        ) : (
                          <div
                            style={{
                              background: '#FFFFFF',
                              borderRadius: '10px',
                              padding: '10px',
                              border: '1px solid #E2E8F0',
                            }}
                          >
                            <SelectorUbicacionEntrega
                              negocio="tinkay"
                              configuracionInicial={configLogistica}
                              clienteRegistrado={usuarioRegistradoTinkay}
                              mostrarDetalleRutaStaff={Boolean(estadoRegalo?.esStaffNegocio)}
                              deliveryIncluidoProducto={!algunoNoIncluyeDelivery}
                              recargoLogisticoProducto={recargoEspecialTotal}
                              permitirModoRetiro={false}
                              retiroEnLocal={false}
                              enlaceMapaInicial={entregaUnificada.enlaceMapa || ''}
                              coordenadasIniciales={
                                typeof entregaUnificada.lat === 'number' &&
                                typeof entregaUnificada.lng === 'number'
                                  ? { lat: entregaUnificada.lat, lng: entregaUnificada.lng }
                                  : null
                              }
                              onCambioCotizacion={(ev) => {
                                setErrorPago(null);
                                actualizarEntregaUnificada({
                                  retiroEnLocal: false,
                                  enlaceMapa: ev.enlaceMapa,
                                  lat: ev.cotizacion.destino.lat,
                                  lng: ev.cotizacion.destino.lng,
                                  zonaDetectadaNombre: ev.cotizacion.zonaDetectada?.nombre,
                                  reglaLogisticaAplicada: ev.cotizacion.reglaAplicada,
                                  distanciaVialKm: ev.cotizacion.distanciaVialKm,
                                  costoEnvioCalculado: ev.cotizacion.costoTotalEnvio,
                                  dentroCobertura: ev.cotizacion.dentroCobertura,
                                  etiquetaCotizacion: ev.cotizacion.etiquetaResumen,
                                  formulaCalculoInterno: ev.cotizacion.formulaDetalle,
                                  detalleDireccionGeo: ev.detalleDireccionGeo ?? null,
                                  ciudad:
                                    ev.detalleDireccionGeo?.parroquia ||
                                    ev.cotizacion.zonaDetectada?.nombre ||
                                    configLogistica.zonaGratisNombre,
                                  ...(ev.direccionSugerida && !entregaUnificada.direccion
                                    ? { direccion: ev.direccionSugerida }
                                    : {}),
                                });
                              }}
                            />
                            <div className="grid-form-responsive-2col" style={{ marginTop: '8px' }}>
                              <input
                                type="text"
                                placeholder="Referencia / Edificio / Casa (opcional)"
                                value={entregaUnificada.referencia}
                                onChange={(e) =>
                                  actualizarEntregaUnificada({ referencia: e.target.value })
                                }
                                className="input-checkout"
                              />
                              <input
                                type="text"
                                placeholder="Nombre de quien recibe (opcional)"
                                value={entregaUnificada.destinatarioNombre}
                                onChange={(e) =>
                                  actualizarEntregaUnificada({ destinatarioNombre: e.target.value })
                                }
                                className="input-checkout"
                              />
                              <input
                                type="date"
                                min={hoyEcuadorYmd}
                                value={entregaUnificada.fechaEntrega}
                                onChange={(e) =>
                                  actualizarEntregaUnificada({ fechaEntrega: e.target.value })
                                }
                                className="input-checkout"
                              />
                              <SelectConBuscador
                                value={entregaUnificada.franjaHoraria}
                                onChange={(e) =>
                                  actualizarEntregaUnificada({
                                    franjaHoraria: e.target.value as FranjaHoraria,
                                  })
                                }
                                className="input-checkout"
                              >
                                {franjasOpcionesActivas.map((franja) => (
                                  <option key={franja.id} value={franja.etiqueta}>
                                    {franja.etiqueta}
                                  </option>
                                ))}
                              </SelectConBuscador>
                              {horariosFechaActiva.esFechaEspecial && horariosFechaActiva.notaCliente && (
                                <div
                                  style={{
                                    gridColumn: '1 / -1',
                                    background: '#FEF3C7',
                                    border: '1px solid #FDE68A',
                                    color: '#92400E',
                                    borderRadius: '8px',
                                    padding: '6px 10px',
                                    fontSize: '0.74rem',
                                    lineHeight: 1.35,
                                  }}
                                >
                                  <strong>{horariosFechaActiva.nombreFechaEspecial}:</strong>{' '}
                                  {horariosFechaActiva.notaCliente}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  )}

                  {errorPago && (
                    <div
                      style={{
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        color: '#B91C1C',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        fontSize: '0.82rem',
                      }}
                    >
                      {errorPago}
                    </div>
                  )}

                  <div className="checkout-nav-pasos">
                    <button
                      type="button"
                      onClick={handleCerrar}
                      style={{
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1px solid var(--linea)',
                        background: '#FFFFFF',
                        color: 'var(--tinta)',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Seguir comprando
                    </button>
                    <button
                      type="button"
                      onClick={() => irAlPaso(2)}
                      className="btn btn-primario"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '11px 20px',
                        borderRadius: '12px',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                      }}
                    >
                      <span>Continuar</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {/* ============================================================
                  PASO 3: CONTACTO (WHATSAPP OBLIGATORIO) Y FACTURACIÓN
                 ============================================================ */}
              {pasoWizard === 3 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div
                    className="grupo-campos-checkout"
                    style={{
                      background: '#FAF8F5',
                      border: '1px solid #E7E5E4',
                      borderRadius: '14px',
                      padding: '14px',
                    }}
                  >
                    <label className="titulo-seccion-form">
                      3. Contacto
                    </label>

                    {!requiereDatosFacturacion && (
                      <div
                        style={{
                          padding: '9px 12px',
                          borderRadius: '10px',
                          background: '#ECFDF5',
                          border: '1px solid #A7F3D0',
                          color: '#065F46',
                          fontSize: '0.78rem',
                          lineHeight: 1.45,
                          marginBottom: '10px',
                        }}
                      >
                        <strong>✓ Compra rápida:</strong> Solo necesitamos tu WhatsApp para coordinar la entrega.
                      </div>
                    )}

                    {/* Campo WhatsApp: Único dato personal obligatorio para coordinar la entrega */}
                    <div style={{ marginBottom: '12px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '8px',
                          marginBottom: '4px',
                        }}
                      >
                        <label
                          htmlFor="checkout-whatsapp-tel"
                          style={{
                            display: 'block',
                            fontSize: '0.79rem',
                            fontWeight: 700,
                            color: '#1E293B',
                            margin: 0,
                          }}
                        >
                          Número de WhatsApp *
                        </label>
                        {soportaSelectorContactos && (
                          <button
                            type="button"
                            onClick={() => void handleElegirDesdeContactos()}
                            title="Elegir número desde la agenda de contactos del teléfono"
                            aria-label="Elegir desde contactos"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 9px',
                              borderRadius: '999px',
                              border: '1px solid #CBD5E1',
                              background: '#FFFFFF',
                              color: '#1E293B',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              flexShrink: 0,
                            }}
                          >
                            <BookUser size={13} />
                            <span>Contactos</span>
                          </button>
                        )}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '115px 1fr', gap: '8px' }}>
                        <SelectConBuscador
                          value={paisWhatsapp}
                          onChange={(e) => setPaisWhatsapp(e.target.value)}
                          className="input-checkout"
                          aria-label="País de WhatsApp"
                        >
                          {PAISES_TELEFONO.map((p) => (
                            <option key={p.codigo} value={p.codigo}>
                              {p.codigo} ({p.prefijo})
                            </option>
                          ))}
                        </SelectConBuscador>
                        <input
                          id="checkout-whatsapp-tel"
                          name="tel"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="99 123 4567"
                          required={requiereWhatsappCoordinacion}
                          value={datosFactura.telefono}
                          onChange={(e) => {
                            setErrorPago(null);
                            const parsed = extraerPaisYTelefonoLocal(e.target.value, paisWhatsapp);
                            if (parsed.detectoPrefijo) {
                              setPaisWhatsapp(parsed.pais);
                            }
                            setDatosFactura({
                              ...datosFactura,
                              telefono: parsed.detectoPrefijo
                                ? parsed.telefonoLocal
                                : e.target.value,
                            });
                          }}
                          className="input-checkout"
                        />
                      </div>
                      <small
                        style={{
                          display: 'block',
                          marginTop: '4px',
                          fontSize: '0.74rem',
                          color: '#92400E',
                          fontWeight: 600,
                        }}
                      >
                        📲 Requerido para contactarte y coordinar la entrega de tu pedido.
                      </small>
                    </div>

                    {mostrarCamposFacturacion && (
                      <div className="grid-dos-columnas">
                        <input
                          type="text"
                          placeholder="Nombre o Razón Social *"
                          required={requiereDatosFacturacion}
                          value={datosFactura.nombreCompleto}
                          onChange={(e) =>
                            setDatosFactura({ ...datosFactura, nombreCompleto: e.target.value })
                          }
                          className="input-checkout"
                        />
                        <input
                          type="text"
                          placeholder="Cédula / RUC / Pasaporte *"
                          required={requiereDatosFacturacion}
                          value={datosFactura.identificacion}
                          onChange={(e) =>
                            setDatosFactura({
                              ...datosFactura,
                              identificacion: e.target.value.replace(/[\s-]/g, ''),
                            })
                          }
                          className="input-checkout"
                        />
                        <input
                          type="email"
                          placeholder="Correo para factura (opcional)"
                          value={datosFactura.correo}
                          onChange={(e) =>
                            setDatosFactura({ ...datosFactura, correo: e.target.value })
                          }
                          className="input-checkout"
                          style={{ gridColumn: '1 / -1' }}
                        />
                      </div>
                    )}
                  </div>

                  {errorPago && (
                    <div
                      style={{
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        color: '#B91C1C',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        fontSize: '0.82rem',
                      }}
                    >
                      {errorPago}
                    </div>
                  )}

                  <div className="checkout-nav-pasos">
                    <button
                      type="button"
                      onClick={() => irAlPaso(2)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1px solid var(--linea)',
                        background: '#FFFFFF',
                        color: 'var(--tinta)',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <ChevronLeft size={15} />
                      <span>Atrás</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => irAlPaso(4)}
                      className="btn btn-primario"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '11px 20px',
                        borderRadius: '12px',
                        fontSize: '0.88rem',
                        fontWeight: 700,
                      }}
                    >
                      <span>Ir al Pago</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {/* ============================================================
                  PASO 4: MÉTODO DE PAGO (TRANSFERENCIA POR DEFECTO / PLUX DIRECTO)
                 ============================================================ */}
              {pasoWizard === 4 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* Barra compacta de resumen con acceso rápido a editar pedido */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                      flexWrap: 'wrap',
                      padding: '10px 14px',
                      borderRadius: '12px',
                      background: '#FAF8F5',
                      border: '1px solid #E7E5E4',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <strong style={{ color: '#1C1917' }}>
                        {items.reduce((s, it) => s + it.cantidad, 0)}{' '}
                        {items.reduce((s, it) => s + it.cantidad, 0) === 1 ? 'producto' : 'productos'} ·{' '}
                        <span style={{ color: '#2D4734' }}>${totalPagar.toFixed(2)} USD</span>
                      </strong>
                      <span style={{ fontSize: '0.73rem', color: '#57534E' }}>
                        {esRetiroEnTienda
                          ? 'Retiro en tienda ($0.00)'
                          : totalFlete > 0
                          ? `Envío incluido (+$${totalFlete.toFixed(2)})`
                          : 'Envío gratis ($0.00)'}{' '}
                        · WhatsApp: {telefonoNormalizado}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => irAlPaso(2)}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: '1px solid #D6D3D1',
                        background: '#FFFFFF',
                        color: '#1C1917',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      Editar pedido
                    </button>
                  </div>

                  {/* Selector de Método de Pago (Transferencia por defecto) */}
                  <div className="pills-metodos-pago" style={{ marginBottom: '2px' }}>
                    {transf.habilitada && (
                      <button
                        type="button"
                        className={`btn-metodo-pago ${metodoPago === 'transferencia' ? 'activo' : ''}`}
                        onClick={() => {
                          setMetodoPago('transferencia');
                          setErrorPago(null);
                          setErrorPluxDetalle(null);
                        }}
                        title="Pagar mediante transferencia bancaria o QR DeUna"
                        aria-label="Transferencia o QR"
                      >
                        <Building2 size={18} />
                        <div>
                          <strong>Transferencia / DeUna</strong>
                          <small>Pichincha · Produbanco · QR</small>
                        </div>
                      </button>
                    )}

                    {tarjetaHabilitada && (
                      <button
                        type="button"
                        className={`btn-metodo-pago ${metodoPago === 'plux' ? 'activo' : ''}`}
                        onClick={() => {
                          setMetodoPago('plux');
                          setErrorPago(null);
                          setErrorPluxDetalle(null);
                          alertaPluxEnviadaRef.current = null;
                          huellaAutoPluxRef.current = null;
                        }}
                        title="Pagar en línea con tarjeta de crédito o débito mediante PLUX"
                        aria-label="Tarjeta PLUX"
                      >
                        <CreditCard size={18} />
                        <div>
                          <strong>Tarjeta (PLUX)</strong>
                          <small>Visa / Mastercard / Débito</small>
                        </div>
                      </button>
                    )}
                  </div>

                {/* Sección según Método de Pago */}
                {!tarjetaHabilitada && !transf.habilitada ? (
                  <div
                    className="grupo-campos-checkout"
                    style={{
                      background: '#FFFBEB',
                      border: '1px solid #FDE68A',
                      borderRadius: '14px',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      color: '#92400E',
                      fontSize: '0.84rem',
                    }}
                  >
                    <strong>Coordina el pago directamente con un asesor</strong>
                    <span>
                      Por el momento los medios de pago en línea no están habilitados. Escríbenos por
                      WhatsApp para completar tu pedido de inmediato.
                    </span>
                    <a
                      href={urlWhatsappComprobantePrevio}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Coordinar pago por WhatsApp"
                      aria-label="Pagar por WhatsApp"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        padding: '10px 16px',
                        borderRadius: '10px',
                        background: '#2F4737',
                        color: '#FFFFFF',
                        textDecoration: 'none',
                        fontWeight: 700,
                      }}
                    >
                      <span>Escribir por WhatsApp</span>
                    </a>
                  </div>
                ) : tarjetaHabilitada && metodoPago === 'plux' ? (
                  <div
                    className="grupo-campos-checkout"
                    style={{
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: '14px',
                      padding: '16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <label className="titulo-seccion-form" style={{ marginBottom: 0 }}>
                      Pago con Tarjeta (PagoPlux)
                    </label>

                    {linkUnicoTarjetaActivo ? (
                      <>
                        <GuiaAnimadaLinkUnicoPago
                          montoUsd={totalPagar}
                          urlLinkUnico={urlLinkUnicoTarjeta}
                          notaValidacion="Al completar el pago con tu tarjeta, adjunta (sube) tu comprobante aquí abajo. Procederemos con tu orden una vez validemos el pago."
                        />

                        {/* Adjuntar comprobante de pago con tarjeta */}
                        <div
                          style={{
                            border: comprobanteSubido ? '1.5px solid #10B981' : '1.5px dashed #0B94D3',
                            background: comprobanteSubido ? '#ECFDF5' : '#FFFFFF',
                            borderRadius: '11px',
                            padding: '12px',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              color: '#0F172A',
                              marginBottom: '6px',
                            }}
                          >
                            Adjuntar Comprobante de Pago con Tarjeta (Imagen o PDF) *
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                            <label
                              title="Seleccionar imagen o PDF del comprobante de pago con tarjeta"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '8px 14px',
                                borderRadius: '8px',
                                background: '#2D4734',
                                color: '#FFFFFF',
                                fontSize: '0.79rem',
                                fontWeight: 700,
                                cursor: subiendoComprobante ? 'wait' : 'pointer',
                              }}
                            >
                              {subiendoComprobante ? <Loader2 size={15} /> : <Upload size={15} />}
                              <span>
                                {subiendoComprobante
                                  ? 'Subiendo...'
                                  : comprobanteSubido
                                  ? 'Cambiar Archivo'
                                  : 'Subir Comprobante'}
                              </span>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                disabled={subiendoComprobante}
                                onChange={handleSubirArchivoComprobante}
                                style={{ display: 'none' }}
                              />
                            </label>

                            {comprobanteSubido && (
                              <span
                                style={{
                                  fontSize: '0.76rem',
                                  fontWeight: 700,
                                  color: '#065F46',
                                }}
                              >
                                ✓ {comprobanteSubido.nombreArchivo}
                              </span>
                            )}
                          </div>

                          {comprobanteSubido?.mimeType.startsWith('image/') && (
                            <img
                              src={comprobanteSubido.url}
                              alt="Vista previa del comprobante de tarjeta"
                              style={{
                                marginTop: '8px',
                                maxHeight: '110px',
                                borderRadius: '8px',
                                border: '1px solid #A7F3D0',
                              }}
                            />
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.8rem',
                        color: '#475569',
                        lineHeight: 1.45,
                      }}
                    >
                      Tus datos de tarjeta se ingresan en la ventana cifrada de{' '}
                      <strong>PLUX ({ambientePlux === 'PRODUCCION' ? 'Producción' : 'Sandbox'})</strong>.
                    </p>

                    {preparandoOrdenPlux ? (
                      <div
                        role="status"
                        aria-live="polite"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '9px',
                          padding: '13px 16px',
                          borderRadius: '12px',
                          background: '#F0FDF4',
                          border: '1px solid #86EFAC',
                          color: '#166534',
                          fontSize: '0.86rem',
                          fontWeight: 700,
                        }}
                      >
                        <Loader2 size={18} className="icono-girar-checkout" />
                        <span>Preparando botón seguro de PLUX…</span>
                      </div>
                    ) : !ordenPluxPreparada ? (
                      <button
                        type="button"
                        onClick={() => {
                          huellaAutoPluxRef.current = huellaActual;
                          void handlePrepararOrdenPlux();
                        }}
                        className="btn btn-primario btn-confirmar-pago-grande"
                        title="Cargar botón oficial de pago con tarjeta PLUX"
                        aria-label="Cargar PLUX"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                        }}
                      >
                        <Lock size={16} />
                        <span>Cargar botón de PLUX (${totalPagar.toFixed(2)})</span>
                      </button>
                    ) : (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          paddingTop: '2px',
                        }}
                      >
                        <BotonPagoPlux
                          negocio="tinkay"
                          proformaId={ordenPluxPreparada.id}
                          tokenAprobacion={ordenPluxPreparada.tokenAprobacion}
                          respaldoFirmado={ordenPluxPreparada.respaldoFirmado}
                          modalidadCobro="TOTAL_100"
                          ambiente={ambientePlux}
                          autoIniciar
                          autoAbrirModal={false}
                          omitirFacturaAutomatica={true}
                          alErrorPago={notificarErrorPagoPlux}
                          pagador={{
                            nombre: datosFactura.nombreCompleto.trim(),
                            identificacion: '',
                            email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datosFactura.correo.trim())
                              ? datosFactura.correo.trim()
                              : '',
                            telefono: telefonoNormalizado,
                            direccion:
                              (modalidadEntrega === 'unificada' && entregaUnificada.direccion) ||
                              'Quito, Ecuador',
                          }}
                          etiqueta={`Pagar con PLUX ($${totalPagar.toFixed(2)})`}
                          alPagoAprobado={(_identificador: string, pago: PagoPluxConsultado) => {
                            dispararEventoPixelNavegador(
                              'Purchase',
                              {
                                content_ids: items.map((it) => it.variante.sku).filter(Boolean),
                                contents: items.map((it) => ({
                                  id: it.variante.sku,
                                  quantity: it.cantidad,
                                  item_price: it.variante.pvp,
                                  title: it.producto.nombre,
                                })),
                                content_type: 'product',
                                value: totalPagar,
                                currency: 'USD',
                                num_items: items.reduce((acc, it) => acc + it.cantidad, 0),
                              },
                              ordenPluxPreparada.codigoOrden
                            );
                            const snapshotItemsPlux = items.map((it) => ({
                              nombre: it.producto.nombre,
                              variante: it.variante.nombre,
                              cantidad: it.cantidad,
                              subtotal: Number((it.variante.pvp * it.cantidad).toFixed(2)),
                              personalizacionResumen:
                                it.personalizacionFloral?.resumenTexto || undefined,
                              dedicatoriaResumen: it.dedicatoria?.mensaje
                                ? `${
                                    it.dedicatoria.para &&
                                    it.dedicatoria.tipoTarjeta !== 'IMPRESA' &&
                                    it.dedicatoria.tipoTarjeta !== 'CONDOLENCIAS'
                                      ? `Para: ${it.dedicatoria.para} · `
                                      : ''
                                  }"${it.dedicatoria.mensaje.slice(0, 70)}${
                                    it.dedicatoria.mensaje.length > 70 ? '…' : ''
                                  }"`
                                : undefined,
                            }));
                            const subtotalProductosPlux =
                              Math.round(
                                snapshotItemsPlux.reduce((acc, it) => acc + it.subtotal, 0) * 100
                              ) / 100;
                            const modalidadEtiquetaPlux = esRetiroEnTienda
                              ? `Retiro en ${configLogistica.origenNombre}`
                              : modalidadEntrega === 'unificada'
                              ? entregaUnificada.zonaDetectadaNombre ||
                                entregaUnificada.ciudad ||
                                'Envío a domicilio'
                              : 'Entrega multidestino';
                            const horarioEntregaPlux =
                              modalidadEntrega === 'unificada'
                                ? entregaUnificada.franjaHoraria === 'hora_exacta' &&
                                  entregaUnificada.horaExacta
                                  ? `Hora exacta ${entregaUnificada.horaExacta}`
                                  : entregaUnificada.franjaHoraria
                                : undefined;

                            setResumenExito({
                              totalPagado: totalPagar,
                              subtotalProductos: subtotalProductosPlux,
                              costoEnvio: totalFlete,
                              recargoHorarioExacto: totalRecargoHorarioExacto,
                              ivaIncluido: totalIva,
                              entregaTexto: entregaTextoConfirmado,
                              modalidadEntregaEtiqueta: modalidadEtiquetaPlux,
                              fechaEntrega:
                                modalidadEntrega === 'unificada'
                                  ? entregaUnificada.fechaEntrega
                                  : undefined,
                              horarioEntrega: horarioEntregaPlux,
                              destinatarioNombre:
                                modalidadEntrega === 'unificada'
                                  ? entregaUnificada.destinatarioNombre?.trim() || undefined
                                  : undefined,
                              destinatarioTelefono:
                                modalidadEntrega === 'unificada'
                                  ? entregaUnificada.destinatarioTelefono?.trim() || undefined
                                  : undefined,
                              direccionEntrega:
                                modalidadEntrega === 'unificada'
                                  ? esRetiroEnTienda
                                    ? `Retiro en ${configLogistica.origenNombre}`
                                    : entregaUnificada.direccion?.trim() || undefined
                                  : 'Múltiples direcciones',
                              referenciaEntrega:
                                modalidadEntrega === 'unificada' && !esRetiroEnTienda
                                  ? entregaUnificada.referencia?.trim() || undefined
                                  : undefined,
                              esTransferencia: false,
                              estadoEtiqueta: 'Confirmado',
                              metodoPagoEtiqueta: 'Tarjeta de Crédito / Débito (PLUX)',
                              nombreCliente: datosFactura.nombreCompleto?.trim() || 'Cliente',
                              whatsappCliente: telefonoNormalizado || datosFactura.telefono || '',
                              correoCliente: datosFactura.correo?.trim() || undefined,
                              itemsComprados: snapshotItemsPlux,
                              incluyoObsequio: incluyeExtraObsequio,
                              nombreObsequio: incluyeExtraObsequio ? datosObsequio.nombre : undefined,
                              tokenAprobacion: ordenPluxPreparada.tokenAprobacion,
                              tokenEdicionTarjeta: ordenPluxPreparada.tokenEdicionTarjeta,
                              autorizacionPlux: pago.autorizacion,
                              facturaElectronica: pago.facturaElectronica || null,
                              emisorFactura: pago.emisorFactura || emisorNegocio,
                              creadoEn: new Date().toISOString(),
                            });
                            setErrorPdfPedido(null);
                            setCodigoOrdenGenerado(ordenPluxPreparada.codigoOrden);
                            setPaso('exito');
                            vaciarCarrito();
                            if (typeof window !== 'undefined') {
                              window.localStorage.removeItem('tinkay_obsequio_bienvenida_aceptado');
                              window.dispatchEvent(new CustomEvent('eco:refrescar-notificaciones'));
                            }
                          }}
                        />
                      </div>
                    )}

                    {errorPluxDetalle && (
                      <div
                        role="alert"
                        style={{
                          marginTop: '4px',
                          padding: '13px 14px',
                          borderRadius: '12px',
                          background: '#FFFBEB',
                          border: '1px solid #FCD34D',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '8px',
                            color: '#92400E',
                            fontSize: '0.82rem',
                            lineHeight: 1.45,
                          }}
                        >
                          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
                          <div>
                            <strong style={{ display: 'block', marginBottom: '2px' }}>
                              ¿Problemas con el pago con tarjeta?
                            </strong>
                            <span>
                              Puedes completar tu pedido de inmediato por{' '}
                              <strong>Transferencia / QR DeUna</strong> o escribirnos por{' '}
                              <strong>WhatsApp</strong>. También avisamos a Mía para ayudarte.
                            </span>
                          </div>
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                            gap: '8px',
                          }}
                        >
                          {transf.habilitada && (
                            <button
                              type="button"
                              title="Cambiar a pago por Transferencia bancaria o QR DeUna"
                              aria-label="Pagar por Transferencia"
                              onClick={() => {
                                setMetodoPago('transferencia');
                                setErrorPago(null);
                                setErrorPluxDetalle(null);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                                padding: '10px 12px',
                                borderRadius: '10px',
                                border: 'none',
                                background: '#2D4734',
                                color: '#FFFFFF',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              <Building2 size={15} />
                              <span>Pagar Transferencia</span>
                            </button>
                          )}

                          <button
                            type="button"
                            title="Contactar a Tinkay por WhatsApp para completar tu pago"
                            aria-label="Contactar WhatsApp"
                            onClick={() => {
                              const cod = ordenPluxPreparada?.codigoOrden
                                ? ` (${ordenPluxPreparada.codigoOrden})`
                                : '';
                              abrirWhatsappTiendaConPuenteOmnicanal({
                                whatsappTienda: configCheckoutLocal.whatsappTienda,
                                consultaInicial: `Hola Tinkay 🌿, intenté pagar con tarjeta mi pedido${cod} por $${totalPagar.toFixed(
                                  2
                                )} USD pero me apareció un error. Mi WhatsApp es ${
                                  telefonoNormalizado || datosFactura.telefono
                                }. ¿Me ayudan a completarlo?`,
                              });
                            }}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              padding: '10px 12px',
                              borderRadius: '10px',
                              border: '1px solid #16A34A',
                              background: '#ECFDF5',
                              color: '#166534',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            <IconoWhatsappVector size={15} color="#166534" />
                            <span>Escribir WhatsApp</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          title="Abrir chat web con Mía para recibir ayuda en vivo"
                          aria-label="Hablar con Mía"
                          onClick={() => {
                            setCheckoutAbierto(false);
                            if (typeof window !== 'undefined') {
                              window.dispatchEvent(new CustomEvent('tinkay:abrir-chat-mia'));
                            }
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            padding: '7px 10px',
                            borderRadius: '8px',
                            border: '1px dashed #D97706',
                            background: '#FFFFFF',
                            color: '#92400E',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <MessageCircle size={14} />
                          <span>Hablar con Mía</span>
                        </button>
                      </div>
                    )}
                      </>
                    )}
                  </div>
                ) : (
                  <div
                    className="grupo-campos-checkout transferencia-box"
                    style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
                  >
                    <label className="titulo-seccion-form" style={{ marginBottom: 0 }}>
                      Datos para la Transferencia y QR DeUna
                    </label>

                    {/* Advertencia de acreditación */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '8px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: '#FFFBEB',
                        border: '1px solid #FCD34D',
                        color: '#92400E',
                        fontSize: '0.79rem',
                        lineHeight: 1.45,
                        fontWeight: 600,
                      }}
                    >
                      <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: '1px' }} />
                      <span>{transf.advertenciaAcreditacion}</span>
                    </div>

                    {/* Datos del titular + Cuentas + QR DeUna */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: transf.qrDeunaUrl
                          ? 'repeat(auto-fit, minmax(190px, 1fr))'
                          : '1fr',
                        gap: '12px',
                        alignItems: 'start',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div
                          className="caja-datos-banco"
                          style={{ margin: 0, fontSize: '0.8rem', lineHeight: 1.5 }}
                        >
                          <div style={{ fontWeight: 800, color: '#0F172A', marginBottom: '4px' }}>
                            Datos para la transferencia
                          </div>
                          <div>
                            <strong>Nombre:</strong> {transf.nombreTitular}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                            <span>
                              <strong>Cédula:</strong> {transf.identificacionTitular}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void copiarTexto('cedula', transf.identificacionTitular)
                              }
                              title="Copiar número de cédula"
                              aria-label="Copiar Cédula"
                              style={{
                                border: '1px solid #CBD5E1',
                                background: '#FFFFFF',
                                borderRadius: '6px',
                                padding: '2px 7px',
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '3px',
                              }}
                            >
                              {datoCopiado === 'cedula' ? <Check size={11} /> : <Copy size={11} />}
                              <span>{datoCopiado === 'cedula' ? 'Copiado' : 'Copiar'}</span>
                            </button>
                          </div>
                          <div>
                            <strong>Correo:</strong> {transf.correoTitular}
                          </div>
                        </div>

                        {transf.cuentas.map((cta, idx) => (
                          <div
                            key={`${cta.banco}-${idx}`}
                            className="caja-datos-banco"
                            style={{
                              margin: 0,
                              fontSize: '0.8rem',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '8px',
                            }}
                          >
                            <div>
                              <strong style={{ display: 'block', color: '#0F172A' }}>
                                {cta.banco}
                              </strong>
                              <span>
                                {cta.tipoCuenta} <strong>{cta.numeroCuenta}</strong>
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => void copiarTexto(`cta-${idx}`, cta.numeroCuenta)}
                              title={`Copiar cuenta ${cta.banco}`}
                              aria-label="Copiar Cuenta"
                              style={{
                                border: '1px solid #CBD5E1',
                                background: '#FFFFFF',
                                borderRadius: '6px',
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              {datoCopiado === `cta-${idx}` ? (
                                <Check size={12} />
                              ) : (
                                <Copy size={12} />
                              )}
                              <span>{datoCopiado === `cta-${idx}` ? 'Copiado' : 'Copiar'}</span>
                            </button>
                          </div>
                        ))}
                      </div>

                      {transf.qrDeunaUrl && (
                        <div
                          style={{
                            background: '#3B2045',
                            borderRadius: '12px',
                            padding: '10px',
                            textAlign: 'center',
                            color: '#FFFFFF',
                          }}
                        >
                          <div
                            style={{
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              marginBottom: '6px',
                              letterSpacing: '0.02em',
                            }}
                          >
                            Código QR DeUna
                          </div>
                          <img
                            src={transf.qrDeunaUrl}
                            alt="Código QR DeUna Tinkay"
                            style={{
                              width: '100%',
                              maxWidth: '175px',
                              borderRadius: '8px',
                              display: 'block',
                              margin: '0 auto',
                              background: '#FFFFFF',
                            }}
                          />
                          <small style={{ display: 'block', marginTop: '6px', fontSize: '0.7rem', opacity: 0.92 }}>
                            Escanea desde tu app bancaria o DeUna
                          </small>
                        </div>
                      )}
                    </div>

                    {/* Subida obligatoria de comprobante (imagen o PDF) */}
                    <div
                      style={{
                        padding: '12px',
                        borderRadius: '10px',
                        background: comprobanteSubido ? '#ECFDF5' : '#FFFFFF',
                        border: comprobanteSubido
                          ? '1.5px solid #10B981'
                          : '1.5px dashed #94A3B8',
                      }}
                    >
                      <div
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: '#0F172A',
                          marginBottom: '6px',
                        }}
                      >
                        Adjuntar Comprobante de Pago (Imagen o PDF) *
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <label
                          title="Seleccionar imagen o PDF del comprobante bancario"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 14px',
                            borderRadius: '8px',
                            background: '#2D4734',
                            color: '#FFFFFF',
                            fontSize: '0.79rem',
                            fontWeight: 700,
                            cursor: subiendoComprobante ? 'wait' : 'pointer',
                          }}
                        >
                          {subiendoComprobante ? (
                            <Loader2 size={15} />
                          ) : (
                            <Upload size={15} />
                          )}
                          <span>
                            {subiendoComprobante
                              ? 'Subiendo...'
                              : comprobanteSubido
                              ? 'Cambiar Archivo'
                              : 'Subir Comprobante'}
                          </span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            disabled={subiendoComprobante}
                            onChange={handleSubirArchivoComprobante}
                            style={{ display: 'none' }}
                          />
                        </label>

                        {comprobanteSubido && (
                          <span
                            style={{
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              color: '#065F46',
                            }}
                          >
                            ✓ {comprobanteSubido.nombreArchivo}
                          </span>
                        )}
                      </div>

                      {comprobanteSubido?.mimeType.startsWith('image/') && (
                        <img
                          src={comprobanteSubido.url}
                          alt="Vista previa del comprobante"
                          style={{
                            marginTop: '8px',
                            maxHeight: '110px',
                            borderRadius: '8px',
                            border: '1px solid #A7F3D0',
                          }}
                        />
                      )}
                    </div>

                    {/* Opción directa para escribir al WhatsApp de la tienda y adjuntar el comprobante */}
                    <a
                      href={urlWhatsappComprobantePrevio}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Escribir a nuestro WhatsApp (${configCheckoutLocal.whatsappTienda}) y adjuntar el comprobante`}
                      aria-label="WhatsApp Comprobante"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px',
                        padding: '9px 14px',
                        borderRadius: '9px',
                        border: '1.5px solid #16A34A',
                        background: '#F0FDF4',
                        color: '#15803D',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        textDecoration: 'none',
                      }}
                    >
                      <MessageCircle size={16} />
                      <span>Enviar por WhatsApp ({configCheckoutLocal.whatsappTienda})</span>
                    </a>
                  </div>
                )}

                  {errorPago && (
                    <div
                      style={{
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        color: '#B91C1C',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        fontSize: '0.82rem',
                      }}
                    >
                      {errorPago}
                    </div>
                  )}

                  {(metodoPago === 'transferencia' || (metodoPago === 'plux' && linkUnicoTarjetaActivo)) && (
                    <button
                      type="submit"
                      disabled={subiendoComprobante}
                      className="btn btn-primario btn-confirmar-pago-grande"
                      title={`Confirmar pedido con comprobante adjunto ($${totalPagar.toFixed(2)} USD)`}
                      aria-label="Confirmar Pedido"
                    >
                      <span>Confirmar Pedido (${totalPagar.toFixed(2)})</span>
                    </button>
                  )}

                  <div className="checkout-nav-pasos">
                    <button
                      type="button"
                      onClick={() => irAlPaso(3)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        border: '1px solid var(--linea)',
                        background: '#FFFFFF',
                        color: 'var(--tinta)',
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      <ChevronLeft size={15} />
                      <span>Atrás</span>
                    </button>
                  </div>
                </div>
              )}
                </>
              )}
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
