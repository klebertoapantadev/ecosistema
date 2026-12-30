"use client";

import { SeccionFacturaPedidoSri } from "./SeccionFacturaPedidoSri";
import { ModalConfirmarPagoComprobante } from "./ModalConfirmarPagoComprobante";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SelectConBuscador } from "@eco/datagrid";
import {
  AlertTriangle,
  Calendar,
  Check,
  Copy,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flower2,
  History,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  Plus,
  Printer,
  Save,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { obtenerCatalogoProductosAction, type ProductoCatalogo } from "../acciones";
import { ModalGaleriaMedios } from "./ModalGaleriaMedios";
import { ModalZoomImagen } from "./ModalZoomImagen";
import { subirImagenClienteOAccion } from "../utils/clienteStorage";
import type {
  DesgloseValoresPedido,
  HistorialCambioPedido,
  PedidoTiendaRegistrado,
} from "../acciones-logistica";
import {
  guardarEdicionPedidoYTarjetaAction,
  obtenerDetalleCompletoPedidoAction,
} from "../acciones-operaciones-taller";
import {
  clasificarSectorReparto,
  crearConfiguracionLogisticaPorDefecto,
  extraerCoordenadasDeTexto,
  resolverHorariosRepartoParaFecha,
  type ConfiguracionLogisticaNegocio,
  type SectorRepartoLogistica,
} from "../logistica";
import {
  CLASIFICACIONES_OPERATIVAS_PEDIDO,
  OPCIONES_SALA_EXEQUIALES,
  RANGOS_HORARIO_ENTREGA_TIENDA,
  construirFichaTextoPedidoWhatsApp,
  construirValoresHorarioGuardar,
  esNombreFallecidoPendiente,
  formatearFechaHoraCabeceraPedido,
  formatearHorarioEntregaOrden,
  inferirClasificacionPedido,
  resolverEstadoInicialHorario,
  resolverEstadoPagoPedido,
  validarRangoPersonalizadoHorario,
  type ClasificacionOperativaPedido,
  type ModoSelectorHorarioEntrega,
} from "../operaciones-taller";
import { InsigniaClasificacionPedido } from "./InsigniaClasificacionPedido";
import { SelectorHorarioEntregaPedido } from "./SelectorHorarioEntregaPedido";

export interface PropsModalDetallePedidoCompleto {
  negocio: string;
  pedido: PedidoTiendaRegistrado;
  modoInicial?: "ver" | "editar";
  esSoloTaller?: boolean;
  sectoresReparto: SectorRepartoLogistica[];
  configLogistica?: ConfiguracionLogisticaNegocio | null;
  onCerrar: () => void;
  onGuardado: () => Promise<void> | void;
  onAbrirTarjeta?: (pedido: PedidoTiendaRegistrado) => void;
  onAbrirEvidencia?: (pedido: PedidoTiendaRegistrado) => void;
  onEliminar?: (pedido: PedidoTiendaRegistrado) => void;
  /**
   * Factura electrónica bajo demanda (Tinkay): muestra la sección «Factura electrónica»
   * con el botón «Facturar pedido» (Flores Naturales, IVA 0 %, por el total). Default false.
   */
  facturacionBajoDemanda?: boolean;
}

const estiloSeccion: React.CSSProperties = {
  background: "var(--cf-f8f7f4, #F8F7F4)",
  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
  borderRadius: "12px",
  padding: "13px 15px",
  display: "flex",
  flexDirection: "column",
  gap: "10px",
};

const estiloTituloSeccion: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  fontSize: "0.84rem",
  fontWeight: 800,
  color: "var(--ct-1f1c19, #1F1C19)",
  paddingBottom: "6px",
  borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
};

const estiloLabel: React.CSSProperties = {
  display: "block",
  fontSize: "0.73rem",
  fontWeight: 700,
  color: "var(--ct-57524c, #57524C)",
  marginBottom: "3px",
};

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "7px 10px",
  borderRadius: "8px",
  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
  background: "var(--cf-ffffff, #FFFFFF)",
  color: "var(--ct-1f1c19, #1F1C19)",
  fontSize: "0.81rem",
  boxSizing: "border-box",
};

const estiloDatoEtiqueta: React.CSSProperties = {
  fontSize: "0.7rem",
  fontWeight: 700,
  color: "var(--ct-847d74, #847D74)",
  textTransform: "uppercase",
  letterSpacing: "0.02em",
};

const estiloDatoValor: React.CSSProperties = {
  fontSize: "0.82rem",
  color: "var(--ct-1f1c19, #1F1C19)",
  fontWeight: 600,
  lineHeight: 1.4,
  wordBreak: "break-word",
};

function formatearFechaHoraEc(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  try {
    return d.toLocaleString("es-EC", {
      timeZone: "America/Guayaquil",
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return d.toLocaleString();
  }
}

function numeroATextoInput(n?: number | null): string {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return "";
  return Number(n).toFixed(2);
}

function textoANumeroOpt(t: string): number | null {
  const limpio = t.trim().replace(",", ".");
  if (!limpio) return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : null;
}

export function ModalDetallePedidoCompleto({
  negocio,
  pedido,
  modoInicial = "ver",
  esSoloTaller = false,
  sectoresReparto,
  configLogistica = null,
  onCerrar,
  onGuardado,
  onAbrirTarjeta,
  onAbrirEvidencia,
  onEliminar,
  facturacionBajoDemanda = false,
}: PropsModalDetallePedidoCompleto) {
  const [modo, setModo] = useState<"ver" | "editar">(modoInicial);
  const [cargandoDetalle, setCargandoDetalle] = useState<boolean>(true);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exitoMsg, setExitoMsg] = useState<string | null>(null);
  const [confirmandoPago, setConfirmandoPago] = useState<boolean>(false);
  const [pagoConfirmadoLocal, setPagoConfirmadoLocal] = useState<boolean>(false);
  const pagoPendiente =
    !pagoConfirmadoLocal &&
    resolverEstadoPagoPedido({
      estadoPago: pedido.estadoPago,
      estadoOrden: pedido.estado,
      metodoPago: pedido.metodoPago,
      esExequiales: false,
      tieneRespuestaPlux: Boolean(pedido.respuestaPlux),
      tieneComprobante: Boolean(pedido.comprobanteTransferencia?.url),
    }).codigo === "PAGO_PENDIENTE";
  const [copiadoLink, setCopiadoLink] = useState<boolean>(false);

  const clasifInicial = useMemo<ClasificacionOperativaPedido>(() => {
    return inferirClasificacionPedido({
      clasificacionExplicita: pedido.clasificacionPedido,
      origenTipo: pedido.tipoOrigen,
      retiroEnLocal: pedido.logistica.retiroEnLocal,
      salaServicio: pedido.exequiales?.salaServicio ?? pedido.salaServicio ?? null,
      productoResumen: pedido.items.map((it) => it.descripcion).join(" "),
      ubicacionEntrega: pedido.logistica.direccion,
      metodoPago: pedido.metodoPago,
      tarjetaTipo: pedido.tarjeta?.tipo,
      tieneEvento: Boolean(pedido.evento),
      items: pedido.items.map((it) => ({ descripcion: it.descripcion, sku: it.varianteNombre })),
    });
  }, [pedido]);

  const primerDed = pedido.items.find((it) => it.dedicatoria?.mensaje)?.dedicatoria;
  const esExeqIni = clasifInicial === "EXEQUIALES";
  const destIniRaw = pedido.exequiales?.nombreFallecido || pedido.logistica.destinatarioNombre || "";
  const horarioIni = resolverEstadoInicialHorario({
    franjaHoraria: pedido.logistica.franjaHoraria,
    horaEspecifica: pedido.logistica.horaExacta || pedido.exequiales?.horaServicio || null,
    esExequiales: esExeqIni,
  });

  // Valores iniciales de campos
  const [clasificacionPedido, setClasificacionPedido] =
    useState<ClasificacionOperativaPedido>(clasifInicial);
  type ItemEditablePedido = {
    descripcion: string;
    varianteNombre?: string;
    cantidad: number;
    precioUnitario: number;
    totalLinea: number;
    imagen?: string;
    sku?: string;
    productoId?: string;
    varianteId?: string;
  };
  const [itemsEditables, setItemsEditables] = useState<ItemEditablePedido[]>(() => {
    if (Array.isArray(pedido.items) && pedido.items.length > 0) {
      return pedido.items.map((it) => {
        const cant = Math.max(1, Math.round(Number(it.cantidad || 1)));
        const pUnit = Number.isFinite(Number(it.precioUnitario)) ? Number(it.precioUnitario) : 0;
        const tot = Number.isFinite(Number(it.totalLinea))
          ? Number(it.totalLinea)
          : Number((pUnit * cant).toFixed(2));
        return {
          descripcion: String(it.descripcion || "").trim() || "Arreglo floral",
          varianteNombre: it.varianteNombre || undefined,
          cantidad: cant,
          precioUnitario: pUnit,
          totalLinea: tot,
          imagen: it.imagen || undefined,
        };
      });
    }
    return [
      {
        descripcion: "Arreglo floral",
        cantidad: 1,
        precioUnitario: Number(pedido.subtotal || pedido.total || 0),
        totalLinea: Number(pedido.subtotal || pedido.total || 0),
      },
    ];
  });
  const [catalogoProductos, setCatalogoProductos] = useState<ProductoCatalogo[]>([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState<boolean>(false);
  const [selectorCatalogoValor, setSelectorCatalogoValor] = useState<string>("");
  const [productoResumen, setProductoResumen] = useState<string>(
    pedido.items.map((it) => it.descripcion).join(" + ") || "Arreglo floral"
  );
  const [conversacionId, setConversacionId] = useState<string>(
    pedido.conversacionId || pedido.conversacionWebId || ""
  );
  const [fotoReferenciaUrl, setFotoReferenciaUrl] = useState<string>(
    pedido.fotoReferenciaUrl || pedido.items.find((it) => it.imagen)?.imagen || ""
  );
  const [colores, setColores] = useState<string>(pedido.colores || "");
  const [extras, setExtras] = useState<string>(pedido.extras || "");
  const [observaciones, setObservaciones] = useState<string>(pedido.logistica.referencia || "");

  const [fechaEntrega, setFechaEntrega] = useState<string>(
    (pedido.logistica.fechaEntrega || "").slice(0, 10)
  );
  const [modoHorario, setModoHorario] = useState<ModoSelectorHorarioEntrega>(horarioIni.modo);
  const [horaExacta, setHoraExacta] = useState<string>(horarioIni.horaExacta || "10:30");
  const [retiroEnLocal, setRetiroEnLocal] = useState<boolean>(Boolean(pedido.logistica.retiroEnLocal));
  const [salaServicio, setSalaServicio] = useState<string>(
    pedido.exequiales?.salaServicio ?? pedido.salaServicio ?? ""
  );
  const [sectorReparto, setSectorReparto] = useState<string>(pedido.logistica.sectorReparto || "");
  const [direccionEntrega, setDireccionEntrega] = useState<string>(pedido.logistica.direccion || "");
  const [enlaceMapa, setEnlaceMapa] = useState<string>(pedido.logistica.enlaceMapa || "");
  const [compradorNombre, setCompradorNombre] = useState<string>(
    pedido.exequiales?.quienSolicita || pedido.compradorNombre || ""
  );
  const [compradorTelefono, setCompradorTelefono] = useState<string>(
    pedido.compradorTelefono || ""
  );
  const [destinatarioNombre, setDestinatarioNombre] = useState<string>(
    esExeqIni && esNombreFallecidoPendiente(destIniRaw) ? "" : destIniRaw
  );
  const [destinatarioTelefono, setDestinatarioTelefono] = useState<string>(
    pedido.logistica.destinatarioTelefono || ""
  );
  const [instruccionesEntrega, setInstruccionesEntrega] = useState<string>(
    pedido.logistica.instruccionesEntrega || ""
  );

  const [dedicatoria, setDedicatoria] = useState<string>(
    pedido.tarjeta?.mensaje ?? primerDed?.mensaje ?? ""
  );

  // Desglose económico
  const desgBase = pedido.desgloseValores;
  const costoEnvioIni = desgBase?.costoEnvioUsd ?? pedido.costoEnvio ?? 0;
  const recargoHoraIni = desgBase?.recargoHorarioExactoUsd ?? pedido.recargoHorarioExacto ?? 0;
  const descuentoIni = desgBase?.descuentoUsd ?? pedido.descuento ?? 0;
  const ivaIni = desgBase?.ivaUsd ?? pedido.iva ?? 0;
  const extrasUsdIni = desgBase?.precioExtrasUsd ?? 0;
  const productoUsdIni =
    desgBase?.precioProductoUsd ??
    Math.max(0, Number(((pedido.subtotal || pedido.total) - (pedido.subtotal === pedido.total ? costoEnvioIni + recargoHoraIni : 0)).toFixed(2)));
  const totalUsdIni = desgBase?.totalUsd ?? pedido.total ?? 0;

  const [precioProductoTxt, setPrecioProductoTxt] = useState<string>(numeroATextoInput(productoUsdIni));
  const [precioExtrasTxt, setPrecioExtrasTxt] = useState<string>(numeroATextoInput(extrasUsdIni));
  const [costoEnvioTxt, setCostoEnvioTxt] = useState<string>(numeroATextoInput(costoEnvioIni));
  const [recargoHoraTxt, setRecargoHoraTxt] = useState<string>(numeroATextoInput(recargoHoraIni));
  const [descuentoTxt, setDescuentoTxt] = useState<string>(numeroATextoInput(descuentoIni));
  const [ivaTxt] = useState<string>(numeroATextoInput(ivaIni));
  const [totalTxt, setTotalTxt] = useState<string>(numeroATextoInput(totalUsdIni));
  const [mostrarValorEnTaller, setMostrarValorEnTaller] = useState<boolean>(
    Boolean(pedido.mostrarValorEnTaller)
  );
  const [guardandoVisibilidadValor, setGuardandoVisibilidadValor] = useState<boolean>(false);
  const [fichaCopiada, setFichaCopiada] = useState<boolean>(false);
  const [modalGaleriaFotoRefAbierto, setModalGaleriaFotoRefAbierto] = useState<boolean>(false);
  const [imagenAmpliada, setImagenAmpliada] = useState<{ url: string; titulo: string } | null>(null);
  const [subiendoFotoRef, setSubiendoFotoRef] = useState<boolean>(false);
  const inputFotoRef = useRef<HTMLInputElement | null>(null);

  const [notaCambio, setNotaCambio] = useState<string>("");
  const [historialCambios, setHistorialCambios] = useState<HistorialCambioPedido[]>(
    pedido.historialCambios ?? []
  );

  // Cerrar con Escape
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCerrar]);

  // Cargar detalle fresco (colores, extras, desglose, historial de cambios) desde servidor
  useEffect(() => {
    let cancelado = false;
    setCargandoDetalle(true);
    obtenerDetalleCompletoPedidoAction({
      negocio,
      pedidoId: pedido.id,
      ordenTallerId: pedido.ordenTallerId ?? null,
    })
      .then((res) => {
        if (cancelado || !res.ok) return;
        if (res.conversacionId) setConversacionId(res.conversacionId);
        if (res.fotoReferenciaUrl) setFotoReferenciaUrl(res.fotoReferenciaUrl);
        if (typeof res.mostrarValorEnTaller === "boolean") {
          setMostrarValorEnTaller(res.mostrarValorEnTaller);
        }
        if (res.colores) setColores(res.colores);
        if (res.extras) setExtras(res.extras);
        if (res.sectorReparto) setSectorReparto(res.sectorReparto);
        if (res.destinatarioTelefono) setDestinatarioTelefono(res.destinatarioTelefono);
        if (res.instruccionesEntrega) setInstruccionesEntrega(res.instruccionesEntrega);
        if (res.enlaceMapa && !enlaceMapa) setEnlaceMapa(res.enlaceMapa);
        if (res.desgloseValores) {
          const d: DesgloseValoresPedido = res.desgloseValores;
          if (d.precioProductoUsd != null) setPrecioProductoTxt(numeroATextoInput(d.precioProductoUsd));
          if (d.precioExtrasUsd != null) setPrecioExtrasTxt(numeroATextoInput(d.precioExtrasUsd));
          if (d.costoEnvioUsd != null) setCostoEnvioTxt(numeroATextoInput(d.costoEnvioUsd));
          if (d.recargoHorarioExactoUsd != null) {
            setRecargoHoraTxt(numeroATextoInput(d.recargoHorarioExactoUsd));
          }
          if (d.descuentoUsd != null) setDescuentoTxt(numeroATextoInput(d.descuentoUsd));
          if (d.totalUsd != null) setTotalTxt(numeroATextoInput(d.totalUsd));
        }
        if (Array.isArray(res.historialCambios)) {
          setHistorialCambios(res.historialCambios);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelado) setCargandoDetalle(false);
      });
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [negocio, pedido.id, pedido.ordenTallerId]);

  const esExeq = clasificacionPedido === "EXEQUIALES";

  // Cargar catálogo completo (incluidos productos internos de Exequiales con canales=[]) al editar
  useEffect(() => {
    if (modo !== "editar" || catalogoProductos.length > 0) return;
    let cancelado = false;
    setCargandoCatalogo(true);
    obtenerCatalogoProductosAction(negocio)
      .then((productos) => {
        if (cancelado || !Array.isArray(productos)) return;
        setCatalogoProductos(productos);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelado) setCargandoCatalogo(false);
      });
    return () => {
      cancelado = true;
    };
  }, [modo, negocio, catalogoProductos.length]);

  const opcionesCatalogoPlanas = useMemo(() => {
    const lista: Array<{
      valor: string;
      etiqueta: string;
      descripcion: string;
      varianteNombre?: string;
      precio: number;
      imagen?: string;
      sku?: string;
      productoId: string;
      varianteId: string;
      esExequialesInterno: boolean;
      tipoExequiales?: string;
    }> = [];
    for (const prod of catalogoProductos) {
      if (prod.pro_activo === false) continue;
      const det = (prod.pro_detalle_producto ?? {}) as Record<string, any>;
      const esExeqInt =
        Boolean(det.clasificacion_exequiales) ||
        String(prod.pro_slug || "").startsWith("exequiales-");
      const tipoExeq = typeof det.tipo_exequiales === "string" ? det.tipo_exequiales : undefined;
      const imgProd =
        (typeof det.imagen_url === "string" && det.imagen_url.trim()) ||
        (typeof det.foto_portada === "string" && det.foto_portada.trim()) ||
        (Array.isArray(det.galeria_imagenes) && typeof det.galeria_imagenes[0] === "string"
          ? det.galeria_imagenes[0]
          : undefined);
      const vars = Array.isArray(prod.variantes) ? prod.variantes.filter((v) => v.var_activo !== false) : [];
      if (vars.length === 0) {
        lista.push({
          valor: `pro:${prod.pro_id}`,
          etiqueta: `${prod.pro_nombre}${esExeqInt ? " · Exequiales" : ""}`,
          descripcion: prod.pro_nombre,
          precio: 0,
          imagen: imgProd || undefined,
          productoId: prod.pro_id,
          varianteId: prod.pro_id,
          esExequialesInterno: esExeqInt,
          tipoExequiales: tipoExeq,
        });
        continue;
      }
      for (const v of vars) {
        const vDet = (v.var_detalle_variante ?? {}) as Record<string, any>;
        const imgVar =
          (typeof vDet.imagen_url === "string" && vDet.imagen_url.trim()) ||
          (Array.isArray(vDet.galeria_imagenes) && typeof vDet.galeria_imagenes[0] === "string"
            ? vDet.galeria_imagenes[0]
            : undefined) ||
          imgProd;
        const pvp = Number(v.precio_total ?? v.var_precio ?? 0);
        const nombreVar = String(v.var_nombre || "").trim();
        const descripcion =
          nombreVar && nombreVar.toLowerCase() !== prod.pro_nombre.trim().toLowerCase()
            ? `${prod.pro_nombre} — ${nombreVar}`
            : prod.pro_nombre;
        lista.push({
          valor: `var:${v.var_id}`,
          etiqueta: `${descripcion}${esExeqInt ? " (Exequiales)" : ` · $${pvp.toFixed(2)}`}`,
          descripcion,
          varianteNombre:
            nombreVar && nombreVar.toLowerCase() !== prod.pro_nombre.trim().toLowerCase()
              ? nombreVar
              : v.var_sku || undefined,
          precio: Number.isFinite(pvp) ? Number(pvp.toFixed(2)) : 0,
          imagen: imgVar || undefined,
          sku: v.var_sku || undefined,
          productoId: prod.pro_id,
          varianteId: v.var_id,
          esExequialesInterno: esExeqInt,
          tipoExequiales:
            tipoExeq || (typeof vDet.tipo_exequiales === "string" ? vDet.tipo_exequiales : undefined),
        });
      }
    }
    return lista;
  }, [catalogoProductos]);

  const resumirItemsEditables = (lista: ItemEditablePedido[]): string =>
    lista
      .map((it) => {
        const desc = it.descripcion.trim() || "Arreglo floral";
        return it.cantidad > 1 ? `${it.cantidad}× ${desc}` : desc;
      })
      .join(" + ");

  const actualizarItemsEditables = (
    nuevos: ItemEditablePedido[],
    opciones?: { recalcularPrecios?: boolean; imagenSugerida?: string }
  ) => {
    setItemsEditables(nuevos);
    const resumen = resumirItemsEditables(nuevos);
    if (resumen) setProductoResumen(resumen);
    if (opciones?.imagenSugerida && !fotoReferenciaUrl.trim()) {
      setFotoReferenciaUrl(opciones.imagenSugerida);
    }
    if (opciones?.recalcularPrecios && !esExeq) {
      const sumaProd = Number(
        nuevos.reduce((acc, it) => acc + Number(it.totalLinea || 0), 0).toFixed(2)
      );
      setPrecioProductoTxt(numeroATextoInput(sumaProd));
      const extrasN = textoANumeroOpt(precioExtrasTxt) ?? 0;
      const envioN = retiroEnLocal ? 0 : textoANumeroOpt(costoEnvioTxt) ?? 0;
      const recN = textoANumeroOpt(recargoHoraTxt) ?? 0;
      const descN = textoANumeroOpt(descuentoTxt) ?? 0;
      const ivaN = textoANumeroOpt(ivaTxt) ?? 0;
      const totNuevo = Math.max(0, Number((sumaProd + extrasN + envioN + recN + ivaN - descN).toFixed(2)));
      setTotalTxt(numeroATextoInput(totNuevo));
    }
  };

  const seleccionarProductoExequialesRapido = (tipo: "SET_CONDOLENCIAS" | "CUBRE_COFRE") => {
    const porCatalogo = opcionesCatalogoPlanas.find(
      (op) =>
        op.tipoExequiales === tipo ||
        (tipo === "SET_CONDOLENCIAS"
          ? op.sku === "TNK-EXQ-SET" || /set\s+condolencias/i.test(op.descripcion)
          : op.sku === "TNK-EXQ-COFRE" || /cubre\s+cofre/i.test(op.descripcion))
    );
    const descripcion =
      porCatalogo?.descripcion ||
      (tipo === "SET_CONDOLENCIAS" ? "Set condolencias (3 arreglos)" : "Cubre cofre");
    const cantidadActual = Math.max(1, itemsEditables[0]?.cantidad ?? 1);
    const precioU = porCatalogo?.precio ?? 0;
    const itemNuevo: ItemEditablePedido = {
      descripcion,
      varianteNombre: porCatalogo?.varianteNombre,
      cantidad: cantidadActual,
      precioUnitario: precioU,
      totalLinea: Number((precioU * cantidadActual).toFixed(2)),
      imagen: porCatalogo?.imagen,
      sku: porCatalogo?.sku || (tipo === "SET_CONDOLENCIAS" ? "TNK-EXQ-SET" : "TNK-EXQ-COFRE"),
      productoId: porCatalogo?.productoId,
      varianteId: porCatalogo?.varianteId,
    };
    const resto = itemsEditables.length > 1 ? itemsEditables.slice(1) : [];
    actualizarItemsEditables([itemNuevo, ...resto]);
  };

  const agregarProductoDesdeCatalogo = (valorSeleccionado: string) => {
    if (!valorSeleccionado) return;
    const op = opcionesCatalogoPlanas.find((x) => x.valor === valorSeleccionado);
    setSelectorCatalogoValor("");
    if (!op) return;
    const nuevoItem: ItemEditablePedido = {
      descripcion: op.descripcion,
      varianteNombre: op.varianteNombre,
      cantidad: 1,
      precioUnitario: op.precio,
      totalLinea: op.precio,
      imagen: op.imagen,
      sku: op.sku,
      productoId: op.productoId,
      varianteId: op.varianteId,
    };
    // Si solo había un ítem genérico sin nombre real o se está cambiando en Exequiales con 1 ítem, reemplazar o añadir
    const esPlaceholderUnico =
      itemsEditables.length === 1 &&
      (!itemsEditables[0]?.descripcion.trim() ||
        itemsEditables[0]?.descripcion.trim().toLowerCase() === "arreglo floral");
    const siguientes = esPlaceholderUnico ? [nuevoItem] : [...itemsEditables, nuevoItem];
    actualizarItemsEditables(siguientes, {
      recalcularPrecios: !esExeq,
      imagenSugerida: op.imagen,
    });
  };

  // Sector de reparto efectivo (guardado o detectado por ubicación)
  const sectorEfectivo = useMemo(() => {
    if (retiroEnLocal || esExeq) return null;
    const exp = sectorReparto.trim();
    if (exp) {
      const m = sectoresReparto.find((s) => s.nombre.toLowerCase() === exp.toLowerCase());
      return { nombre: exp, color: m?.color ?? "#2563EB", manual: true };
    }
    const pt =
      typeof pedido.logistica.lat === "number" && typeof pedido.logistica.lng === "number"
        ? { lat: pedido.logistica.lat, lng: pedido.logistica.lng }
        : extraerCoordenadasDeTexto(enlaceMapa);
    const det = clasificarSectorReparto(
      sectoresReparto,
      pt,
      [
        direccionEntrega,
        pedido.logistica.zonaDetectada,
        pedido.logistica.detalleDireccionGeo?.sectorBarrio,
        pedido.logistica.detalleDireccionGeo?.parroquia,
      ]
        .filter(Boolean)
        .join(" ")
    );
    return det ? { nombre: det.nombre, color: det.color, manual: false } : null;
  }, [
    retiroEnLocal,
    esExeq,
    sectorReparto,
    sectoresReparto,
    pedido.logistica.lat,
    pedido.logistica.lng,
    pedido.logistica.zonaDetectada,
    pedido.logistica.detalleDireccionGeo,
    enlaceMapa,
    direccionEntrega,
  ]);

  const coordsMapa = useMemo(() => {
    if (typeof pedido.logistica.lat === "number" && typeof pedido.logistica.lng === "number") {
      return { lat: pedido.logistica.lat, lng: pedido.logistica.lng };
    }
    return extraerCoordenadasDeTexto(enlaceMapa);
  }, [pedido.logistica.lat, pedido.logistica.lng, enlaceMapa]);

  const urlGoogleMaps = useMemo(() => {
    const raw = enlaceMapa.trim();
    if (/^https?:\/\//i.test(raw)) return raw;
    if (coordsMapa) return `https://www.google.com/maps?q=${coordsMapa.lat},${coordsMapa.lng}`;
    if (direccionEntrega.trim()) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${direccionEntrega.trim()}, Quito`)}`;
    }
    return "";
  }, [enlaceMapa, coordsMapa, direccionEntrega]);

  const urlWaze = useMemo(() => {
    if (coordsMapa) {
      return `https://waze.com/ul?ll=${coordsMapa.lat},${coordsMapa.lng}&navigate=yes`;
    }
    if (direccionEntrega.trim()) {
      return `https://waze.com/ul?q=${encodeURIComponent(`${direccionEntrega.trim()}, Quito`)}&navigate=yes`;
    }
    return "";
  }, [coordsMapa, direccionEntrega]);

  const recalcularTotal = () => {
    const prod = textoANumeroOpt(precioProductoTxt) ?? 0;
    const ext = textoANumeroOpt(precioExtrasTxt) ?? 0;
    const env = retiroEnLocal ? 0 : (textoANumeroOpt(costoEnvioTxt) ?? 0);
    const rec = textoANumeroOpt(recargoHoraTxt) ?? 0;
    const iva = textoANumeroOpt(ivaTxt) ?? 0;
    const desc = textoANumeroOpt(descuentoTxt) ?? 0;
    const suma = Math.max(0, prod + ext + env + rec + iva - desc);
    setTotalTxt(suma.toFixed(2));
  };

  const handleGuardar = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setExitoMsg(null);

    if (esExeq && esNombreFallecidoPendiente(destinatarioNombre)) {
      setErrorMsg("En pedidos de Exequiales, el nombre de la Persona Fallecida es obligatorio.");
      return;
    }
    const cfgHorario = configLogistica ?? crearConfiguracionLogisticaPorDefecto(negocio);
    const resHorarioFecha = resolverHorariosRepartoParaFecha(cfgHorario, fechaEntrega, undefined, {
      omitirFiltroHoraActual: true,
    });
    if (modoHorario === "HORA_EXACTA") {
      if (resHorarioFecha.esFechaEspecial && !resHorarioFecha.permitirHoraExacta) {
        setErrorMsg(
          `En ${resHorarioFecha.nombreFechaEspecial || "esta fecha especial"} solo se permiten los rangos habilitados (sin rango personalizado).`
        );
        return;
      }
      const valRango = validarRangoPersonalizadoHorario(horaExacta);
      if (!valRango.ok) {
        setErrorMsg(valRango.error);
        return;
      }
    }

    const horarioFinal = construirValoresHorarioGuardar(modoHorario, horaExacta, { esExequiales: esExeq });
    setGuardando(true);
    try {
      const res = await guardarEdicionPedidoYTarjetaAction({
        negocio,
        pedidoId: pedido.id,
        ordenTallerId: pedido.ordenTallerId ?? null,
        entregaId: pedido.entregaId ?? pedido.evidenciaEntrega?.entregaId ?? null,
        clasificacionPedido,
        compradorNombre: compradorNombre.trim(),
        compradorTelefono: esExeq ? "" : compradorTelefono.trim(),
        destinatarioNombre: destinatarioNombre.trim(),
        destinatarioTelefono: esExeq ? "" : destinatarioTelefono.trim(),
        instruccionesEntrega: esExeq ? "" : instruccionesEntrega.trim(),
        direccionEntrega: esExeq ? "Exequiales" : retiroEnLocal ? "Retiro en Tienda" : direccionEntrega.trim(),
        sectorReparto: esExeq || retiroEnLocal ? "" : sectorReparto.trim(),
        enlaceMapa: esExeq ? "" : enlaceMapa.trim(),
        retiroEnLocal: esExeq ? false : retiroEnLocal,
        salaServicio: esExeq ? salaServicio || null : null,
        fechaEntrega,
        franjaHoraria: horarioFinal.franjaHoraria,
        horaEspecifica: horarioFinal.horaEspecifica,
        productoResumen: productoResumen.trim() || resumirItemsEditables(itemsEditables),
        items: itemsEditables.map((it) => ({
          descripcion: it.descripcion.trim() || "Arreglo floral",
          varianteNombre: it.varianteNombre ?? null,
          cantidad: Math.max(1, Math.round(Number(it.cantidad || 1))),
          precioUnitario: Number.isFinite(Number(it.precioUnitario)) ? Number(it.precioUnitario) : 0,
          totalLinea: Number.isFinite(Number(it.totalLinea))
            ? Number(it.totalLinea)
            : Number((Number(it.precioUnitario || 0) * Math.max(1, Number(it.cantidad || 1))).toFixed(2)),
          imagenUrl: it.imagen ?? null,
          sku: it.sku ?? null,
          productoId: it.productoId ?? null,
          varianteId: it.varianteId ?? null,
        })),
        fotoReferenciaUrl: fotoReferenciaUrl.trim(),
        colores: colores.trim(),
        extras: extras.trim(),
        observaciones: observaciones.trim(),
        dedicatoria: esExeq ? "" : dedicatoria.trim(),
        tarjetaTipo: clasificacionPedido === "CONDOLENCIAS" ? "CONDOLENCIAS_PLANA" : undefined,
        precioProductoUsd: textoANumeroOpt(precioProductoTxt),
        precioExtrasUsd: textoANumeroOpt(precioExtrasTxt),
        costoEnvioUsd: retiroEnLocal ? 0 : textoANumeroOpt(costoEnvioTxt),
        recargoHorarioExactoUsd: textoANumeroOpt(recargoHoraTxt),
        descuentoUsd: textoANumeroOpt(descuentoTxt),
        ivaUsd: textoANumeroOpt(ivaTxt),
        totalUsd: textoANumeroOpt(totalTxt),
        mostrarValorEnTaller,
        notaCambio: notaCambio.trim() || undefined,
      });

      if (!res.ok) {
        setErrorMsg(res.error || "No se pudo guardar los cambios del pedido.");
        return;
      }

      if (Array.isArray(res.historialCambios)) {
        setHistorialCambios(res.historialCambios);
      }
      setNotaCambio("");
      setExitoMsg("Cambios guardados y registrados en el historial del pedido.");
      setModo("ver");
      await onGuardado();
    } finally {
      setGuardando(false);
    }
  };

  const copiarEnlaceEditarTarjeta = async () => {
    const tokEd = pedido.tarjeta?.tokenEdicion || pedido.tarjeta?.metadata?.token_edicion;
    if (!tokEd || typeof window === "undefined") return;
    const url = `${window.location.origin}/tarjeta-editar/${encodeURIComponent(tokEd)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiadoLink(true);
      setTimeout(() => setCopiadoLink(false), 2000);
    } catch {
      // Ignorar si clipboard bloqueado
    }
  };

  const horarioGuardadoPreview = construirValoresHorarioGuardar(modoHorario, horaExacta, { esExequiales: esExeq });
  const horarioLegible = formatearHorarioEntregaOrden({
    franjaHoraria: horarioGuardadoPreview.franjaHoraria,
    horaEspecifica: horarioGuardadoPreview.horaEspecifica,
    esExequiales: esExeq,
  });
  const cabeceraFechaEntrega = formatearFechaHoraCabeceraPedido({
    fechaEntrega,
    franjaHoraria: horarioGuardadoPreview.franjaHoraria,
    horaEspecifica: horarioGuardadoPreview.horaEspecifica,
    esExequiales: esExeq,
  });
  const puedeVerValores = !esSoloTaller || mostrarValorEnTaller;
  const faltaUbicacionMaps =
    !esExeq && !retiroEnLocal && !enlaceMapa.trim() && !coordsMapa;

  const handleAlternarMostrarValorTaller = async () => {
    if (esSoloTaller || guardandoVisibilidadValor) return;
    const nuevoValor = !mostrarValorEnTaller;
    setGuardandoVisibilidadValor(true);
    setErrorMsg(null);
    setExitoMsg(null);
    try {
      const res = await guardarEdicionPedidoYTarjetaAction({
        negocio,
        pedidoId: pedido.id,
        ordenTallerId: pedido.ordenTallerId ?? null,
        entregaId: pedido.entregaId ?? pedido.evidenciaEntrega?.entregaId ?? null,
        mostrarValorEnTaller: nuevoValor,
      });
      if (!res.ok) {
        setErrorMsg(res.error || "No se pudo actualizar la visibilidad del valor para Taller.");
        return;
      }
      setMostrarValorEnTaller(nuevoValor);
      if (Array.isArray(res.historialCambios)) {
        setHistorialCambios(res.historialCambios);
      }
      setExitoMsg(
        nuevoValor
          ? "El Taller ahora puede ver el valor de este pedido."
          : "Valor ocultado para el rol Taller."
      );
      await onGuardado();
    } finally {
      setGuardandoVisibilidadValor(false);
    }
  };

  const aplicarFotoReferenciaEnModal = async (nuevaUrl: string, guardarDirecto: boolean) => {
    const limpia = nuevaUrl.trim();
    setFotoReferenciaUrl(limpia);
    if (!guardarDirecto) return;
    setErrorMsg(null);
    setExitoMsg(null);
    const res = await guardarEdicionPedidoYTarjetaAction({
      negocio,
      pedidoId: pedido.id,
      ordenTallerId: pedido.ordenTallerId ?? null,
      entregaId: pedido.entregaId ?? pedido.evidenciaEntrega?.entregaId ?? null,
      fotoReferenciaUrl: limpia,
    });
    if (!res.ok) {
      setErrorMsg(res.error || "No se pudo guardar la foto de referencia.");
      return;
    }
    if (Array.isArray(res.historialCambios)) {
      setHistorialCambios(res.historialCambios);
    }
    setExitoMsg(
      limpia
        ? "Foto de referencia actualizada y sincronizada al chat."
        : "Foto de referencia eliminada."
    );
    await onGuardado();
  };

  const handleSubirFotoRefArchivoModal = async (archivo: File, guardarDirecto: boolean) => {
    setSubiendoFotoRef(true);
    setErrorMsg(null);
    try {
      const res = await subirImagenClienteOAccion(archivo, negocio, "galeria");
      if (!res.ok || !res.urlPublica) {
        setErrorMsg(res.error || "No se pudo subir la imagen de referencia.");
        return;
      }
      await aplicarFotoReferenciaEnModal(res.urlPublica, guardarDirecto);
    } finally {
      setSubiendoFotoRef(false);
    }
  };

  const handleCopiarFichaPedido = async () => {
    const horarioAct = construirValoresHorarioGuardar(modoHorario, horaExacta, { esExequiales: esExeq });
    const textoFicha = construirFichaTextoPedidoWhatsApp({
      codigoPedido: pedido.codigoOrden,
      fechaEntrega,
      franjaHoraria: horarioAct.franjaHoraria,
      horaEspecifica: horarioAct.horaEspecifica,
      producto: productoResumen,
      colores,
      extras,
      dedicatoria,
      firma: pedido.tarjeta?.de || compradorNombre || null,
      sectorReparto: sectorEfectivo?.nombre || sectorReparto || null,
      sector: pedido.logistica.zonaDetectada || null,
      direccion: direccionEntrega,
      enlaceMapa,
      retiroEnLocal,
      quienRecibe: destinatarioNombre,
      telefonoRecibe: destinatarioTelefono,
      salaServicio: esExeq ? salaServicio : pedido.salaServicio || null,
      compradorNombre,
      compradorTelefono,
      conversacionId: conversacionId || null,
      negocio,
    });
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoFicha);
      } else if (typeof document !== "undefined") {
        const ta = document.createElement("textarea");
        ta.value = textoFicha;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setFichaCopiada(true);
      setTimeout(() => setFichaCopiada(false), 2200);
    } catch {
      setErrorMsg("No se pudo copiar la ficha al portapapeles.");
    }
  };

  const histTarjetaLegacy = Array.isArray(pedido.tarjeta?.metadata?.historial_cambios)
    ? pedido.tarjeta!.metadata!.historial_cambios!
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle del pedido ${pedido.codigoOrden}`}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) onCerrar();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10050,
        background: "rgba(15, 23, 42, 0.56)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "14px",
        overflowY: "auto",
      }}
    >
      <form
        onSubmit={(e) => void handleGuardar(e)}
        style={{
          width: "100%",
          maxWidth: "820px",
          maxHeight: "92vh",
          background: "var(--cf-ffffff, #FFFFFF)",
          borderRadius: "16px",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          boxShadow: "0 24px 54px rgba(15, 23, 42, 0.34)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        {/* CABECERA FIJA */}
        <div
          style={{
            padding: "14px 18px",
            borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
            background: "var(--cf-faf8f5, #FAF8F5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ fontSize: "1.02rem", color: "var(--ct-1f1c19, #1F1C19)" }}>
                {pedido.codigoOrden}
              </strong>
              <InsigniaClasificacionPedido
                clasificacion={clasificacionPedido}
                sufijoTexto={esExeq ? salaServicio || null : null}
                compacto
              />
              {puedeVerValores && (
                <span
                  style={{
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: "var(--cf-f2f6f3, #F2F6F3)",
                    color: "var(--ct-2f4737, #2F4737)",
                    fontSize: "0.72rem",
                    fontWeight: 800,
                  }}
                >
                  {esExeq ? "Convenio IESS" : `$${(textoANumeroOpt(totalTxt) ?? pedido.total).toFixed(2)} USD`}
                </span>
              )}
            </div>
            <span style={{ fontSize: "0.73rem", color: "var(--ct-847d74, #847D74)" }}>
              Registrado: {formatearFechaHoraEc(pedido.creadoEn)}
              {pedido.creadoPor?.nombre ? ` · Por ${pedido.creadoPor.nombre}` : ""}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => void handleCopiarFichaPedido()}
              title="Copiar ficha completa del pedido para WhatsApp o Taller"
              aria-label="Copiar ficha del pedido"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "7px 11px",
                borderRadius: "8px",
                border: `1px solid ${fichaCopiada ? "#86EFAC" : "var(--cb-d8d3c9, #D8D3C9)"}`,
                background: fichaCopiada ? "#DCFCE7" : "var(--cf-ffffff, #FFFFFF)",
                color: fichaCopiada ? "#166534" : "var(--ct-1f1c19, #1F1C19)",
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {fichaCopiada ? <Check size={14} /> : <Copy size={14} />}
              <span>{fichaCopiada ? "Copiada" : "Ficha"}</span>
            </button>
            {conversacionId && (
              <a
                href={`/panel/conversaciones?chat=${encodeURIComponent(conversacionId)}`}
                title="Abrir conversación vinculada en Chats de ventas"
                aria-label="Ver chat"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "7px 11px",
                  borderRadius: "8px",
                  border: "1px solid #1E7E45",
                  background: "#ECFDF3",
                  color: "#14532D",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                <MessageSquare size={14} />
                <span>Ver chat</span>
                <ExternalLink size={12} />
              </a>
            )}
            {modo === "ver" ? (
              <button
                type="button"
                onClick={() => {
                  setExitoMsg(null);
                  setErrorMsg(null);
                  setModo("editar");
                }}
                title="Editar campos del pedido y registrar cambio en el historial"
                aria-label="Editar Pedido"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "1px solid #221E1B",
                  background: "#221E1B",
                  color: "#FFFFFF",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <Edit3 size={14} />
                <span>Editar</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => {
                    setErrorMsg(null);
                    setModo("ver");
                  }}
                  title="Volver a vista de solo lectura"
                  aria-label="Ver Detalle"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "7px 11px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-57524c, #57524C)",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Eye size={14} />
                  <span>Cancelar</span>
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  title="Guardar cambios y registrar en el historial"
                  aria-label="Guardar Cambios"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "7px 13px",
                    borderRadius: "8px",
                    border: "1px solid #2F4737",
                    background: "#2F4737",
                    color: "#FFFFFF",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: guardando ? "wait" : "pointer",
                  }}
                >
                  {guardando ? <Loader2 size={14} /> : <Save size={14} />}
                  <span>Guardar</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onCerrar}
              title="Cerrar ventana (Esc)"
              aria-label="Cerrar"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-57524c, #57524C)",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* CUERPO CON SCROLL */}
        <div
          style={{
            padding: "16px 18px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "14px",
          }}
        >
          {errorMsg && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
                background: "var(--cf-faf2f2, #FAF2F2)",
                border: "1px solid var(--cb-e5caca, #E5CACA)",
                color: "var(--ct-8a2e2e, #8A2E2E)",
                fontSize: "0.8rem",
                fontWeight: 600,
              }}
            >
              {errorMsg}
            </div>
          )}

          {exitoMsg && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "9px",
                background: "var(--cf-f2f6f3, #F2F6F3)",
                border: "1px solid var(--cb-bbf7d0, #BBF7D0)",
                color: "var(--ct-2b4a36, #2B4A36)",
                fontSize: "0.8rem",
                fontWeight: 700,
              }}
            >
              ✅ {exitoMsg}
            </div>
          )}

          {/* ==============================================================
              BLOQUE 1: PRODUCTO Y EXTRAS (con fecha/horario en cabecera)
          ============================================================== */}
          <section style={estiloSeccion}>
            <div style={{ ...estiloTituloSeccion, flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <Flower2 size={15} color="#2F4737" />
                <span>1. Producto y Extras</span>
              </span>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                {cargandoDetalle && (
                  <span style={{ fontSize: "0.7rem", color: "var(--ct-847d74, #847D74)" }}>
                    Sincronizando...
                  </span>
                )}
                <span
                  title={
                    cabeceraFechaEntrega.esHoy
                      ? "Entrega programada para HOY"
                      : cabeceraFechaEntrega.esPasado
                        ? "Fecha de entrega anterior a hoy — verificar"
                        : "Entrega programada para una fecha distinta a hoy"
                  }
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    fontSize: "0.76rem",
                    fontWeight: 800,
                    background: cabeceraFechaEntrega.esHoy
                      ? "#ECFDF3"
                      : cabeceraFechaEntrega.esPasado
                        ? "#FEF2F2"
                        : "#FEF3C7",
                    border: cabeceraFechaEntrega.esHoy
                      ? "1.5px solid #16A34A"
                      : cabeceraFechaEntrega.esPasado
                        ? "1.5px solid #DC2626"
                        : "1.5px solid #D97706",
                    color: cabeceraFechaEntrega.esHoy
                      ? "#14532D"
                      : cabeceraFechaEntrega.esPasado
                        ? "#991B1B"
                        : "#92400E",
                  }}
                >
                  {cabeceraFechaEntrega.esHoy ? (
                    <Calendar size={13} color="#15803D" />
                  ) : (
                    <AlertTriangle
                      size={13}
                      color={cabeceraFechaEntrega.esPasado ? "#DC2626" : "#D97706"}
                    />
                  )}
                  <span>{cabeceraFechaEntrega.texto}</span>
                </span>
              </div>
            </div>

            {modo === "ver" && itemsEditables.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                {itemsEditables.map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "8px 10px",
                      borderRadius: "9px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0 }}>
                      {it.imagen && (
                        <button
                          type="button"
                          onClick={() =>
                            setImagenAmpliada({
                              url: it.imagen!,
                              titulo: `${it.descripcion} · ${pedido.codigoOrden}`,
                            })
                          }
                          title="Ampliar foto del producto"
                          aria-label={`Ampliar foto de ${it.descripcion}`}
                          style={{
                            padding: 0,
                            border: "none",
                            background: "transparent",
                            cursor: "zoom-in",
                            flexShrink: 0,
                            display: "block",
                          }}
                        >
                          <img
                            src={it.imagen}
                            alt={it.descripcion}
                            style={{
                              width: "42px",
                              height: "42px",
                              objectFit: "cover",
                              borderRadius: "7px",
                              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                              display: "block",
                            }}
                          />
                        </button>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--ct-1f1c19, #1F1C19)" }}>
                          {it.cantidad}× {it.descripcion}
                        </div>
                        {it.varianteNombre && (
                          <div style={{ fontSize: "0.72rem", color: "var(--ct-847d74, #847D74)" }}>
                            Variante / SKU: {it.varianteNombre}
                          </div>
                        )}
                      </div>
                    </div>
                    {puedeVerValores && (
                      <div style={{ fontSize: "0.8rem", fontWeight: 800, color: "var(--ct-1f1c19, #1F1C19)", whiteSpace: "nowrap" }}>
                        ${Number(it.totalLinea || it.precioUnitario * it.cantidad || 0).toFixed(2)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <input
              ref={inputFotoRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => {
                const archivo = e.target.files?.[0];
                e.target.value = "";
                if (archivo) void handleSubirFotoRefArchivoModal(archivo, modo === "ver");
              }}
            />

            {modo === "ver" ? (
              <>
                {(fotoReferenciaUrl || !esSoloTaller) && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "9px 11px",
                      borderRadius: "10px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      flexWrap: "wrap",
                    }}
                  >
                    {fotoReferenciaUrl ? (
                      <button
                        type="button"
                        onClick={() =>
                          setImagenAmpliada({
                            url: fotoReferenciaUrl,
                            titulo: `Foto de referencia · ${pedido.codigoOrden}`,
                          })
                        }
                        title="Ampliar foto de referencia"
                        aria-label="Ampliar foto de referencia"
                        style={{
                          flexShrink: 0,
                          display: "block",
                          padding: 0,
                          border: "none",
                          background: "transparent",
                          cursor: "zoom-in",
                        }}
                      >
                        <img
                          src={fotoReferenciaUrl}
                          alt={`Foto de referencia ${pedido.codigoOrden}`}
                          style={{
                            width: "68px",
                            height: "68px",
                            objectFit: "cover",
                            borderRadius: "8px",
                            border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                            display: "block",
                          }}
                        />
                      </button>
                    ) : (
                      <div
                        style={{
                          width: "56px",
                          height: "56px",
                          borderRadius: "8px",
                          border: "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                          background: "var(--cf-faf8f5, #FAF8F5)",
                          color: "var(--ct-847d74, #847D74)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <ImageIcon size={20} />
                      </div>
                    )}
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px", minWidth: 0, flex: 1 }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          color: "var(--ct-2f4737, #2F4737)",
                        }}
                      >
                        <ImageIcon size={13} />
                        <span>Foto de referencia para Taller</span>
                      </span>
                      <span style={{ fontSize: "0.72rem", color: "var(--ct-57524c, #57524C)" }}>
                        {fotoReferenciaUrl
                          ? "Visible también en la pantalla del Taller para elaborar el arreglo según la referencia elegida."
                          : "Sin foto de referencia aún. Sube una imagen o selecciónala de la galería."}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap", marginTop: "2px" }}>
                        {fotoReferenciaUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setImagenAmpliada({
                                url: fotoReferenciaUrl,
                                titulo: `Foto de referencia · ${pedido.codigoOrden}`,
                              })
                            }
                            title="Ampliar foto de referencia"
                            aria-label="Ampliar foto"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "4px 9px",
                              borderRadius: "7px",
                              border: "1px solid #BFDBFE",
                              background: "#EFF6FF",
                              color: "#1D4ED8",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              cursor: "zoom-in",
                            }}
                          >
                            <span>Ampliar</span>
                          </button>
                        )}
                        {!esSoloTaller && (
                          <>
                            <button
                              type="button"
                              disabled={subiendoFotoRef}
                              onClick={() => inputFotoRef.current?.click()}
                              title="Subir nueva foto de referencia"
                              aria-label="Subir foto"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 9px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-1f1c19, #1F1C19)",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                cursor: subiendoFotoRef ? "wait" : "pointer",
                              }}
                            >
                              {subiendoFotoRef ? (
                                <Loader2 size={12} style={{ animation: "spin 1s linear infinite" }} />
                              ) : (
                                <Upload size={12} />
                              )}
                              <span>{subiendoFotoRef ? "Subiendo…" : "Subir"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={subiendoFotoRef}
                              onClick={() => setModalGaleriaFotoRefAbierto(true)}
                              title="Elegir foto de referencia desde la galería"
                              aria-label="Elegir de galería"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "4px 9px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-c6dec9, #C6DEC9)",
                                background: "var(--cf-eaf3ed, #EAF3ED)",
                                color: "var(--ct-1f352c, #1F352C)",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              <ImageIcon size={12} />
                              <span>Galería</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
                    gap: "10px",
                  }}
                >
                  <div>
                    <div style={estiloDatoEtiqueta}>Resumen Producto</div>
                    <div style={estiloDatoValor}>{productoResumen || "—"}</div>
                  </div>
                  <div>
                    <div style={estiloDatoEtiqueta}>Colores / Estilo</div>
                    <div style={estiloDatoValor}>{colores || "Sin especificar"}</div>
                  </div>
                  <div>
                    <div style={estiloDatoEtiqueta}>Extras / Complementos</div>
                    <div style={estiloDatoValor}>{extras || "Sin extras"}</div>
                  </div>
                  <div>
                    <div style={estiloDatoEtiqueta}>Notas para Taller</div>
                    <div style={estiloDatoValor}>{observaciones || "—"}</div>
                  </div>
                </div>
              </>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
                  gap: "10px",
                }}
              >
                {esExeq && (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      background: "#F5F3FF",
                      border: "1px solid #DDD6FE",
                      display: "flex",
                      flexDirection: "column",
                      gap: "7px",
                    }}
                  >
                    <span style={{ fontSize: "0.73rem", fontWeight: 800, color: "#4C1D95" }}>
                      Tipo de arreglo Exequiales (Convenio)
                    </span>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                      {(() => {
                        const actualDesc = (itemsEditables[0]?.descripcion || productoResumen || "").toLowerCase();
                        const esSet =
                          actualDesc.includes("set") ||
                          itemsEditables[0]?.sku === "TNK-EXQ-SET" ||
                          !actualDesc.includes("cofre");
                        const esCofre =
                          actualDesc.includes("cofre") || itemsEditables[0]?.sku === "TNK-EXQ-COFRE";
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => seleccionarProductoExequialesRapido("SET_CONDOLENCIAS")}
                              aria-pressed={esSet && !esCofre}
                              style={{
                                padding: "8px 10px",
                                borderRadius: "9px",
                                border:
                                  esSet && !esCofre ? "2px solid #5B21B6" : "1px solid #D5CFC4",
                                background: esSet && !esCofre ? "#EDE9FE" : "#FFFFFF",
                                color: esSet && !esCofre ? "#4C1D95" : "#3A3530",
                                fontSize: "0.78rem",
                                fontWeight: 800,
                                cursor: "pointer",
                                textAlign: "center",
                              }}
                            >
                              Set condolencias (3 arreglos)
                            </button>
                            <button
                              type="button"
                              onClick={() => seleccionarProductoExequialesRapido("CUBRE_COFRE")}
                              aria-pressed={esCofre}
                              style={{
                                padding: "8px 10px",
                                borderRadius: "9px",
                                border: esCofre ? "2px solid #5B21B6" : "1px solid #D5CFC4",
                                background: esCofre ? "#EDE9FE" : "#FFFFFF",
                                color: esCofre ? "#4C1D95" : "#3A3530",
                                fontSize: "0.78rem",
                                fontWeight: 800,
                                cursor: "pointer",
                                textAlign: "center",
                              }}
                            >
                              Cubre cofre
                            </button>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )}

                <div
                  style={{
                    gridColumn: "1 / -1",
                    display: "flex",
                    flexDirection: "column",
                    gap: "7px",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--ct-1f1c19, #1F1C19)" }}>
                      Productos del pedido ({itemsEditables.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        actualizarItemsEditables([
                          ...itemsEditables,
                          {
                            descripcion: "",
                            cantidad: 1,
                            precioUnitario: 0,
                            totalLinea: 0,
                          },
                        ])
                      }
                      title="Agregar un producto escrito a mano"
                      aria-label="Agregar ítem manual"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "4px 9px",
                        borderRadius: "7px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-f8f7f4, #F8F7F4)",
                        color: "var(--ct-3a3530, #3A3530)",
                        fontSize: "0.71rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Plus size={12} />
                      <span>Ítem manual</span>
                    </button>
                  </div>

                  {itemsEditables.map((it, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "62px minmax(140px, 1fr) 88px auto",
                        gap: "6px",
                        alignItems: "center",
                      }}
                    >
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={it.cantidad}
                        aria-label={`Cantidad ítem ${idx + 1}`}
                        onChange={(e) => {
                          const cant = Math.max(1, Math.round(Number(e.target.value || 1)));
                          const siguientes = itemsEditables.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  cantidad: cant,
                                  totalLinea: Number((x.precioUnitario * cant).toFixed(2)),
                                }
                              : x
                          );
                          actualizarItemsEditables(siguientes, { recalcularPrecios: !esExeq });
                        }}
                        style={{ ...estiloInput, textAlign: "center", padding: "6px 6px" }}
                      />
                      <input
                        type="text"
                        value={it.descripcion}
                        placeholder="Nombre del producto..."
                        aria-label={`Producto ítem ${idx + 1}`}
                        onChange={(e) => {
                          const desc = e.target.value;
                          const siguientes = itemsEditables.map((x, i) =>
                            i === idx ? { ...x, descripcion: desc } : x
                          );
                          actualizarItemsEditables(siguientes);
                        }}
                        style={{ ...estiloInput, padding: "6px 9px" }}
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={it.precioUnitario}
                        aria-label={`Precio unitario ítem ${idx + 1}`}
                        title="Precio unitario USD"
                        onChange={(e) => {
                          const pU = Math.max(0, Number(e.target.value || 0));
                          const siguientes = itemsEditables.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  precioUnitario: pU,
                                  totalLinea: Number((pU * x.cantidad).toFixed(2)),
                                }
                              : x
                          );
                          actualizarItemsEditables(siguientes, { recalcularPrecios: !esExeq });
                        }}
                        style={{ ...estiloInput, textAlign: "right", padding: "6px 8px" }}
                      />
                      <button
                        type="button"
                        disabled={itemsEditables.length <= 1}
                        onClick={() => {
                          if (itemsEditables.length <= 1) return;
                          const siguientes = itemsEditables.filter((_, i) => i !== idx);
                          actualizarItemsEditables(siguientes, { recalcularPrecios: !esExeq });
                        }}
                        title="Quitar producto"
                        aria-label={`Quitar ítem ${idx + 1}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: "30px",
                          height: "30px",
                          borderRadius: "7px",
                          border: "1px solid var(--cb-e5caca, #E5CACA)",
                          background: itemsEditables.length <= 1 ? "#F5F5F4" : "#FAF2F2",
                          color: itemsEditables.length <= 1 ? "#A8A29E" : "#8A2E2E",
                          cursor: itemsEditables.length <= 1 ? "not-allowed" : "pointer",
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}

                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", paddingTop: "2px" }}>
                    <div style={{ flex: "1 1 240px" }}>
                      <SelectConBuscador
                        value={selectorCatalogoValor}
                        disabled={cargandoCatalogo}
                        onChange={(e) => agregarProductoDesdeCatalogo(e.target.value)}
                        aria-label="Agregar producto del catálogo"
                        style={estiloInput}
                      >
                        <option value="">
                          {cargandoCatalogo
                            ? "Cargando catálogo de productos…"
                            : "+ Agregar producto del catálogo…"}
                        </option>
                        {opcionesCatalogoPlanas.map((op) => (
                          <option key={op.valor} value={op.valor}>
                            {op.etiqueta}
                          </option>
                        ))}
                      </SelectConBuscador>
                    </div>
                  </div>
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={estiloLabel}>Producto / Resumen *</label>
                  <input
                    type="text"
                    required
                    value={productoResumen}
                    onChange={(e) => setProductoResumen(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={estiloLabel}>Foto de Referencia (visible en Taller)</label>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <input
                      type="url"
                      value={fotoReferenciaUrl}
                      onChange={(e) => setFotoReferenciaUrl(e.target.value)}
                      placeholder="https://... o usa Subir / Galería"
                      style={{ ...estiloInput, flex: "1 1 220px" }}
                    />
                    <button
                      type="button"
                      disabled={subiendoFotoRef}
                      onClick={() => inputFotoRef.current?.click()}
                      title="Subir imagen desde tu equipo o celular"
                      aria-label="Subir foto"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "7px 11px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-1f1c19, #1F1C19)",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        cursor: subiendoFotoRef ? "wait" : "pointer",
                      }}
                    >
                      {subiendoFotoRef ? (
                        <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} />
                      ) : (
                        <Upload size={13} />
                      )}
                      <span>{subiendoFotoRef ? "Subiendo…" : "Subir"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={subiendoFotoRef}
                      onClick={() => setModalGaleriaFotoRefAbierto(true)}
                      title="Elegir imagen desde la galería del negocio"
                      aria-label="Elegir de galería"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "7px 11px",
                        borderRadius: "8px",
                        border: "1px solid var(--cb-c6dec9, #C6DEC9)",
                        background: "var(--cf-eaf3ed, #EAF3ED)",
                        color: "var(--ct-1f352c, #1F352C)",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <ImageIcon size={13} />
                      <span>Galería</span>
                    </button>
                    {fotoReferenciaUrl.trim() && (
                      <button
                        type="button"
                        onClick={() =>
                          setImagenAmpliada({
                            url: fotoReferenciaUrl.trim(),
                            titulo: `Foto de referencia · ${pedido.codigoOrden}`,
                          })
                        }
                        title="Ampliar foto de referencia"
                        aria-label="Ampliar foto de referencia"
                        style={{
                          flexShrink: 0,
                          padding: 0,
                          border: "none",
                          background: "transparent",
                          cursor: "zoom-in",
                          display: "block",
                        }}
                      >
                        <img
                          src={fotoReferenciaUrl.trim()}
                          alt="Referencia"
                          style={{
                            width: "36px",
                            height: "36px",
                            objectFit: "cover",
                            borderRadius: "6px",
                            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                            display: "block",
                          }}
                        />
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label style={estiloLabel}>Colores / Combinación</label>
                  <input
                    type="text"
                    value={colores}
                    onChange={(e) => setColores(e.target.value)}
                    placeholder="Ej. Rosas rojas y blancas, papel negro..."
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Extras / Complementos</label>
                  <input
                    type="text"
                    value={extras}
                    onChange={(e) => setExtras(e.target.value)}
                    placeholder="Ej. Ferrero x8, globo, cinta personalizada..."
                    style={estiloInput}
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={estiloLabel}>Notas / Indicaciones para Taller</label>
                  <input
                    type="text"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    placeholder="Observaciones especiales de elaboración"
                    style={estiloInput}
                  />
                </div>
              </div>
            )}
          </section>

          {/* ==============================================================
              BLOQUE 2: TARJETA DEDICATORIA / CONDOLENCIAS
          ============================================================== */}
          {!esExeq && (
            <section style={estiloSeccion}>
              <div style={estiloTituloSeccion}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <FileText size={15} color="#8F6A2E" />
                  <span>
                    2.{" "}
                    {clasificacionPedido === "CONDOLENCIAS"
                      ? "Tarjeta de Condolencias"
                      : "Tarjeta Dedicatoria"}
                  </span>
                </span>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {(pedido.tarjeta?.tokenEdicion || pedido.tarjeta?.metadata?.token_edicion) && (
                    <button
                      type="button"
                      onClick={() => void copiarEnlaceEditarTarjeta()}
                      title="Copiar link para que el cliente revise o edite su tarjeta"
                      aria-label="Copiar Link Tarjeta"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "4px 8px",
                        borderRadius: "7px",
                        border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                        background: "var(--cf-ffffff, #FFFFFF)",
                        color: "var(--ct-221e1b, #221E1B)",
                        fontSize: "0.71rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {copiadoLink ? <Check size={12} color="#2F4737" /> : <Copy size={12} />}
                      <span>{copiadoLink ? "Copiado" : "Link Tarjeta"}</span>
                    </button>
                  )}
                  {onAbrirTarjeta && (
                    <button
                      type="button"
                      onClick={() => onAbrirTarjeta(pedido)}
                      title="Abrir diseñador e impresión de tarjeta"
                      aria-label="Imprimir Tarjeta"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        padding: "4px 8px",
                        borderRadius: "7px",
                        border: "1px solid #8F6A2E",
                        background: "#FAF6EE",
                        color: "#745622",
                        fontSize: "0.71rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Printer size={12} />
                      <span>Diseñar / Imprimir</span>
                    </button>
                  )}
                </div>
              </div>

              {modo === "ver" ? (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "9px",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px",
                  }}
                >
                  <div style={{ fontSize: "0.74rem", color: "var(--ct-847d74, #847D74)" }}>
                    <strong>Para:</strong> {destinatarioNombre || "—"} · <strong>De:</strong>{" "}
                    {compradorNombre || "—"}
                    {Number(pedido.tarjeta?.metadata?.impresiones ?? 0) > 0
                      ? ` · Impresa ${pedido.tarjeta?.metadata?.impresiones}×`
                      : ""}
                  </div>
                  <div
                    style={{
                      fontSize: "0.84rem",
                      color: "var(--ct-1f1c19, #1F1C19)",
                      whiteSpace: "pre-wrap",
                      fontStyle: dedicatoria ? "normal" : "italic",
                    }}
                  >
                    {dedicatoria || "Sin mensaje registrado en la tarjeta todavía."}
                  </div>
                </div>
              ) : (
                <div>
                  <label style={estiloLabel}>Mensaje de la Tarjeta</label>
                  <textarea
                    rows={3}
                    value={dedicatoria}
                    onChange={(e) => setDedicatoria(e.target.value)}
                    placeholder="Escribe el mensaje para la tarjeta impresa y digital"
                    style={estiloInput}
                  />
                </div>
              )}
            </section>
          )}

          {/* ==============================================================
              BLOQUE 3: DATOS DE ENTREGA Y LINKS DE MAPS
          ============================================================== */}
          <section style={estiloSeccion}>
            <div style={{ ...estiloTituloSeccion, flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <MapPin size={15} color="#2563EB" />
                <span>{esExeq ? "2" : "3"}. Datos de Entrega y Mapa</span>
              </span>
              {!retiroEnLocal && !esExeq && (
                sectorEfectivo ? (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "2px 9px",
                      borderRadius: "999px",
                      background: `${sectorEfectivo.color}1C`,
                      border: `1.5px solid ${sectorEfectivo.color}`,
                      color: "var(--ct-1f1c19, #1F1C19)",
                      fontSize: "0.72rem",
                      fontWeight: 800,
                    }}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: "8px",
                        height: "8px",
                        borderRadius: "999px",
                        background: sectorEfectivo.color,
                      }}
                    />
                    <span>Sector: {sectorEfectivo.nombre}</span>
                  </span>
                ) : (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "2px 9px",
                      borderRadius: "999px",
                      background: "#FEF3C7",
                      border: "1px solid #D97706",
                      color: "#92400E",
                      fontSize: "0.71rem",
                      fontWeight: 800,
                    }}
                  >
                    <AlertTriangle size={11} />
                    <span>Sin sector asignado</span>
                  </span>
                )
              )}
            </div>

            {faltaUbicacionMaps && (
              <div
                role="alert"
                style={{
                  padding: "9px 11px",
                  borderRadius: "9px",
                  background: "#FFFBEB",
                  border: "1.5px solid #F59E0B",
                  color: "#92400E",
                  fontSize: "0.77rem",
                  fontWeight: 700,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <AlertTriangle size={15} color="#D97706" style={{ flexShrink: 0 }} />
                  <span>
                    Sin ubicación de Google Maps: falta el enlace o pin GPS para coordinar el
                    reparto.
                  </span>
                </span>
                {modo === "ver" && !esSoloTaller && (
                  <button
                    type="button"
                    onClick={() => setModo("editar")}
                    title="Agregar enlace de Google Maps o sector de reparto"
                    aria-label="Agregar ubicación"
                    style={{
                      padding: "4px 9px",
                      borderRadius: "7px",
                      border: "1px solid #D97706",
                      background: "#FFFFFF",
                      color: "#92400E",
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    Agregar mapa
                  </button>
                )}
              </div>
            )}

            {modo === "ver" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(175px, 100%), 1fr))",
                    gap: "10px",
                  }}
                >
                  <div>
                    <div style={estiloDatoEtiqueta}>Fecha y Horario</div>
                    <div style={estiloDatoValor}>
                      <Calendar size={12} style={{ verticalAlign: "-1px", marginRight: "4px" }} />
                      {fechaEntrega || "Por confirmar"} · {horarioLegible}
                    </div>
                  </div>
                  {!esExeq && (
                    <div>
                      <div style={estiloDatoEtiqueta}>Sector de Reparto</div>
                      <div style={estiloDatoValor}>
                        {retiroEnLocal ? (
                          "Retiro en Tienda"
                        ) : sectorEfectivo ? (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                            }}
                          >
                            <span
                              aria-hidden
                              style={{
                                width: "8px",
                                height: "8px",
                                borderRadius: "999px",
                                background: sectorEfectivo.color,
                                display: "inline-block",
                              }}
                            />
                            <span>{sectorEfectivo.nombre}</span>
                          </span>
                        ) : (
                          <span style={{ color: "#B45309" }}>Por asignar</span>
                        )}
                      </div>
                    </div>
                  )}
                  <div>
                    <div style={estiloDatoEtiqueta}>{esExeq ? "Solicita / Coordinador" : "Comprador"}</div>
                    <div style={estiloDatoValor}>
                      {compradorNombre || "—"}
                      {!esExeq && compradorTelefono ? ` (${compradorTelefono})` : ""}
                    </div>
                  </div>
                  <div>
                    <div style={estiloDatoEtiqueta}>{esExeq ? "Persona Fallecida" : "Quién Recibe"}</div>
                    <div style={estiloDatoValor}>
                      {destinatarioNombre || "—"}
                      {!esExeq && destinatarioTelefono ? ` (${destinatarioTelefono})` : ""}
                    </div>
                  </div>
                  {esExeq && (
                    <div>
                      <div style={estiloDatoEtiqueta}>Sala Exequiales</div>
                      <div style={estiloDatoValor}>{salaServicio || "Por confirmar"}</div>
                    </div>
                  )}
                </div>

                {!esExeq && (
                  <div
                    style={{
                      padding: "10px 12px",
                      borderRadius: "9px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    <div>
                      <div style={estiloDatoEtiqueta}>Dirección de Entrega</div>
                      <div style={estiloDatoValor}>
                        {retiroEnLocal ? "Retiro en Tienda" : direccionEntrega || "Sin dirección"}
                      </div>
                    </div>
                    {instruccionesEntrega && (
                      <div>
                        <div style={estiloDatoEtiqueta}>Referencias / Indicaciones</div>
                        <div style={estiloDatoValor}>{instruccionesEntrega}</div>
                      </div>
                    )}
                    {!retiroEnLocal && !faltaUbicacionMaps && (urlGoogleMaps || urlWaze) && (
                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "2px" }}>
                        {urlGoogleMaps && (
                          <a
                            href={urlGoogleMaps}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "5px 10px",
                              borderRadius: "7px",
                              border: "1px solid #2563EB",
                              background: "#EFF6FF",
                              color: "#1D4ED8",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              textDecoration: "none",
                            }}
                          >
                            <MapPin size={13} />
                            <span>Abrir Google Maps</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                        {urlWaze && (
                          <a
                            href={urlWaze}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                              padding: "5px 10px",
                              borderRadius: "7px",
                              border: "1px solid #0284C7",
                              background: "#F0F9FF",
                              color: "#0369A1",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              textDecoration: "none",
                            }}
                          >
                            <Navigation size={13} />
                            <span>Abrir Waze</span>
                            <ExternalLink size={11} />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {pedido.evidenciaEntrega?.confirmada && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      flexWrap: "wrap",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: "var(--cf-f2f6f3, #F2F6F3)",
                      border: "1px solid var(--cb-bbf7d0, #BBF7D0)",
                      fontSize: "0.76rem",
                      color: "var(--ct-2b4a36, #2B4A36)",
                    }}
                  >
                    <span>
                      ✅ Entregado por <strong>{pedido.evidenciaEntrega.entregadorNombre || "Equipo"}</strong>{" "}
                      ({formatearFechaHoraEc(pedido.evidenciaEntrega.capturadoEn)})
                    </span>
                    {onAbrirEvidencia && pedido.evidenciaEntrega.fotoUrl && (
                      <button
                        type="button"
                        onClick={() => onAbrirEvidencia(pedido)}
                        style={{
                          padding: "4px 9px",
                          borderRadius: "6px",
                          border: "1px solid #2F4737",
                          background: "#FFFFFF",
                          color: "#2F4737",
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Ver Evidencia
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(210px, 100%), 1fr))",
                  gap: "10px",
                }}
              >
                <div>
                  <label style={estiloLabel}>Tipo de Pedido *</label>
                  <SelectConBuscador
                    value={clasificacionPedido}
                    onChange={(e) => setClasificacionPedido(e.target.value as ClasificacionOperativaPedido)}
                    style={estiloInput}
                  >
                    {CLASIFICACIONES_OPERATIVAS_PEDIDO.map((op) => (
                      <option key={op.clave} value={op.clave}>
                        {op.etiqueta}
                      </option>
                    ))}
                  </SelectConBuscador>
                </div>

                <div>
                  <label style={estiloLabel}>Fecha de Entrega *</label>
                  <input
                    type="date"
                    required
                    value={fechaEntrega}
                    onChange={(e) => {
                      const nuevaFecha = e.target.value;
                      setFechaEntrega(nuevaFecha);
                      const cfgH = configLogistica ?? crearConfiguracionLogisticaPorDefecto(negocio);
                      const resF = resolverHorariosRepartoParaFecha(cfgH, nuevaFecha, undefined, {
                        omitirFiltroHoraActual: true,
                      });
                      if (resF.franjas.length > 0) {
                        const etiquetas = resF.franjas.map((f) => f.etiqueta);
                        const sigueValido =
                          (modoHorario === "LO_ANTES_POSIBLE" && esExeq) ||
                          (modoHorario === "HORA_EXACTA" && (!resF.esFechaEspecial || resF.permitirHoraExacta)) ||
                          etiquetas.includes(String(modoHorario));
                        if (!sigueValido) {
                          setModoHorario(etiquetas[0] as ModoSelectorHorarioEntrega);
                        }
                      }
                    }}
                    style={estiloInput}
                  />
                </div>

                <div style={{ gridColumn: modoHorario === "HORA_EXACTA" ? "1 / -1" : undefined }}>
                  <SelectorHorarioEntregaPedido
                    negocio={negocio}
                    fechaEntrega={fechaEntrega}
                    configLogistica={configLogistica}
                    esExequiales={esExeq}
                    modoHorario={modoHorario}
                    rangoPersonalizado={horaExacta}
                    onCambiarModo={setModoHorario}
                    onCambiarRango={setHoraExacta}
                    estiloLabel={estiloLabel}
                    estiloInput={estiloInput}
                  />
                </div>

                {esExeq && (
                  <div>
                    <label style={estiloLabel}>Sala Exequiales</label>
                    <SelectConBuscador
                      value={salaServicio}
                      onChange={(e) => setSalaServicio(e.target.value)}
                      style={estiloInput}
                    >
                      <option value="">Por confirmar</option>
                      {OPCIONES_SALA_EXEQUIALES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </SelectConBuscador>
                  </div>
                )}

                <div>
                  <label style={estiloLabel}>{esExeq ? "Solicita / Coordinador" : "Comprador / De parte de"}</label>
                  <input
                    type="text"
                    value={compradorNombre}
                    onChange={(e) => setCompradorNombre(e.target.value)}
                    style={estiloInput}
                  />
                </div>

                {!esExeq && (
                  <div>
                    <label style={estiloLabel}>Teléfono Comprador</label>
                    <input
                      type="text"
                      value={compradorTelefono}
                      onChange={(e) => setCompradorTelefono(e.target.value)}
                      placeholder="099..."
                      style={estiloInput}
                    />
                  </div>
                )}

                <div>
                  <label style={estiloLabel}>
                    {esExeq ? "Persona Fallecida *" : "Destinatario (quien recibe)"}
                  </label>
                  <input
                    type="text"
                    required={esExeq}
                    value={destinatarioNombre}
                    onChange={(e) => setDestinatarioNombre(e.target.value)}
                    style={estiloInput}
                  />
                </div>

                {!esExeq && (
                  <div>
                    <label style={estiloLabel}>Teléfono Quien Recibe</label>
                    <input
                      type="text"
                      value={destinatarioTelefono}
                      onChange={(e) => setDestinatarioTelefono(e.target.value)}
                      placeholder="099..."
                      style={estiloInput}
                    />
                  </div>
                )}

                {!esExeq && (
                  <>
                    <div style={{ gridColumn: "1 / -1" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
                        <label style={{ ...estiloLabel, marginBottom: 0 }}>Dirección de Entrega</label>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.74rem", cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={retiroEnLocal}
                            onChange={(e) => setRetiroEnLocal(e.target.checked)}
                          />
                          <span>Retiro en Tienda</span>
                        </label>
                      </div>
                      <input
                        type="text"
                        disabled={retiroEnLocal}
                        value={direccionEntrega}
                        onChange={(e) => setDireccionEntrega(e.target.value)}
                        placeholder="Sector, calles, edificio o funeraria"
                        style={estiloInput}
                      />
                    </div>

                    {!retiroEnLocal && sectoresReparto.length > 0 && (
                      <div>
                        <label style={estiloLabel}>Sector de Reparto</label>
                        <select
                          value={sectorReparto}
                          onChange={(e) => setSectorReparto(e.target.value)}
                          style={estiloInput}
                        >
                          <option value="">Automático según ubicación</option>
                          {sectoresReparto
                            .filter((s) => s.activo || s.nombre === sectorReparto)
                            .map((s) => (
                              <option key={s.id} value={s.nombre}>
                                {s.nombre}
                              </option>
                            ))}
                        </select>
                      </div>
                    )}

                    <div style={{ gridColumn: !retiroEnLocal && sectoresReparto.length > 0 ? "span 1" : "1 / -1" }}>
                      <label style={estiloLabel}>Enlace Google Maps / Waze</label>
                      <input
                        type="text"
                        disabled={retiroEnLocal}
                        value={enlaceMapa}
                        onChange={(e) => setEnlaceMapa(e.target.value)}
                        placeholder="https://maps.app.goo.gl/..."
                        style={estiloInput}
                      />
                    </div>

                    <div style={{ gridColumn: "1 / -1" }}>
                      <label style={estiloLabel}>Referencias / Indicaciones de Entrega</label>
                      <input
                        type="text"
                        value={instruccionesEntrega}
                        onChange={(e) => setInstruccionesEntrega(e.target.value)}
                        placeholder="Ej. Llamar antes de llegar, puerta café, recepción..."
                        style={estiloInput}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* ==============================================================
              BLOQUE 4: VALORES Y PAGO (oculto al rol Taller por defecto)
          ============================================================== */}
          {puedeVerValores && (
          <section style={estiloSeccion}>
            <div style={{ ...estiloTituloSeccion, flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <DollarSign size={15} color="#2F4737" />
                <span>{esExeq ? "3" : "4"}. Valores y Pago</span>
              </span>
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                {!esSoloTaller && (
                  <button
                    type="button"
                    disabled={guardandoVisibilidadValor}
                    onClick={() => void handleAlternarMostrarValorTaller()}
                    title={
                      mostrarValorEnTaller
                        ? "El Taller puede ver este valor — clic para ocultarlo en Taller"
                        : "Oculto por defecto al Taller — clic para mostrar valor en Taller"
                    }
                    aria-label="Mostrar valor en Taller"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "3px 9px",
                      borderRadius: "999px",
                      border: mostrarValorEnTaller
                        ? "1px solid #16A34A"
                        : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                      background: mostrarValorEnTaller ? "#ECFDF3" : "var(--cf-ffffff, #FFFFFF)",
                      color: mostrarValorEnTaller ? "#14532D" : "var(--ct-57524c, #57524C)",
                      fontSize: "0.71rem",
                      fontWeight: 700,
                      cursor: guardandoVisibilidadValor ? "wait" : "pointer",
                    }}
                  >
                    {guardandoVisibilidadValor ? (
                      <Loader2 size={11} />
                    ) : mostrarValorEnTaller ? (
                      <Eye size={11} />
                    ) : (
                      <EyeOff size={11} />
                    )}
                    <span>{mostrarValorEnTaller ? "Visible en Taller" : "Oculto en Taller"}</span>
                  </button>
                )}
                {modo === "editar" && (
                  <button
                    type="button"
                    onClick={recalcularTotal}
                    title="Sumar Producto + Extras + Delivery + Recargo + IVA - Descuento"
                    aria-label="Recalcular Total"
                    style={{
                      padding: "3px 9px",
                      borderRadius: "7px",
                      border: "1px solid #2F4737",
                      background: "#F2F6F3",
                      color: "#2F4737",
                      fontSize: "0.71rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Recalcular Total
                  </button>
                )}
              </div>
            </div>

            {modo === "ver" ? (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))",
                  gap: "8px",
                }}
              >
                {[
                  { label: "Producto", val: `$${(textoANumeroOpt(precioProductoTxt) ?? 0).toFixed(2)}` },
                  { label: "Extras", val: `$${(textoANumeroOpt(precioExtrasTxt) ?? 0).toFixed(2)}` },
                  {
                    label: "Delivery",
                    val: retiroEnLocal
                      ? "$0.00 (Tienda)"
                      : `$${(textoANumeroOpt(costoEnvioTxt) ?? 0).toFixed(2)}`,
                  },
                  { label: "Hora exacta", val: `$${(textoANumeroOpt(recargoHoraTxt) ?? 0).toFixed(2)}` },
                  { label: "Descuento", val: `-$${(textoANumeroOpt(descuentoTxt) ?? 0).toFixed(2)}` },
                  { label: "IVA", val: `$${(textoANumeroOpt(ivaTxt) ?? 0).toFixed(2)}` },
                ].map((c) => (
                  <div
                    key={c.label}
                    style={{
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                    }}
                  >
                    <div style={estiloDatoEtiqueta}>{c.label}</div>
                    <div style={{ ...estiloDatoValor, fontSize: "0.86rem" }}>{c.val}</div>
                  </div>
                ))}
                <div
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    background: "#F2F6F3",
                    border: "1.5px solid #2F4737",
                  }}
                >
                  <div style={{ ...estiloDatoEtiqueta, color: "#2F4737" }}>Total</div>
                  <div style={{ fontSize: "0.94rem", fontWeight: 900, color: "#2F4737" }}>
                    ${(textoANumeroOpt(totalTxt) ?? pedido.total).toFixed(2)}
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(135px, 100%), 1fr))",
                  gap: "9px",
                }}
              >
                <div>
                  <label style={estiloLabel}>Producto ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={precioProductoTxt}
                    onChange={(e) => setPrecioProductoTxt(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Extras ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={precioExtrasTxt}
                    onChange={(e) => setPrecioExtrasTxt(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Delivery ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={retiroEnLocal}
                    value={retiroEnLocal ? "0.00" : costoEnvioTxt}
                    onChange={(e) => setCostoEnvioTxt(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Recargo Hora ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={recargoHoraTxt}
                    onChange={(e) => setRecargoHoraTxt(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Descuento (-$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={descuentoTxt}
                    onChange={(e) => setDescuentoTxt(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={{ ...estiloLabel, color: "#2F4737" }}>Total Pedido ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={totalTxt}
                    onChange={(e) => setTotalTxt(e.target.value)}
                    style={{ ...estiloInput, fontWeight: 800, borderColor: "#2F4737" }}
                  />
                </div>
              </div>
            )}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                flexWrap: "wrap",
                fontSize: "0.76rem",
                color: "var(--ct-57524c, #57524C)",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <CreditCard size={13} />
                <span>
                  Método de pago: <strong>{pedido.metodoPago || "No especificado"}</strong>
                </span>
                {pedido.respuestaPlux?.autorizacion && (
                  <span>· Aut. Plux: {pedido.respuestaPlux.autorizacion}</span>
                )}
              </span>

              {pagoPendiente && !esSoloTaller && !pedido.eliminadoEn && (
                <button
                  type="button"
                  onClick={() => setConfirmandoPago(true)}
                  title="Adjuntar la foto del comprobante y marcar el pedido como pagado"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "6px 12px",
                    borderRadius: "8px",
                    border: "1px solid #047857",
                    background: "#047857",
                    color: "#FFFFFF",
                    fontSize: "0.78rem",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  ✅ Confirmar pago
                </button>
              )}
              {pagoConfirmadoLocal && (
                <span style={{ fontWeight: 800, color: "#166534" }}>✅ Pagado</span>
              )}
              {pedido.comprobanteTransferencia?.url && (
                <a
                  href={pedido.comprobanteTransferencia.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "4px 9px",
                    borderRadius: "7px",
                    border: "1px solid #2F4737",
                    background: "#FFFFFF",
                    color: "#2F4737",
                    fontSize: "0.73rem",
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  <span>Ver Comprobante</span>
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
          </section>
          )}

          {confirmandoPago &&
            typeof document !== "undefined" &&
            createPortal(
              <ModalConfirmarPagoComprobante
                abierto={confirmandoPago}
                negocio={negocio}
                descripcion={`${pedido.codigoOrden || "Pedido"} · $${Number(pedido.total || 0).toFixed(2)}`}
                pedidoId={pedido.id}
                ordenTallerId={pedido.ordenTallerId ?? null}
                conversacionId={pedido.conversacionId ?? null}
                puedeAvisarCliente={Boolean(pedido.conversacionId)}
                onCerrar={() => setConfirmandoPago(false)}
                onConfirmado={(resumen) => {
                  setConfirmandoPago(false);
                  setPagoConfirmadoLocal(true);
                  setExitoMsg(resumen);
                  void onGuardado();
                }}
              />,
              document.body
            )}

          {/* FACTURA ELECTRÓNICA BAJO DEMANDA (Tinkay) */}
          {modo === "ver" && facturacionBajoDemanda && !esSoloTaller && (
            <SeccionFacturaPedidoSri negocio={negocio} pedido={pedido} />
          )}

          {/* NOTA DEL CAMBIO (EN MODO EDICIÓN) */}
          {modo === "editar" && (
            <section style={{ ...estiloSeccion, background: "#FAF6EE", borderColor: "#E5D7BC" }}>
              <label style={{ ...estiloLabel, color: "#745622" }}>
                Motivo o nota del cambio (se guardará con tu usuario en el historial)
              </label>
              <input
                type="text"
                value={notaCambio}
                onChange={(e) => setNotaCambio(e.target.value)}
                placeholder="Ej. Cliente cambió dirección de entrega / agregó Ferrero x8..."
                style={estiloInput}
              />
            </section>
          )}

          {/* ==============================================================
              BLOQUE 5: HISTORIAL DE CAMBIOS Y RESPONSABLE
          ============================================================== */}
          <section style={estiloSeccion}>
            <div style={estiloTituloSeccion}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <History size={15} color="#4A453F" />
                <span>5. Historial de Cambios y Responsable</span>
              </span>
              <span style={{ fontSize: "0.71rem", color: "var(--ct-847d74, #847D74)" }}>
                {historialCambios.length + histTarjetaLegacy.length} registro(s)
              </span>
            </div>

            {pedido.creadoPor?.nombre && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.76rem",
                  color: "var(--ct-57524c, #57524C)",
                  padding: "7px 10px",
                  borderRadius: "8px",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                }}
              >
                <User size={13} />
                <span>
                  <strong>Creado por:</strong> {pedido.creadoPor.nombre}
                  {pedido.creadoPor.origen ? ` (${pedido.creadoPor.origen})` : ""} ·{" "}
                  {formatearFechaHoraEc(pedido.creadoPor.creadoEn || pedido.creadoEn)}
                </span>
              </div>
            )}

            {historialCambios.length === 0 && histTarjetaLegacy.length === 0 ? (
              <div style={{ fontSize: "0.78rem", color: "var(--ct-847d74, #847D74)", fontStyle: "italic" }}>
                Aún no se han registrado ediciones en este pedido.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {historialCambios.map((reg, idx) => (
                  <div
                    key={`h-${idx}`}
                    style={{
                      padding: "9px 11px",
                      borderRadius: "9px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px solid var(--cb-e6e2da, #E6E2DA)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        flexWrap: "wrap",
                        fontSize: "0.75rem",
                      }}
                    >
                      <span style={{ fontWeight: 800, color: "var(--ct-1f1c19, #1F1C19)" }}>
                        👤 {reg.responsableNombre}
                        {reg.responsableRol ? ` (${reg.responsableRol})` : ""}
                      </span>
                      <span style={{ color: "var(--ct-847d74, #847D74)", fontSize: "0.71rem" }}>
                        {formatearFechaHoraEc(reg.fecha)}
                      </span>
                    </div>
                    {reg.nota && (
                      <div style={{ fontSize: "0.76rem", color: "#745622", fontWeight: 600 }}>
                        📝 {reg.nota}
                      </div>
                    )}
                    {reg.cambios.length > 0 && (
                      <ul
                        style={{
                          margin: "2px 0 0 16px",
                          padding: 0,
                          fontSize: "0.74rem",
                          color: "var(--ct-3a3530, #3A3530)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "2px",
                        }}
                      >
                        {reg.cambios.map((c, cIdx) => (
                          <li key={cIdx}>
                            <strong>{c.campo}:</strong>{" "}
                            <span style={{ color: "#8A2E2E", textDecoration: "line-through" }}>
                              {c.antes}
                            </span>{" "}
                            → <span style={{ color: "#2F4737", fontWeight: 700 }}>{c.despues}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}

                {histTarjetaLegacy.map((ht, idx) => (
                  <div
                    key={`ht-${idx}`}
                    style={{
                      padding: "8px 11px",
                      borderRadius: "9px",
                      background: "var(--cf-ffffff, #FFFFFF)",
                      border: "1px dashed var(--cb-d5cfc4, #D5CFC4)",
                      fontSize: "0.74rem",
                      color: "var(--ct-57524c, #57524C)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                      <strong>💌 Tarjeta editada por {ht.autor || "Staff"}</strong>
                      <span style={{ fontSize: "0.7rem" }}>{formatearFechaHoraEc(ht.fecha)}</span>
                    </div>
                    {ht.dedicatoria_nueva !== undefined && (
                      <div style={{ marginTop: "3px" }}>
                        Texto: <em>{ht.dedicatoria_nueva || "—"}</em>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {!esSoloTaller && onEliminar && !pedido.eliminadoEn && (
            <section
              style={{
                background: "#FAF2F2",
                border: "1px solid #E5CACA",
                borderRadius: "12px",
                padding: "12px 15px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: "200px", flex: 1 }}>
                <span style={{ fontSize: "0.8rem", fontWeight: 800, color: "#8A2E2E" }}>
                  Eliminar pedido
                </span>
                <span style={{ fontSize: "0.73rem", color: "#6E3A3A" }}>
                  Requiere confirmación antes de enviar a Papelera o eliminar definitivamente.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onEliminar(pedido)}
                title="Eliminar este pedido (solicitará confirmación)"
                aria-label="Eliminar pedido"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "1px solid #D9A5A5",
                  background: "#FFFFFF",
                  color: "#8A2E2E",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <Trash2 size={13} />
                <span>Eliminar pedido</span>
              </button>
            </section>
          )}
        </div>
      </form>
      <ModalZoomImagen
        url={imagenAmpliada?.url ?? null}
        titulo={imagenAmpliada?.titulo}
        onCerrar={() => setImagenAmpliada(null)}
      />
      {modalGaleriaFotoRefAbierto &&
        typeof document !== "undefined" &&
        createPortal(
          <ModalGaleriaMedios
            abierto={modalGaleriaFotoRefAbierto}
            onCerrar={() => setModalGaleriaFotoRefAbierto(false)}
            negocio={negocio}
            titulo={`Elegir foto de referencia · ${pedido.codigoOrden}`}
            onSeleccionarImagen={(url) => {
              setModalGaleriaFotoRefAbierto(false);
              void aplicarFotoReferenciaEnModal(url, modo === "ver");
            }}
          />,
          document.body
        )}
    </div>
  );
}
