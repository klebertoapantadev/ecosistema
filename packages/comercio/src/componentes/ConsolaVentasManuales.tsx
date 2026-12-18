"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { DataGrid, type ColumnaDataGrid } from "@eco/datagrid";
import {
  BarChart3,
  Camera,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  Loader2,
  Plus,
  Receipt,
  Search,
  Sparkles,
  ThumbsUp,
  Trash2,
  Upload,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  CATEGORIAS_VENTA,
  CUENTAS_DESTINO_VENTA,
  ESTADOS_VENTA_MANUAL,
  METODOS_PAGO_VENTA,
  TIPOS_ARREGLO_VENTA,
  etiquetarCategoriaVenta,
  etiquetarEstadoVentaManual,
  etiquetarMetodoPagoVenta,
  etiquetarTipoArregloVenta,
  inferirCategoriaPorTipoArreglo,
  obtenerEstilosCategoriaVenta,
  obtenerFechaHoyEcuadorYmdVenta,
  obtenerHoraAhoraEcuadorHmVenta,
  type CategoriaVenta,
  type EstadoVentaManual,
  type MetodoPagoVenta,
  type PedidoVinculableResumen,
  type VentaManualRegistro,
} from "../ventas-manuales";
import {
  actualizarVentaManualAction,
  analizarComprobanteVentaIaAction,
  cambiarEstadoVentaManualAction,
  eliminarVentaManualAction,
  obtenerPanelVentasManualesAction,
  registrarVentaManualAction,
} from "../acciones-ventas-manuales";
import { leerArchivoCompartidoPwa, limpiarArchivoCompartidoPwa } from "../utils/compartirPwa";

interface Props {
  negocio: string;
  ventasIniciales: VentaManualRegistro[];
  pedidosVinculablesIniciales?: PedidoVinculableResumen[];
  usuarioActualNombre: string;
  puedeValidar: boolean;
  puedeEliminar: boolean;
  migracionPendienteInicial?: boolean;
  errorInicial?: string;
  abrirNuevoInicial?: boolean;
  cargarFotoCompartidaInicial?: boolean;
}

const COLORES = {
  fondo: "#FBF9F6",
  tarjeta: "#FFFFFF",
  borde: "#E6DFD5",
  texto: "#1F1C19",
  subtexto: "#6B6259",
  primario: "#8C2D4F",
  primarioSuave: "#F8ECF0",
  acento: "#1D6F42",
  acentoSuave: "#EBF7F0",
  alerta: "#B45309",
  alertaSuave: "#FEF3C7",
  peligro: "#B91C1C",
  peligroSuave: "#FEE2E2",
};

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: "8px",
  border: `1px solid ${COLORES.borde}`,
  backgroundColor: "#FFFFFF",
  color: COLORES.texto,
  fontSize: "0.88rem",
  boxSizing: "border-box",
};

const estiloLabel: React.CSSProperties = {
  display: "block",
  fontSize: "0.78rem",
  fontWeight: 600,
  color: COLORES.subtexto,
  marginBottom: "4px",
};

function formatearUsd(valor: number): string {
  return `$${Number(valor || 0).toFixed(2)}`;
}

function restarDiasYmd(ymd: string, dias: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - dias);
  return dt.toISOString().slice(0, 10);
}

function clasificarFranjaHoraria(hora: string | null): string {
  if (!hora) return "Sin hora";
  const h = Number(hora.split(":")[0]);
  if (!Number.isFinite(h)) return "Sin hora";
  if (h < 12) return "Mañana (06:00–11:59)";
  if (h < 18) return "Tarde (12:00–17:59)";
  return "Noche (18:00–23:59)";
}

async function comprimirImagenVentaDataUrl(file: File): Promise<string> {
  const dataUrl: string = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });

  if (typeof window === "undefined") return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function cuentaDefectoPorMetodo(metodo: MetodoPagoVenta): string {
  switch (metodo) {
    case "EFECTIVO":
      return "Caja Efectivo Local";
    case "DEUNA":
      return "DeUna! ***6230 (Kleber Toapanta)";
    case "TRANSFERENCIA":
      return "Banco Pichincha ***9080 (Kleber Toapanta)";
    case "TARJETA_PAYPHONE":
      return "PayPhone Tinkay G&F";
    case "TARJETA_PAGOPLUX":
      return "PagoPlux Online";
    default:
      return "Caja Efectivo Local";
  }
}

export function ConsolaVentasManuales({
  negocio,
  ventasIniciales,
  usuarioActualNombre,
  puedeValidar,
  puedeEliminar,
  migracionPendienteInicial = false,
  errorInicial,
  abrirNuevoInicial = false,
  cargarFotoCompartidaInicial = false,
}: Props) {
  const [pestana, setPestana] = useState<"ventas" | "estadisticas">("ventas");
  const [ventas, setVentas] = useState<VentaManualRegistro[]>(ventasIniciales);
  const [migracionPendiente] = useState(migracionPendienteInicial);
  const [mensajeEstado, setMensajeEstado] = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(errorInicial && !migracionPendienteInicial ? { tipo: "error", texto: errorInicial } : null);

  // Filtros
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("TODOS");
  const [filtroEstado, setFiltroEstado] = useState<string>("TODOS");
  const [filtroTipoArreglo, setFiltroTipoArreglo] = useState<string>("TODOS");
  const [filtroMetodo, setFiltroMetodo] = useState<string>("TODOS");
  const [filtroRegistradoPor, setFiltroRegistradoPor] = useState<string>("TODOS");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [periodoRapido, setPeriodoRapido] = useState<"hoy" | "ayer" | "semana" | "mes" | "todo">(
    "todo"
  );

  // Modal Venta (2 modos: Simple vs Con Foto IA — siempre ventas del local)
  const [modalAbierto, setModalAbierto] = useState(Boolean(abrirNuevoInicial));
  const [modoRegistro, setModoRegistro] = useState<"SIMPLE" | "COMPROBANTE">(
    cargarFotoCompartidaInicial ? "COMPROBANTE" : "SIMPLE"
  );
  const [ventaEditandoId, setVentaEditandoId] = useState<string | null>(null);
  const [fFecha, setFFecha] = useState(obtenerFechaHoyEcuadorYmdVenta());
  const [fHora, setFHora] = useState(obtenerHoraAhoraEcuadorHmVenta());
  const [fCategoriaVenta, setFCategoriaVenta] =
    useState<CategoriaVenta>("FLORISTERIA_OCASIONES");
  const [categoriaTocadoManual, setCategoriaTocadoManual] = useState(false);
  const [fTipoArreglo, setFTipoArreglo] = useState<string>("BOUQUET");
  const [fDescripcion, setFDescripcion] = useState("");
  const [fClienteNombre, setFClienteNombre] = useState("");
  const [fMonto, setFMonto] = useState("");
  const [fRecargo, setFRecargo] = useState("0");
  const [fMetodoPago, setFMetodoPago] = useState<MetodoPagoVenta>("EFECTIVO");
  const [fBancoOrigen, setFBancoOrigen] = useState("");
  const [fCuentaDestino, setFCuentaDestino] = useState<string>("Caja Efectivo Local");
  const [fNumComprobante, setFNumComprobante] = useState("");
  const [fNotas, setFNotas] = useState("");
  const [fFotoDataUrl, setFFotoDataUrl] = useState<string | null>(null);
  const [fFotoUrlExistente, setFFotoUrlExistente] = useState<string | null>(null);
  const [fOrigenRegistro, setFOrigenRegistro] =
    useState<VentaManualRegistro["origenRegistro"]>("MANUAL");
  const [fEsCollage, setFEsCollage] = useState(false);

  const [leyendoIa, setLeyendoIa] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState<"preparando" | "leyendo_ia" | null>(null);
  const [resumenIa, setResumenIa] = useState<string | null>(null);
  const ocupadoImagen = leyendoIa || procesandoFoto !== null;
  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState<string | null>(null);
  const [confirmacionDuplicado, setConfirmacionDuplicado] =
    useState<VentaManualRegistro | null>(null);

  // Visor foto / Modal eliminación
  const [fotoModalUrl, setFotoModalUrl] = useState<string | null>(null);
  const [ventaPorEliminar, setVentaPorEliminar] = useState<VentaManualRegistro | null>(null);
  const [textoConfirmEliminar, setTextoConfirmEliminar] = useState("");
  const [eliminando, setEliminando] = useState(false);

  const compartidoConsumidoRef = useRef(false);

  const totalCalculado = useMemo(() => {
    const m = Number(fMonto || 0) || 0;
    const r = Number(fRecargo || 0) || 0;
    return Number((m + r).toFixed(2));
  }, [fMonto, fRecargo]);

  const registradoresUnicos = useMemo(() => {
    const set = new Set<string>();
    for (const v of ventas) {
      if (v.registradoPorNombre) set.add(v.registradoPorNombre);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [ventas]);

  const ventasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return ventas.filter((v) => {
      if (filtroCategoria !== "TODOS" && v.categoriaVenta !== filtroCategoria) return false;
      if (filtroEstado !== "TODOS" && v.estado !== filtroEstado) return false;
      if (filtroTipoArreglo !== "TODOS" && v.tipoArreglo !== filtroTipoArreglo) return false;
      if (filtroMetodo !== "TODOS" && v.metodoPago !== filtroMetodo) return false;
      if (
        filtroRegistradoPor !== "TODOS" &&
        (v.registradoPorNombre || "") !== filtroRegistradoPor
      ) {
        return false;
      }
      if (fechaDesde && v.fechaVenta < fechaDesde) return false;
      if (fechaHasta && v.fechaVenta > fechaHasta) return false;
      if (q) {
        const hay = [
          v.descripcion,
          v.clienteNombre,
          v.codigoPedido,
          v.numeroComprobante,
          v.bancoOrigen,
          v.cuentaDestino,
          v.registradoPorNombre,
          etiquetarCategoriaVenta(v.categoriaVenta),
          etiquetarTipoArregloVenta(v.tipoArreglo),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    ventas,
    busqueda,
    filtroCategoria,
    filtroEstado,
    filtroTipoArreglo,
    filtroMetodo,
    filtroRegistradoPor,
    fechaDesde,
    fechaHasta,
  ]);

  const conteosPorCategoria = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const v of ventas) {
      if (v.estado === "ANULADA") continue;
      const key = v.categoriaVenta || "FLORISTERIA_OCASIONES";
      mapa.set(key, (mapa.get(key) || 0) + 1);
    }
    return mapa;
  }, [ventas]);

  const kpis = useMemo(() => {
    const hoyEc = obtenerFechaHoyEcuadorYmdVenta();
    const activas = ventasFiltradas.filter((v) => v.estado !== "ANULADA");
    const validadas = activas.filter((v) => v.estado === "VALIDADA");
    const pendientes = activas.filter((v) => v.estado === "PENDIENTE_VALIDACION");
    const ventasHoy = ventas.filter(
      (v) => v.estado !== "ANULADA" && v.fechaVenta === hoyEc
    );

    const sum = (arr: VentaManualRegistro[]) =>
      Number(arr.reduce((acc, i) => acc + Number(i.montoTotal || 0), 0).toFixed(2));

    const totalVendido = sum(activas);
    const totalValidado = sum(validadas);
    const totalPendiente = sum(pendientes);
    const totalHoy = sum(ventasHoy);
    const ticketPromedio = activas.length > 0 ? totalVendido / activas.length : 0;
    const pctValidado = activas.length > 0 ? (validadas.length / activas.length) * 100 : 0;

    return {
      cantidadActivas: activas.length,
      totalVendido,
      ticketPromedio,
      cantidadValidadas: validadas.length,
      totalValidado,
      pctValidado,
      cantidadPendientes: pendientes.length,
      totalPendiente,
      cantidadHoy: ventasHoy.length,
      totalHoy,
    };
  }, [ventasFiltradas, ventas]);

  const analiticaDetallada = useMemo(() => {
    const activas = ventasFiltradas.filter((v) => v.estado !== "ANULADA");
    const totalGlobal = activas.reduce((acc, v) => acc + v.montoTotal, 0) || 1;

    const mapCategorias = new Map<
      string,
      {
        codigo: string;
        etiqueta: string;
        cantidad: number;
        validadas: number;
        pendientes: number;
        total: number;
        color: string;
        fondo: string;
        borde: string;
      }
    >();
    const mapDias = new Map<
      string,
      { fecha: string; cantidad: number; validadas: number; pendientes: number; total: number }
    >();
    const mapTipos = new Map<
      string,
      { codigo: string; etiqueta: string; cantidad: number; total: number }
    >();
    const mapCuentas = new Map<
      string,
      { clave: string; cantidad: number; validadas: number; pendientes: number; total: number }
    >();
    const mapRegistradores = new Map<
      string,
      { nombre: string; cantidad: number; conFoto: number; simples: number; total: number }
    >();
    const mapFranjas = new Map<string, { franja: string; cantidad: number; total: number }>();

    for (const v of activas) {
      const catKey = v.categoriaVenta || "FLORISTERIA_OCASIONES";
      const catEstilos = obtenerEstilosCategoriaVenta(catKey);
      const catItem = mapCategorias.get(catKey) || {
        codigo: catKey,
        etiqueta: catEstilos.etiqueta,
        cantidad: 0,
        validadas: 0,
        pendientes: 0,
        total: 0,
        color: catEstilos.color,
        fondo: catEstilos.fondo,
        borde: catEstilos.borde,
      };
      catItem.cantidad += 1;
      if (v.estado === "VALIDADA") catItem.validadas += 1;
      if (v.estado === "PENDIENTE_VALIDACION") catItem.pendientes += 1;
      catItem.total = Number((catItem.total + v.montoTotal).toFixed(2));
      mapCategorias.set(catKey, catItem);

      const d = mapDias.get(v.fechaVenta) || {
        fecha: v.fechaVenta,
        cantidad: 0,
        validadas: 0,
        pendientes: 0,
        total: 0,
      };
      d.cantidad += 1;
      if (v.estado === "VALIDADA") d.validadas += 1;
      if (v.estado === "PENDIENTE_VALIDACION") d.pendientes += 1;
      d.total = Number((d.total + v.montoTotal).toFixed(2));
      mapDias.set(v.fechaVenta, d);

      const tipoKey = v.tipoArreglo || "POR_CLASIFICAR";
      const t = mapTipos.get(tipoKey) || {
        codigo: tipoKey,
        etiqueta: etiquetarTipoArregloVenta(tipoKey),
        cantidad: 0,
        total: 0,
      };
      t.cantidad += 1;
      t.total = Number((t.total + v.montoTotal).toFixed(2));
      mapTipos.set(tipoKey, t);

      const cuentaKey =
        v.cuentaDestino || `${etiquetarMetodoPagoVenta(v.metodoPago)} (Sin cuenta)`;
      const c = mapCuentas.get(cuentaKey) || {
        clave: cuentaKey,
        cantidad: 0,
        validadas: 0,
        pendientes: 0,
        total: 0,
      };
      c.cantidad += 1;
      if (v.estado === "VALIDADA") c.validadas += 1;
      if (v.estado === "PENDIENTE_VALIDACION") c.pendientes += 1;
      c.total = Number((c.total + v.montoTotal).toFixed(2));
      mapCuentas.set(cuentaKey, c);

      const regKey = v.registradoPorNombre || "Sin identificar";
      const r = mapRegistradores.get(regKey) || {
        nombre: regKey,
        cantidad: 0,
        conFoto: 0,
        simples: 0,
        total: 0,
      };
      r.cantidad += 1;
      if (v.comprobanteUrl || v.origenRegistro !== "MANUAL") r.conFoto += 1;
      else r.simples += 1;
      r.total = Number((r.total + v.montoTotal).toFixed(2));
      mapRegistradores.set(regKey, r);

      const franjaKey = clasificarFranjaHoraria(v.horaVenta);
      const f = mapFranjas.get(franjaKey) || { franja: franjaKey, cantidad: 0, total: 0 };
      f.cantidad += 1;
      f.total = Number((f.total + v.montoTotal).toFixed(2));
      mapFranjas.set(franjaKey, f);
    }

    const porCategoria = Array.from(mapCategorias.values()).sort((a, b) => b.total - a.total);
    const porDia = Array.from(mapDias.values()).sort((a, b) => b.fecha.localeCompare(a.fecha));
    const maxDia = Math.max(1, ...porDia.map((d) => d.total));
    const porTipo = Array.from(mapTipos.values()).sort((a, b) => b.total - a.total);
    const porCuenta = Array.from(mapCuentas.values()).sort((a, b) => b.total - a.total);
    const porRegistrador = Array.from(mapRegistradores.values()).sort(
      (a, b) => b.total - a.total
    );
    const porFranja = Array.from(mapFranjas.values()).sort((a, b) => b.total - a.total);

    return {
      totalGlobal,
      maxDia,
      porCategoria,
      porDia,
      porTipo,
      porCuenta,
      porRegistrador,
      porFranja,
    };
  }, [ventasFiltradas]);

  function aplicarPeriodoRapido(modo: "hoy" | "ayer" | "semana" | "mes" | "todo") {
    const hoy = obtenerFechaHoyEcuadorYmdVenta();
    setPeriodoRapido(modo);
    if (modo === "hoy") {
      setFechaDesde(hoy);
      setFechaHasta(hoy);
    } else if (modo === "ayer") {
      const ayer = restarDiasYmd(hoy, 1);
      setFechaDesde(ayer);
      setFechaHasta(ayer);
    } else if (modo === "semana") {
      setFechaDesde(restarDiasYmd(hoy, 6));
      setFechaHasta(hoy);
    } else if (modo === "mes") {
      setFechaDesde(`${hoy.slice(0, 7)}-01`);
      setFechaHasta(hoy);
    } else {
      setFechaDesde("");
      setFechaHasta("");
    }
  }

  function abrirModalNuevaVenta(modoInicial: "SIMPLE" | "COMPROBANTE" = "SIMPLE") {
    setVentaEditandoId(null);
    setModoRegistro(modoInicial);
    setFFecha(obtenerFechaHoyEcuadorYmdVenta());
    setFHora(obtenerHoraAhoraEcuadorHmVenta());
    setFCategoriaVenta("FLORISTERIA_OCASIONES");
    setCategoriaTocadoManual(false);
    setFTipoArreglo("BOUQUET");
    setFDescripcion("");
    setFClienteNombre("");
    setFMonto("");
    setFRecargo("0");
    if (modoInicial === "SIMPLE") {
      setFMetodoPago("EFECTIVO");
      setFBancoOrigen("");
      setFCuentaDestino("Caja Efectivo Local");
    } else {
      setFMetodoPago("DEUNA");
      setFBancoOrigen("DeUna!");
      setFCuentaDestino(CUENTAS_DESTINO_VENTA[1]);
    }
    setFNumComprobante("");
    setFNotas("");
    setFFotoDataUrl(null);
    setFFotoUrlExistente(null);
    setFOrigenRegistro("MANUAL");
    setFEsCollage(false);
    setResumenIa(null);
    setConfirmacionDuplicado(null);
    setModalAbierto(true);
  }

  function abrirModalEditarVenta(v: VentaManualRegistro) {
    if (v.esExequialAuto || v.esCreditoAuto || v.esPedidoAuto) {
      if (v.comprobanteUrl) setFotoModalUrl(v.comprobanteUrl);
      return;
    }
    setVentaEditandoId(v.id);
    setModoRegistro("COMPROBANTE");
    setFFecha(v.fechaVenta);
    setFHora(v.horaVenta || "");
    setFCategoriaVenta((v.categoriaVenta as CategoriaVenta) || "FLORISTERIA_OCASIONES");
    setCategoriaTocadoManual(true);
    setFTipoArreglo(v.tipoArreglo || "POR_CLASIFICAR");
    setFDescripcion(v.descripcion);
    setFClienteNombre(v.clienteNombre || "");
    setFMonto(String(v.monto));
    setFRecargo(String(v.recargoPasarela || 0));
    setFMetodoPago(v.metodoPago);
    setFBancoOrigen(v.bancoOrigen || "");
    setFCuentaDestino(v.cuentaDestino || "");
    setFNumComprobante(v.numeroComprobante || "");
    setFNotas(v.notas || "");
    setFFotoDataUrl(null);
    setFFotoUrlExistente(v.comprobanteUrl);
    setFOrigenRegistro(v.origenRegistro);
    setFEsCollage(v.esCollage);
    setResumenIa(null);
    setConfirmacionDuplicado(null);
    setModalAbierto(true);
  }

  async function ejecutarLecturaIa(imagenOverride?: string) {
    const img = imagenOverride || fFotoDataUrl;
    if (!img) return;
    setLeyendoIa(true);
    setProcesandoFoto("leyendo_ia");
    setResumenIa(null);
    try {
      const res = await analizarComprobanteVentaIaAction({
        negocio,
        imagenDataUrl: img,
      });
      if (!res.ok || !res.datos) {
        setResumenIa(`No se pudo leer con IA: ${res.error || "completa manualmente"}`);
        return;
      }
      const d = res.datos;
      if (d.comprobanteUrl) setFFotoUrlExistente(d.comprobanteUrl);
      if (d.fechaVenta) setFFecha(d.fechaVenta);
      if (d.horaVenta) setFHora(d.horaVenta);
      if (d.monto !== null) setFMonto(String(d.monto));
      if (d.recargoPasarela !== null) setFRecargo(String(d.recargoPasarela));
      if (d.metodoPago) setFMetodoPago(d.metodoPago);
      if (d.bancoOrigen) setFBancoOrigen(d.bancoOrigen);
      if (d.cuentaDestino) setFCuentaDestino(d.cuentaDestino);
      if (d.numeroComprobante) setFNumComprobante(d.numeroComprobante);
      if (d.clienteNombre) setFClienteNombre(d.clienteNombre);
      if (d.tipoArregloSugerido && d.tipoArregloSugerido !== "POR_CLASIFICAR") {
        setFTipoArreglo(d.tipoArregloSugerido);
      }
      if (d.categoriaVentaSugerida && !categoriaTocadoManual) {
        setFCategoriaVenta(d.categoriaVentaSugerida);
      }
      if (d.descripcionSugerida) setFDescripcion(d.descripcionSugerida);
      if (d.esCollage) setFEsCollage(true);
      setFOrigenRegistro((prev) => (prev === "PWA_COMPARTIR" ? "PWA_COMPARTIR" : "IA_COMPROBANTE"));

      const avisos: string[] = [
        `IA (${d.modeloIa}) detectó ${formatearUsd(d.montoTotal || d.monto || 0)}`,
      ];
      if (d.esCollage) avisos.push("Collage de 2 comprobantes sumados");
      if (d.fechaContableDiferente) {
        avisos.push(`Fecha contable bancaria: ${d.fechaContableDiferente}`);
      }
      setResumenIa(avisos.join(" · "));
    } finally {
      setLeyendoIa(false);
      setProcesandoFoto(null);
    }
  }

  async function manejarSeleccionFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setModoRegistro("COMPROBANTE");
    setProcesandoFoto("preparando");
    setResumenIa(null);
    try {
      const dataUrl = await comprimirImagenVentaDataUrl(file);
      setFFotoDataUrl(dataUrl);
      await ejecutarLecturaIa(dataUrl);
    } catch {
      setProcesandoFoto(null);
      setMensajeEstado({ tipo: "error", texto: "No se pudo procesar la foto seleccionada." });
    }
  }

  useEffect(() => {
    if (!cargarFotoCompartidaInicial || compartidoConsumidoRef.current) return;
    let cancelado = false;

    (async () => {
      try {
        const { archivo, meta } = await leerArchivoCompartidoPwa();
        if (cancelado) return;
        compartidoConsumidoRef.current = true;
        await limpiarArchivoCompartidoPwa();

        if (typeof window !== "undefined") {
          const urlLimpia = new URL(window.location.href);
          urlLimpia.searchParams.delete("compartido");
          window.history.replaceState(null, "", urlLimpia.pathname + urlLimpia.search);
        }
        if (cancelado || !archivo) return;

        abrirModalNuevaVenta("COMPROBANTE");
        setProcesandoFoto("preparando");
        setFOrigenRegistro("PWA_COMPARTIR");
        const notaCompartida = [meta?.titulo, meta?.texto]
          .map((v) => String(v || "").trim())
          .filter(Boolean)
          .join(" · ");
        if (notaCompartida) {
          setFNotas(notaCompartida.slice(0, 300));
        }
        const dataUrl = await comprimirImagenVentaDataUrl(archivo);
        if (cancelado) {
          setProcesandoFoto(null);
          return;
        }
        setFFotoDataUrl(dataUrl);
        await ejecutarLecturaIa(dataUrl);
      } catch {
        setProcesandoFoto(null);
        if (!cancelado) {
          setMensajeEstado({
            tipo: "error",
            texto: "No se pudo cargar la foto compartida. Selecciónala manualmente.",
          });
        }
      }
    })();

    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargarFotoCompartidaInicial]);

  async function manejarGuardarVenta(forzarDuplicado = false) {
    const montoNum = Number(fMonto || 0);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      setMensajeEstado({ tipo: "error", texto: "Ingresa un valor mayor a $0.00." });
      return;
    }
    setGuardando(true);
    setMensajeEstado(null);
    try {
      const esSimple = modoRegistro === "SIMPLE" && !ventaEditandoId;
      const descFinal = esSimple
        ? etiquetarTipoArregloVenta(fTipoArreglo)
        : fDescripcion.trim() || etiquetarTipoArregloVenta(fTipoArreglo);
      const fechaFinal = esSimple ? obtenerFechaHoyEcuadorYmdVenta() : fFecha;
      const horaFinal = esSimple ? obtenerHoraAhoraEcuadorHmVenta() : fHora || null;
      const cuentaFinal =
        esSimple && !fCuentaDestino
          ? cuentaDefectoPorMetodo(fMetodoPago)
          : fCuentaDestino || cuentaDefectoPorMetodo(fMetodoPago);

      if (ventaEditandoId) {
        const res = await actualizarVentaManualAction({
          negocio,
          id: ventaEditandoId,
          origenVenta: "LOCAL_DIRECTO",
          categoriaVenta: fCategoriaVenta,
          ordenTallerId: null,
          codigoPedido: null,
          fechaVenta: fechaFinal,
          horaVenta: horaFinal,
          tipoArreglo: fTipoArreglo,
          descripcion: descFinal,
          clienteNombre: fClienteNombre || null,
          monto: montoNum,
          recargoPasarela: Number(fRecargo || 0) || 0,
          metodoPago: fMetodoPago,
          bancoOrigen: fBancoOrigen || null,
          cuentaDestino: cuentaFinal,
          numeroComprobante: fNumComprobante || null,
          comprobanteDataUrl: fFotoDataUrl,
          comprobanteUrl: fFotoUrlExistente,
          notas: fNotas || null,
        });
        if (!res.ok || !res.venta) {
          setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo actualizar la venta." });
          return;
        }
        setVentas((prev) => prev.map((x) => (x.id === res.venta!.id ? res.venta! : x)));
        setModalAbierto(false);
        setMensajeEstado({ tipo: "ok", texto: "Venta actualizada correctamente." });
      } else {
        const res = await registrarVentaManualAction({
          negocio,
          origenVenta: "LOCAL_DIRECTO",
          categoriaVenta: fCategoriaVenta,
          ordenTallerId: null,
          codigoPedido: null,
          fechaVenta: fechaFinal,
          horaVenta: horaFinal,
          tipoArreglo: fTipoArreglo,
          descripcion: descFinal,
          clienteNombre: esSimple ? null : fClienteNombre || null,
          monto: montoNum,
          recargoPasarela: esSimple ? 0 : Number(fRecargo || 0) || 0,
          metodoPago: fMetodoPago,
          bancoOrigen: esSimple ? null : fBancoOrigen || null,
          cuentaDestino: cuentaFinal,
          numeroComprobante: esSimple ? null : fNumComprobante || null,
          comprobanteDataUrl: esSimple ? null : fFotoDataUrl,
          comprobanteUrl: esSimple ? null : fFotoUrlExistente,
          notas: esSimple ? null : fNotas || null,
          origenRegistro: esSimple ? "MANUAL" : fOrigenRegistro,
          esCollage: esSimple ? false : fEsCollage,
          forzarDuplicado,
        });
        if (res.duplicadoDetectado && !forzarDuplicado) {
          setConfirmacionDuplicado(res.duplicadoDetectado);
          return;
        }
        if (!res.ok || !res.venta) {
          setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo registrar la venta." });
          return;
        }
        setVentas((prev) => [res.venta!, ...prev]);
        setModalAbierto(false);
        setConfirmacionDuplicado(null);
        setMensajeEstado({
          tipo: "ok",
          texto: `Venta #${res.venta.secuencial} (${formatearUsd(res.venta.montoTotal)}) registrada.`,
        });
      }
    } finally {
      setGuardando(false);
    }
  }

  async function manejarCambiarEstado(v: VentaManualRegistro, nuevoEstado: EstadoVentaManual) {
    setCambiandoEstadoId(v.id);
    setMensajeEstado(null);
    try {
      const res = await cambiarEstadoVentaManualAction({
        negocio,
        id: v.id,
        nuevoEstado,
      });
      if (!res.ok) {
        setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo cambiar el estado." });
        return;
      }
      const refresco = await obtenerPanelVentasManualesAction(negocio);
      if (refresco.ok) {
        setVentas(refresco.ventas);
      } else {
        setVentas((prev) =>
          prev.map((item) =>
            item.id === v.id
              ? {
                  ...item,
                  estado: nuevoEstado,
                  validadoPorNombre:
                    nuevoEstado === "PENDIENTE_VALIDACION" ? null : usuarioActualNombre,
                }
              : item
          )
        );
      }
      setMensajeEstado({
        tipo: "ok",
        texto:
          nuevoEstado === "VALIDADA"
            ? `Venta ${formatearUsd(v.montoTotal)} validada 👍.`
            : `Estado actualizado a ${etiquetarEstadoVentaManual(nuevoEstado)}.`,
      });
    } finally {
      setCambiandoEstadoId(null);
    }
  }

  async function manejarConfirmarEliminar() {
    if (!ventaPorEliminar || textoConfirmEliminar.trim().toUpperCase() !== "ELIMINAR") return;
    setEliminando(true);
    setMensajeEstado(null);
    try {
      const res = await eliminarVentaManualAction({
        negocio,
        id: ventaPorEliminar.id,
      });
      if (!res.ok) {
        setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo eliminar." });
        return;
      }
      setVentas((prev) => prev.filter((x) => x.id !== ventaPorEliminar.id));
      setVentaPorEliminar(null);
      setTextoConfirmEliminar("");
      setModalAbierto(false);
      setMensajeEstado({ tipo: "ok", texto: "Registro eliminado." });
    } finally {
      setEliminando(false);
    }
  }

  const columnas: ColumnaDataGrid<VentaManualRegistro>[] = [
    {
      id: "fecha",
      encabezado: "Fecha / Hora",
      valor: (r) => `${r.fechaVenta} ${r.horaVenta || ""}`.trim(),
      render: (r) => (
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.84rem" }}>{r.fechaVenta}</div>
          <div style={{ fontSize: "0.75rem", color: COLORES.subtexto }}>
            {r.horaVenta ? `${r.horaVenta}h` : "Sin hora"}
          </div>
        </div>
      ),
    },
    {
      id: "categoriaVenta",
      encabezado: "Categoría",
      valor: (r) => etiquetarCategoriaVenta(r.categoriaVenta),
      render: (r) => {
        const est = obtenerEstilosCategoriaVenta(r.categoriaVenta);
        return (
          <span
            style={{
              display: "inline-block",
              padding: "3px 9px",
              borderRadius: "999px",
              fontSize: "0.73rem",
              fontWeight: 700,
              color: est.color,
              backgroundColor: est.fondo,
              border: `1px solid ${est.borde}`,
              whiteSpace: "nowrap",
            }}
          >
            {est.etiqueta}
          </span>
        );
      },
    },
    {
      id: "tipoArreglo",
      encabezado: "Tipo de Arreglo",
      valor: (r) => etiquetarTipoArregloVenta(r.tipoArreglo),
      render: (r) => (
        <span
          style={{
            fontSize: "0.78rem",
            fontWeight: 600,
            color: r.tipoArreglo === "POR_CLASIFICAR" ? COLORES.alerta : COLORES.texto,
          }}
        >
          {etiquetarTipoArregloVenta(r.tipoArreglo)}
        </span>
      ),
    },
    {
      id: "clienteDetalle",
      encabezado: "Cliente / Detalle",
      valor: (r) => `${r.clienteNombre || ""} ${r.descripcion}`.trim(),
      render: (r) => (
        <div style={{ maxWidth: "240px" }}>
          <div style={{ fontWeight: 600, fontSize: "0.84rem" }}>
            {r.clienteNombre || "Cliente mostrador"}
          </div>
          <div
            style={{
              fontSize: "0.76rem",
              color: COLORES.subtexto,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {r.descripcion}
          </div>
        </div>
      ),
    },
    {
      id: "registradoPor",
      encabezado: "Registró",
      valor: (r) => r.registradoPorNombre || "Staff",
      render: (r) => (
        <span style={{ fontSize: "0.8rem", fontWeight: 600 }}>
          {r.registradoPorNombre || "Staff"}
        </span>
      ),
    },
    {
      id: "metodoCuenta",
      encabezado: "Método / Cuenta",
      valor: (r) => `${etiquetarMetodoPagoVenta(r.metodoPago)} ${r.cuentaDestino || ""}`.trim(),
      render: (r) => (
        <div>
          <div style={{ fontWeight: 600, fontSize: "0.8rem" }}>
            {etiquetarMetodoPagoVenta(r.metodoPago)}
          </div>
          <div style={{ fontSize: "0.72rem", color: COLORES.subtexto }}>
            {r.cuentaDestino || r.bancoOrigen || "Sin cuenta"}
          </div>
        </div>
      ),
    },
    {
      id: "comprobante",
      encabezado: "Comprobante",
      valor: (r) => r.numeroComprobante || "",
      render: (r) => (
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <span style={{ fontSize: "0.78rem", fontFamily: "monospace" }}>
            {r.numeroComprobante || "—"}
          </span>
          {r.comprobanteUrl && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFotoModalUrl(r.comprobanteUrl);
              }}
              title="Ver foto comprobante"
              aria-label="Ver foto comprobante"
              style={{
                border: `1px solid ${COLORES.borde}`,
                backgroundColor: "#FFFFFF",
                borderRadius: "6px",
                padding: "4px 6px",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              <Eye size={13} />
            </button>
          )}
        </div>
      ),
    },
    {
      id: "total",
      encabezado: "Total",
      valor: (r) => r.montoTotal,
      render: (r) => (
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.9rem", color: COLORES.texto }}>
            {formatearUsd(r.montoTotal)}
          </div>
          {r.recargoPasarela > 0 && (
            <div style={{ fontSize: "0.7rem", color: COLORES.subtexto }}>
              Base {formatearUsd(r.monto)} +{formatearUsd(r.recargoPasarela)}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "estado",
      encabezado: "Estado",
      valor: (r) => etiquetarEstadoVentaManual(r.estado),
      render: (r) => {
        const bg =
          r.estado === "VALIDADA"
            ? COLORES.acentoSuave
            : r.estado === "ANULADA"
              ? COLORES.peligroSuave
              : COLORES.alertaSuave;
        const color =
          r.estado === "VALIDADA"
            ? COLORES.acento
            : r.estado === "ANULADA"
              ? COLORES.peligro
              : COLORES.alerta;
        return (
          <span
            style={{
              display: "inline-block",
              padding: "3px 9px",
              borderRadius: "999px",
              fontSize: "0.74rem",
              fontWeight: 700,
              backgroundColor: bg,
              color,
            }}
          >
            {etiquetarEstadoVentaManual(r.estado)}
          </span>
        );
      },
    },
    {
      id: "acciones",
      encabezado: "Acciones",
      valor: (r) =>
        r.esExequialAuto
          ? r.codigoPedido || "Exequiales"
          : r.esCreditoAuto
            ? r.codigoPedido || "Crédito"
            : r.esPedidoAuto
              ? r.codigoPedido || "Pedido"
              : String(r.secuencial),
      render: (r) =>
        r.esExequialAuto ? (
          <a
            href="/panel/exequiales-admin"
            onClick={(e) => e.stopPropagation()}
            title="Gestionar en Exequiales IESS"
            aria-label="Gestionar en Exequiales IESS"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "5px 9px",
              borderRadius: "7px",
              border: "1px solid #DDD6FE",
              backgroundColor: "#F5F3FF",
              color: "#6D28D9",
              fontSize: "0.75rem",
              fontWeight: 700,
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            <ExternalLink size={13} />
            <span>Exequiales</span>
          </a>
        ) : r.esCreditoAuto ? (
          <a
            href="/panel/cuentas-por-cobrar"
            onClick={(e) => e.stopPropagation()}
            title="Cobrar y gestionar en Cuentas por Cobrar"
            aria-label="Ir a Cuentas por Cobrar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "5px 9px",
              borderRadius: "7px",
              border: "1px solid #FDE047",
              backgroundColor: "#FEFCE8",
              color: "#854D0E",
              fontSize: "0.75rem",
              fontWeight: 700,
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            <ExternalLink size={13} />
            <span>CxC</span>
          </a>
        ) : r.esPedidoAuto ? (
          <a
            href={`/panel/pedidos?pedido=${encodeURIComponent(r.codigoPedido || "")}`}
            onClick={(e) => e.stopPropagation()}
            title="Ver pedido en Pedidos de Tienda"
            aria-label="Ver Pedido"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "5px 9px",
              borderRadius: "7px",
              border: "1px solid #C6DEC9",
              backgroundColor: "#EAF3ED",
              color: "#1F352C",
              fontSize: "0.75rem",
              fontWeight: 700,
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            <ExternalLink size={13} />
            <span>Pedido</span>
          </a>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            {puedeValidar && r.estado === "PENDIENTE_VALIDACION" && (
              <button
                type="button"
                disabled={cambiandoEstadoId === r.id}
                onClick={(e) => {
                  e.stopPropagation();
                  manejarCambiarEstado(r, "VALIDADA");
                }}
                title="Validar transferencia"
                aria-label="Validar transferencia"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "5px 9px",
                  borderRadius: "7px",
                  border: "none",
                  backgroundColor: COLORES.acento,
                  color: "#FFFFFF",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: cambiandoEstadoId === r.id ? "not-allowed" : "pointer",
                  opacity: cambiandoEstadoId === r.id ? 0.75 : 1,
                }}
              >
                {cambiandoEstadoId === r.id ? (
                  <Loader2 size={13} className="eco-spin" />
                ) : (
                  <ThumbsUp size={13} />
                )}
                <span>{cambiandoEstadoId === r.id ? "Validando..." : "Validar"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                abrirModalEditarVenta(r);
              }}
              title="Editar venta"
              aria-label="Editar venta"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "5px 9px",
                borderRadius: "7px",
                border: `1px solid ${COLORES.borde}`,
                backgroundColor: "#FFFFFF",
                color: COLORES.texto,
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Edit3 size={13} />
              <span>Editar</span>
            </button>
          </div>
        ),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", color: COLORES.texto }}>
      {migracionPendiente && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "12px",
            backgroundColor: COLORES.alertaSuave,
            border: "1px solid #FCD34D",
            color: COLORES.alerta,
            fontSize: "0.86rem",
            fontWeight: 600,
          }}
        >
          Falta aplicar la migración de `com_venta_manual` en la base de datos.
        </div>
      )}

      {mensajeEstado && (
        <div
          style={{
            padding: "11px 14px",
            borderRadius: "10px",
            backgroundColor:
              mensajeEstado.tipo === "ok" ? COLORES.acentoSuave : COLORES.peligroSuave,
            border: `1px solid ${
              mensajeEstado.tipo === "ok" ? "#A7F3D0" : "#FCA5A5"
            }`,
            color: mensajeEstado.tipo === "ok" ? COLORES.acento : COLORES.peligro,
            fontSize: "0.86rem",
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <span>{mensajeEstado.texto}</span>
          <button
            type="button"
            onClick={() => setMensajeEstado(null)}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "inherit",
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Barra superior: pestañas + botón Nueva Venta */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setPestana("ventas")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 14px",
              borderRadius: "10px",
              border: `1px solid ${pestana === "ventas" ? COLORES.primario : COLORES.borde}`,
              backgroundColor: pestana === "ventas" ? COLORES.primario : "#FFFFFF",
              color: pestana === "ventas" ? "#FFFFFF" : COLORES.texto,
              fontSize: "0.85rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Receipt size={16} />
            <span>Ventas y Transferencias</span>
          </button>

          <button
            type="button"
            onClick={() => setPestana("estadisticas")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 14px",
              borderRadius: "10px",
              border: `1px solid ${
                pestana === "estadisticas" ? COLORES.primario : COLORES.borde
              }`,
              backgroundColor: pestana === "estadisticas" ? COLORES.primario : "#FFFFFF",
              color: pestana === "estadisticas" ? "#FFFFFF" : COLORES.texto,
              fontSize: "0.85rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <BarChart3 size={16} />
            <span>Estadísticas y KPIs</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => abrirModalNuevaVenta("SIMPLE")}
          title="Registrar nueva venta"
          aria-label="Registrar nueva venta"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "10px 16px",
            borderRadius: "10px",
            border: "none",
            backgroundColor: COLORES.primario,
            color: "#FFFFFF",
            fontSize: "0.88rem",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <Plus size={17} />
          <span>Nueva Venta</span>
        </button>
      </div>

      {/* KPIs de Resumen */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: "12px",
        }}
      >
        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "14px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: COLORES.subtexto, fontWeight: 600 }}>
            Total Vendido (Activas)
          </div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, marginTop: "4px" }}>
            {formatearUsd(kpis.totalVendido)}
          </div>
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, marginTop: "4px" }}>
            {kpis.cantidadActivas} ventas · Ticket prom. {formatearUsd(kpis.ticketPromedio)}
          </div>
        </div>

        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "14px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: COLORES.acento, fontWeight: 700 }}>
            Validadas 👍
          </div>
          <div
            style={{
              fontSize: "1.45rem",
              fontWeight: 800,
              color: COLORES.acento,
              marginTop: "4px",
            }}
          >
            {formatearUsd(kpis.totalValidado)}
          </div>
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, marginTop: "4px" }}>
            {kpis.cantidadValidadas} confirmadas ({kpis.pctValidado.toFixed(0)}%)
          </div>
        </div>

        <div
          style={{
            backgroundColor: kpis.cantidadPendientes > 0 ? COLORES.alertaSuave : COLORES.tarjeta,
            border: `1px solid ${kpis.cantidadPendientes > 0 ? "#FCD34D" : COLORES.borde}`,
            borderRadius: "14px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: COLORES.alerta, fontWeight: 700 }}>
            Pendientes Validar
          </div>
          <div
            style={{
              fontSize: "1.45rem",
              fontWeight: 800,
              color: COLORES.alerta,
              marginTop: "4px",
            }}
          >
            {formatearUsd(kpis.totalPendiente)}
          </div>
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, marginTop: "4px" }}>
            {kpis.cantidadPendientes} comprobantes por confirmar
          </div>
        </div>

        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "14px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.78rem", color: COLORES.subtexto, fontWeight: 600 }}>
            Ventas de Hoy
          </div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, marginTop: "4px" }}>
            {formatearUsd(kpis.totalHoy)}
          </div>
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, marginTop: "4px" }}>
            {kpis.cantidadHoy} ventas registradas hoy
          </div>
        </div>
      </div>

      {/* Filtros reactivos */}
      <div
        style={{
          backgroundColor: COLORES.tarjeta,
          border: `1px solid ${COLORES.borde}`,
          borderRadius: "14px",
          padding: "14px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          {(
            [
              { id: "hoy", etiqueta: "Hoy" },
              { id: "ayer", etiqueta: "Ayer" },
              { id: "semana", etiqueta: "Últimos 7 días" },
              { id: "mes", etiqueta: "Este mes" },
              { id: "todo", etiqueta: "Todo" },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => aplicarPeriodoRapido(p.id)}
              style={{
                padding: "6px 11px",
                borderRadius: "999px",
                border: `1px solid ${periodoRapido === p.id ? COLORES.primario : COLORES.borde}`,
                backgroundColor: periodoRapido === p.id ? COLORES.primarioSuave : "#FFFFFF",
                color: periodoRapido === p.id ? COLORES.primario : COLORES.texto,
                fontSize: "0.78rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {p.etiqueta}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            onClick={() => setFiltroCategoria("TODOS")}
            style={{
              padding: "5px 11px",
              borderRadius: "999px",
              border: `1px solid ${filtroCategoria === "TODOS" ? COLORES.texto : COLORES.borde}`,
              backgroundColor: filtroCategoria === "TODOS" ? COLORES.texto : "#FFFFFF",
              color: filtroCategoria === "TODOS" ? "#FFFFFF" : COLORES.texto,
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Todas ({ventas.filter((v) => v.estado !== "ANULADA").length})
          </button>
          {CATEGORIAS_VENTA.map((cat) => {
            const activo = filtroCategoria === cat.codigo;
            const totalCat = conteosPorCategoria.get(cat.codigo) || 0;
            return (
              <button
                key={cat.codigo}
                type="button"
                onClick={() => setFiltroCategoria(cat.codigo)}
                style={{
                  padding: "5px 11px",
                  borderRadius: "999px",
                  border: `1px solid ${activo ? cat.color : cat.borde}`,
                  backgroundColor: activo ? cat.color : cat.fondo,
                  color: activo ? "#FFFFFF" : cat.color,
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {cat.etiqueta} ({totalCat})
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))",
            gap: "10px",
          }}
        >
          <div>
            <label style={estiloLabel}>Buscar</label>
            <div style={{ position: "relative" }}>
              <Search
                size={14}
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "11px",
                  color: COLORES.subtexto,
                }}
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Cliente, orden OT, comp..."
                style={{ ...estiloInput, paddingLeft: "30px" }}
              />
            </div>
          </div>

          <div>
            <label style={estiloLabel}>Categoría</label>
            <select
              value={filtroCategoria}
              onChange={(e) => setFiltroCategoria(e.target.value)}
              style={estiloInput}
            >
              <option value="TODOS">Todas</option>
              {CATEGORIAS_VENTA.map((c) => (
                <option key={c.codigo} value={c.codigo}>
                  {c.etiqueta}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={estiloLabel}>Estado</label>
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              style={estiloInput}
            >
              <option value="TODOS">Todos</option>
              {ESTADOS_VENTA_MANUAL.map((e) => (
                <option key={e.codigo} value={e.codigo}>
                  {e.etiqueta}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={estiloLabel}>Tipo de Arreglo</label>
            <select
              value={filtroTipoArreglo}
              onChange={(e) => setFiltroTipoArreglo(e.target.value)}
              style={estiloInput}
            >
              <option value="TODOS">Todos</option>
              {TIPOS_ARREGLO_VENTA.map((t) => (
                <option key={t.codigo} value={t.codigo}>
                  {t.etiqueta}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={estiloLabel}>Método Pago</label>
            <select
              value={filtroMetodo}
              onChange={(e) => setFiltroMetodo(e.target.value)}
              style={estiloInput}
            >
              <option value="TODOS">Todos</option>
              {METODOS_PAGO_VENTA.map((m) => (
                <option key={m.codigo} value={m.codigo}>
                  {m.etiqueta}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={estiloLabel}>Registró</label>
            <select
              value={filtroRegistradoPor}
              onChange={(e) => setFiltroRegistradoPor(e.target.value)}
              style={estiloInput}
            >
              <option value="TODOS">Todos</option>
              {registradoresUnicos.map((nombre) => (
                <option key={nombre} value={nombre}>
                  {nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={estiloLabel}>Desde</label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => {
                setFechaDesde(e.target.value);
                setPeriodoRapido("todo");
              }}
              style={estiloInput}
            />
          </div>

          <div>
            <label style={estiloLabel}>Hasta</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => {
                setFechaHasta(e.target.value);
                setPeriodoRapido("todo");
              }}
              style={estiloInput}
            />
          </div>
        </div>
      </div>

      {/* Pestaña 1: Listado DataGrid */}
      {pestana === "ventas" ? (
        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "14px",
            padding: "12px",
          }}
        >
          <DataGrid
            columnas={columnas}
            filas={ventasFiltradas}
            idFila={(r) => r.id}
            nombreExportacion={`ventas-manuales-${negocio}`}
            alHacerDobleClickFila={(r: VentaManualRegistro) => abrirModalEditarVenta(r)}
            contenidoExpandible={(r) => (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "16px",
                  padding: "10px",
                  backgroundColor: COLORES.fondo,
                  borderRadius: "10px",
                  fontSize: "0.82rem",
                }}
              >
                {r.comprobanteUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={r.comprobanteUrl}
                    alt="Comprobante venta"
                    onClick={() => setFotoModalUrl(r.comprobanteUrl)}
                    style={{
                      width: "92px",
                      height: "92px",
                      objectFit: "cover",
                      borderRadius: "8px",
                      border: `1px solid ${COLORES.borde}`,
                      cursor: "pointer",
                    }}
                  />
                )}
                <div style={{ flex: "1 1 260px", display: "grid", gap: "4px" }}>
                  <div>
                    <strong>Categoría:</strong> {etiquetarCategoriaVenta(r.categoriaVenta)}
                  </div>
                  {r.esExequialAuto ? (
                    <>
                      <div>
                        <strong>Orden Exequial:</strong> {r.codigoPedido || "—"} ·{" "}
                        <strong>Sala:</strong> {r.salaServicio || "Capilla / Oficina"}
                      </div>
                      <div>
                        <strong>Coordinador IESS:</strong> {r.coordinadorNombre || "Exequiales IESS"}
                      </div>
                      <div>
                        <strong>Tarifa convenio:</strong> {formatearUsd(r.montoTotal)} ·{" "}
                        <strong>Facturación:</strong>{" "}
                        {r.facturaReferencia || "Pendiente de facturación quincenal"}
                      </div>
                    </>
                  ) : r.esCreditoAuto ? (
                    <>
                      <div>
                        <strong>Cobro de Valores Pendientes (CxC):</strong>{" "}
                        {r.codigoPedido || "Cartera VIP"} · <strong>Fecha pago:</strong>{" "}
                        {r.fechaVenta}
                      </div>
                      <div>
                        <strong>Cobrado:</strong> {formatearUsd(r.montoTotal)} ·{" "}
                        <strong>Estado:</strong> {r.validadoPorNombre || "Cobro CxC"} ·{" "}
                        <strong>Comprobante:</strong> {r.numeroComprobante || "—"}
                      </div>
                    </>
                  ) : r.esPedidoAuto ? (
                    <>
                      <div>
                        <strong>Pedido de Tienda:</strong> {r.codigoPedido || "—"} ·{" "}
                        <strong>Método:</strong> {r.metodoPago}
                      </div>
                      <div>
                        <strong>Estado:</strong>{" "}
                        {r.estado === "VALIDADA"
                          ? r.validadoPorNombre || "Pago Confirmado"
                          : "Pago Pendiente por Confirmar"}
                      </div>
                    </>
                  ) : (
                    <>
                      <div>
                        <strong>Cuenta destino:</strong> {r.cuentaDestino || "—"}
                      </div>
                      <div>
                        <strong>Banco emisor:</strong> {r.bancoOrigen || "—"}
                      </div>
                      <div>
                        <strong>Validación:</strong>{" "}
                        {r.validadoPorNombre
                          ? `${r.validadoPorNombre} (${r.validadoEn ? r.validadoEn.slice(0, 16).replace("T", " ") : ""})`
                          : "Pendiente de confirmación bancaria"}
                      </div>
                    </>
                  )}
                  {r.fuenteWhatsapp && (
                    <div>
                      <strong>Grupo WhatsApp referencia:</strong> {r.fuenteWhatsapp}
                    </div>
                  )}
                  {r.notas && (
                    <div>
                      <strong>Notas:</strong> {r.notas}
                    </div>
                  )}
                </div>
              </div>
            )}
          />
        </div>
      ) : (
        /* Pestaña 2: Estadísticas y KPIs */
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "14px",
            }}
          >
            {/* Ranking por Categoría */}
            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "14px",
                padding: "16px",
              }}
            >
              <h3 style={{ margin: "0 0 12px 0", fontSize: "0.95rem", fontWeight: 700 }}>
                Ventas por Categoría
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {analiticaDetallada.porCategoria.map((item) => {
                  const pct = (item.total / analiticaDetallada.totalGlobal) * 100;
                  return (
                    <div key={item.codigo}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.82rem",
                          marginBottom: "4px",
                        }}
                      >
                        <span style={{ fontWeight: 700, color: item.color }}>
                          {item.etiqueta} ({item.cantidad})
                        </span>
                        <span style={{ fontWeight: 700 }}>
                          {formatearUsd(item.total)} ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div
                        style={{
                          height: "8px",
                          borderRadius: "999px",
                          backgroundColor: COLORES.fondo,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.max(4, pct)}%`,
                            height: "100%",
                            backgroundColor: item.color,
                            borderRadius: "999px",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Ranking por Tipo de Arreglo */}
            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "14px",
                padding: "16px",
              }}
            >
              <h3 style={{ margin: "0 0 12px 0", fontSize: "0.95rem", fontWeight: 700 }}>
                Ventas por Tipo de Arreglo
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {analiticaDetallada.porTipo.map((item) => {
                  const pct = (item.total / analiticaDetallada.totalGlobal) * 100;
                  return (
                    <div key={item.codigo}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.82rem",
                          marginBottom: "4px",
                        }}
                      >
                        <span style={{ fontWeight: 600 }}>
                          {item.etiqueta} ({item.cantidad})
                        </span>
                        <span style={{ fontWeight: 700 }}>
                          {formatearUsd(item.total)} ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div
                        style={{
                          height: "8px",
                          borderRadius: "999px",
                          backgroundColor: COLORES.fondo,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.max(4, pct)}%`,
                            height: "100%",
                            backgroundColor: COLORES.primario,
                            borderRadius: "999px",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cuadre por Cuenta Destino */}
            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "14px",
                padding: "16px",
              }}
            >
              <h3 style={{ margin: "0 0 12px 0", fontSize: "0.95rem", fontWeight: 700 }}>
                Ingresos por Cuenta / Método
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {analiticaDetallada.porCuenta.map((item) => {
                  const pct = (item.total / analiticaDetallada.totalGlobal) * 100;
                  return (
                    <div
                      key={item.clave}
                      style={{
                        padding: "9px 11px",
                        borderRadius: "10px",
                        backgroundColor: COLORES.fondo,
                        border: `1px solid ${COLORES.borde}`,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          fontSize: "0.82rem",
                          gap: "8px",
                        }}
                      >
                        <span style={{ fontWeight: 700 }}>{item.clave}</span>
                        <span style={{ fontWeight: 800, color: COLORES.acento }}>
                          {formatearUsd(item.total)}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: "0.74rem",
                          color: COLORES.subtexto,
                          marginTop: "3px",
                        }}
                      >
                        {item.cantidad} ops · {item.validadas} validadas · {item.pendientes}{" "}
                        pendientes ({pct.toFixed(0)}%)
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quién Registra */}
            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "14px",
                padding: "16px",
              }}
            >
              <h3 style={{ margin: "0 0 12px 0", fontSize: "0.95rem", fontWeight: 700 }}>
                Registro por Responsable
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {analiticaDetallada.porRegistrador.map((item) => (
                  <div
                    key={item.nombre}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "8px 10px",
                      borderRadius: "10px",
                      backgroundColor: COLORES.fondo,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.84rem" }}>{item.nombre}</div>
                      <div style={{ fontSize: "0.74rem", color: COLORES.subtexto }}>
                        {item.cantidad} total · {item.conFoto} con foto · {item.simples} simples
                      </div>
                    </div>
                    <div style={{ fontWeight: 800, fontSize: "0.9rem" }}>
                      {formatearUsd(item.total)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Por Franja Horaria y Por Día */}
            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "14px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700 }}>
                Franjas Horarias y Evolución Diaria
              </h3>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {analiticaDetallada.porFranja.map((f) => (
                  <div
                    key={f.franja}
                    style={{
                      padding: "7px 10px",
                      borderRadius: "8px",
                      backgroundColor: COLORES.fondo,
                      border: `1px solid ${COLORES.borde}`,
                      fontSize: "0.76rem",
                    }}
                  >
                    <strong>{f.franja}:</strong> {formatearUsd(f.total)} ({f.cantidad})
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {analiticaDetallada.porDia.slice(0, 14).map((d) => (
                  <div key={d.fecha}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.78rem",
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>
                        {d.fecha} ({d.cantidad} · 👍 {d.validadas})
                      </span>
                      <span style={{ fontWeight: 700 }}>{formatearUsd(d.total)}</span>
                    </div>
                    <div
                      style={{
                        height: "6px",
                        borderRadius: "999px",
                        backgroundColor: COLORES.fondo,
                        marginTop: "3px",
                      }}
                    >
                      <div
                        style={{
                          width: `${Math.max(5, (d.total / analiticaDetallada.maxDia) * 100)}%`,
                          height: "100%",
                          borderRadius: "999px",
                          backgroundColor: COLORES.acento,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Venta */}
      {modalAbierto && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(25, 22, 18, 0.55)",
            zIndex: 90,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "14px",
          }}
        >
          <div
            style={{
              backgroundColor: COLORES.tarjeta,
              borderRadius: "16px",
              width: "100%",
              maxWidth: "700px",
              maxHeight: "92vh",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Cabecera fija del modal */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                padding: "16px 18px 12px",
                borderBottom: `1px solid ${COLORES.borde}`,
                flexShrink: 0,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800 }}>
                  {ventaEditandoId ? "Editar Venta del Local" : "Registrar Venta del Local"}
                </h2>
                <div
                  style={{
                    fontSize: "0.76rem",
                    color: COLORES.subtexto,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    marginTop: "3px",
                  }}
                >
                  <UserCheck size={13} />
                  <span>Registra: {usuarioActualNombre || "Staff activo"}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                aria-label="Cerrar modal"
                style={{
                  border: `1px solid ${COLORES.borde}`,
                  backgroundColor: "#FFFFFF",
                  borderRadius: "8px",
                  padding: "6px",
                  cursor: "pointer",
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Cuerpo scrollable del modal */}
            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "14px 18px",
                display: "flex",
                flexDirection: "column",
                gap: "14px",
              }}
            >
              {/* Selector de 2 opciones para registro: Simple vs Con Foto (IA) */}
              {!ventaEditandoId && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setModoRegistro("SIMPLE");
                      setFFotoDataUrl(null);
                      setFFotoUrlExistente(null);
                      setResumenIa(null);
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "2px",
                      padding: "10px 8px",
                      borderRadius: "10px",
                      border: `1px solid ${
                        modoRegistro === "SIMPLE" ? COLORES.primario : COLORES.borde
                      }`,
                      backgroundColor:
                        modoRegistro === "SIMPLE" ? COLORES.primarioSuave : "#FFFFFF",
                      color: modoRegistro === "SIMPLE" ? COLORES.primario : COLORES.texto,
                      cursor: "pointer",
                    }}
                  >
                    <span style={{ fontSize: "0.86rem", fontWeight: 800 }}>1) Simple</span>
                    <span style={{ fontSize: "0.72rem", opacity: 0.82 }}>
                      Solo valor y tipo de arreglo
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setModoRegistro("COMPROBANTE");
                      if (fMetodoPago === "EFECTIVO") {
                        setFMetodoPago("DEUNA");
                        setFBancoOrigen("DeUna!");
                        setFCuentaDestino(CUENTAS_DESTINO_VENTA[1]);
                      }
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "2px",
                      padding: "10px 8px",
                      borderRadius: "10px",
                      border: `1px solid ${
                        modoRegistro === "COMPROBANTE" ? COLORES.acento : COLORES.borde
                      }`,
                      backgroundColor:
                        modoRegistro === "COMPROBANTE" ? COLORES.acentoSuave : "#FFFFFF",
                      color: modoRegistro === "COMPROBANTE" ? COLORES.acento : COLORES.texto,
                      cursor: "pointer",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "0.86rem",
                        fontWeight: 800,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <Camera size={14} />
                      <span>2) Con Foto (IA)</span>
                    </span>
                    <span style={{ fontSize: "0.72rem", opacity: 0.82 }}>
                      Lee todos los campos del comprobante
                    </span>
                  </button>
                </div>
              )}

              {modoRegistro === "SIMPLE" && !ventaEditandoId ? (
                <>
                  {/* Modo 1 — Simple: Valor + Tipo de Arreglo */}
                    <div>
                      <label style={estiloLabel}>Valor de la Venta ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        autoFocus
                        value={fMonto}
                        onChange={(e) => setFMonto(e.target.value)}
                        placeholder="0.00"
                        style={{
                          ...estiloInput,
                          fontSize: "1.35rem",
                          fontWeight: 800,
                          padding: "12px 14px",
                        }}
                      />
                    </div>

                    <div>
                      <label style={estiloLabel}>Categoría de Venta</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {CATEGORIAS_VENTA.filter(
                          (c) => c.codigo !== "EXEQUIALES" && c.codigo !== "COBRO_CXC"
                        ).map((c) => {
                          const activo = fCategoriaVenta === c.codigo;
                          return (
                            <button
                              key={c.codigo}
                              type="button"
                              onClick={() => {
                                setFCategoriaVenta(c.codigo);
                                setCategoriaTocadoManual(true);
                              }}
                              style={{
                                padding: "6px 11px",
                                borderRadius: "999px",
                                border: `1px solid ${activo ? c.color : c.borde}`,
                                backgroundColor: activo ? c.color : c.fondo,
                                color: activo ? "#FFFFFF" : c.color,
                                fontSize: "0.78rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              {c.etiqueta}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label style={estiloLabel}>Tipo de Arreglo (para estadísticas)</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {TIPOS_ARREGLO_VENTA.map((t) => {
                          const activo = fTipoArreglo === t.codigo;
                          return (
                            <button
                              key={t.codigo}
                              type="button"
                              onClick={() => {
                                setFTipoArreglo(t.codigo);
                                if (!categoriaTocadoManual) {
                                  setFCategoriaVenta(inferirCategoriaPorTipoArreglo(t.codigo));
                                }
                              }}
                            style={{
                              padding: "6px 11px",
                              borderRadius: "999px",
                              border: `1px solid ${activo ? COLORES.primario : COLORES.borde}`,
                              backgroundColor: activo ? COLORES.primario : "#FFFFFF",
                              color: activo ? "#FFFFFF" : COLORES.texto,
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {t.etiqueta}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label style={estiloLabel}>Método de Pago</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {(
                        [
                          { codigo: "EFECTIVO", etiqueta: "Efectivo" },
                          { codigo: "DEUNA", etiqueta: "Deuna!" },
                          { codigo: "TRANSFERENCIA", etiqueta: "Transferencia" },
                          { codigo: "TARJETA_PAYPHONE", etiqueta: "Tarjeta" },
                        ] as const
                      ).map((m) => {
                        const activo = fMetodoPago === m.codigo;
                        return (
                          <button
                            key={m.codigo}
                            type="button"
                            onClick={() => {
                              setFMetodoPago(m.codigo);
                              setFCuentaDestino(cuentaDefectoPorMetodo(m.codigo));
                            }}
                            style={{
                              padding: "6px 12px",
                              borderRadius: "999px",
                              border: `1px solid ${activo ? COLORES.acento : COLORES.borde}`,
                              backgroundColor: activo ? COLORES.acentoSuave : "#FFFFFF",
                              color: activo ? COLORES.acento : COLORES.texto,
                              fontSize: "0.78rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {m.etiqueta}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Modo 2 — Con Foto (IA) o Edición: captura + lectura de todos los campos */}
                  <div
                    style={{
                      padding: "12px",
                      borderRadius: "12px",
                      backgroundColor: COLORES.fondo,
                      border: `1px dashed ${COLORES.borde}`,
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 12px",
                          borderRadius: "9px",
                          backgroundColor: COLORES.primario,
                          color: "#FFFFFF",
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          cursor: ocupadoImagen ? "not-allowed" : "pointer",
                          opacity: ocupadoImagen ? 0.7 : 1,
                          pointerEvents: ocupadoImagen ? "none" : "auto",
                        }}
                      >
                        {ocupadoImagen ? (
                          <Loader2 size={15} className="eco-spin" />
                        ) : (
                          <Camera size={15} />
                        )}
                        <span>{ocupadoImagen ? "Procesando..." : "Tomar Foto"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          disabled={ocupadoImagen}
                          onChange={manejarSeleccionFoto}
                          style={{ display: "none" }}
                        />
                      </label>

                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 12px",
                          borderRadius: "9px",
                          backgroundColor: "#FFFFFF",
                          border: `1px solid ${COLORES.borde}`,
                          color: COLORES.texto,
                          fontSize: "0.82rem",
                          fontWeight: 700,
                          cursor: ocupadoImagen ? "not-allowed" : "pointer",
                          opacity: ocupadoImagen ? 0.7 : 1,
                          pointerEvents: ocupadoImagen ? "none" : "auto",
                        }}
                      >
                        <Upload size={15} />
                        <span>Subir Foto</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={ocupadoImagen}
                          onChange={manejarSeleccionFoto}
                          style={{ display: "none" }}
                        />
                      </label>

                      {fFotoDataUrl && (
                        <button
                          type="button"
                          disabled={ocupadoImagen}
                          onClick={() => ejecutarLecturaIa()}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "8px 12px",
                            borderRadius: "9px",
                            border: `1px solid ${COLORES.primario}`,
                            backgroundColor: COLORES.primarioSuave,
                            color: COLORES.primario,
                            fontSize: "0.82rem",
                            fontWeight: 700,
                            cursor: ocupadoImagen ? "not-allowed" : "pointer",
                            opacity: ocupadoImagen ? 0.7 : 1,
                          }}
                        >
                          {ocupadoImagen ? (
                            <Loader2 size={15} className="eco-spin" />
                          ) : (
                            <Sparkles size={15} />
                          )}
                          <span>{ocupadoImagen ? "Leyendo..." : "Leer con IA"}</span>
                        </button>
                      )}
                    </div>

                    {ocupadoImagen && (
                      <div
                        role="status"
                        aria-live="polite"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                          padding: "10px 12px",
                          borderRadius: "10px",
                          backgroundColor: COLORES.primarioSuave,
                          border: "1px solid #DFC4CF",
                          color: COLORES.primario,
                          fontSize: "0.82rem",
                          fontWeight: 700,
                        }}
                      >
                        <Loader2 size={18} className="eco-spin" style={{ flexShrink: 0 }} />
                        <span>
                          {procesandoFoto === "preparando"
                            ? "Optimizando imagen del comprobante..."
                            : "Subiendo comprobante y leyendo datos con ARIA..."}
                        </span>
                      </div>
                    )}

                    {(fFotoDataUrl || fFotoUrlExistente) && (
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div
                          style={{
                            position: "relative",
                            width: "84px",
                            height: "84px",
                            flexShrink: 0,
                          }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={fFotoDataUrl || fFotoUrlExistente || ""}
                            alt="Comprobante de venta"
                            style={{
                              width: "84px",
                              height: "84px",
                              objectFit: "cover",
                              borderRadius: "8px",
                              border: `1px solid ${COLORES.borde}`,
                            }}
                          />
                          {ocupadoImagen && (
                            <div
                              style={{
                                position: "absolute",
                                inset: 0,
                                borderRadius: "8px",
                                backgroundColor: "rgba(25, 22, 18, 0.55)",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Loader2 size={24} className="eco-spin" color="#FFFFFF" />
                            </div>
                          )}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: COLORES.subtexto }}>
                          {ocupadoImagen
                            ? "Procesando imagen, los campos se llenarán automáticamente..."
                            : resumenIa || "Comprobante cargado listo para guardar."}
                        </div>
                      </div>
                    )}

                    {!fFotoDataUrl && !fFotoUrlExistente && resumenIa && (
                      <div style={{ fontSize: "0.78rem", color: COLORES.alerta }}>
                        {resumenIa}
                      </div>
                    )}
                  </div>

                  {/* Chips rápidos Categoría y Tipo de Arreglo para estadísticas */}
                  <div>
                    <label style={estiloLabel}>Categoría de Venta</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {CATEGORIAS_VENTA.filter(
                        (c) =>
                          Boolean(ventaEditandoId) ||
                          (c.codigo !== "EXEQUIALES" && c.codigo !== "COBRO_CXC")
                      ).map((c) => {
                        const activo = fCategoriaVenta === c.codigo;
                        return (
                          <button
                            key={c.codigo}
                            type="button"
                            onClick={() => {
                              setFCategoriaVenta(c.codigo);
                              setCategoriaTocadoManual(true);
                            }}
                            style={{
                              padding: "5px 10px",
                              borderRadius: "999px",
                              border: `1px solid ${activo ? c.color : c.borde}`,
                              backgroundColor: activo ? c.color : c.fondo,
                              color: activo ? "#FFFFFF" : c.color,
                              fontSize: "0.76rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            {c.etiqueta}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label style={estiloLabel}>Tipo de Arreglo (para estadísticas)</label>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      {TIPOS_ARREGLO_VENTA.map((t) => {
                        const activo = fTipoArreglo === t.codigo;
                        return (
                          <button
                            key={t.codigo}
                            type="button"
                            onClick={() => {
                              setFTipoArreglo(t.codigo);
                              if (!categoriaTocadoManual) {
                                setFCategoriaVenta(inferirCategoriaPorTipoArreglo(t.codigo));
                              }
                            }}
                            style={{
                              padding: "5px 10px",
                              borderRadius: "999px",
                              border: `1px solid ${activo ? COLORES.primario : COLORES.borde}`,
                              backgroundColor: activo ? COLORES.primario : "#FFFFFF",
                              color: activo ? "#FFFFFF" : COLORES.texto,
                              fontSize: "0.76rem",
                              fontWeight: 600,
                              cursor: "pointer",
                            }}
                          >
                            {t.etiqueta}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Datos extraídos de la imagen / editables */}
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <label style={estiloLabel}>Valor Venta ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={fMonto}
                        onChange={(e) => setFMonto(e.target.value)}
                        placeholder="0.00"
                        style={{ ...estiloInput, fontWeight: 700 }}
                      />
                    </div>

                    <div>
                      <label style={estiloLabel}>Recargo Pasarela ($)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={fRecargo}
                        onChange={(e) => setFRecargo(e.target.value)}
                        placeholder="0.00"
                        style={estiloInput}
                      />
                    </div>

                    <div>
                      <label style={estiloLabel}>Total Recibido</label>
                      <div
                        style={{
                          ...estiloInput,
                          backgroundColor: COLORES.fondo,
                          fontWeight: 800,
                          color: COLORES.acento,
                        }}
                      >
                        {formatearUsd(totalCalculado)}
                      </div>
                    </div>

                    <div>
                      <label style={estiloLabel}>Fecha</label>
                      <input
                        type="date"
                        value={fFecha}
                        onChange={(e) => setFFecha(e.target.value)}
                        style={estiloInput}
                      />
                    </div>

                    <div>
                      <label style={estiloLabel}>Hora</label>
                      <input
                        type="time"
                        value={fHora}
                        onChange={(e) => setFHora(e.target.value)}
                        style={estiloInput}
                      />
                    </div>

                    <div>
                      <label style={estiloLabel}>Método de Pago</label>
                      <select
                        value={fMetodoPago}
                        onChange={(e) => setFMetodoPago(e.target.value as MetodoPagoVenta)}
                        style={estiloInput}
                      >
                        {METODOS_PAGO_VENTA.map((m) => (
                          <option key={m.codigo} value={m.codigo}>
                            {m.etiqueta}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <label style={estiloLabel}>Cuenta Destino Tinkay</label>
                      <select
                        value={
                          CUENTAS_DESTINO_VENTA.includes(
                            fCuentaDestino as (typeof CUENTAS_DESTINO_VENTA)[number]
                          )
                            ? fCuentaDestino
                            : "Otra Cuenta"
                        }
                        onChange={(e) => setFCuentaDestino(e.target.value)}
                        style={estiloInput}
                      >
                        {CUENTAS_DESTINO_VENTA.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={estiloLabel}>Banco / App Emisora</label>
                      <input
                        type="text"
                        value={fBancoOrigen}
                        onChange={(e) => setFBancoOrigen(e.target.value)}
                        placeholder="Pichincha, DeUna!, Produbanco..."
                        style={estiloInput}
                      />
                    </div>

                    <div>
                      <label style={estiloLabel}>Nro. Comprobante</label>
                      <input
                        type="text"
                        value={fNumComprobante}
                        onChange={(e) => setFNumComprobante(e.target.value)}
                        placeholder="Nro. transacción"
                        style={estiloInput}
                      />
                    </div>

                    <div>
                      <label style={estiloLabel}>Cliente / Ordenante</label>
                      <input
                        type="text"
                        value={fClienteNombre}
                        onChange={(e) => setFClienteNombre(e.target.value)}
                        placeholder="Nombre quien transfiere o mostrador"
                        style={estiloInput}
                      />
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    <div>
                      <label style={estiloLabel}>Detalle / Descripción</label>
                      <input
                        type="text"
                        value={fDescripcion}
                        onChange={(e) => setFDescripcion(e.target.value)}
                        placeholder="Ej. Bouquet 25 rosas, Pedestal vendido..."
                        style={estiloInput}
                      />
                    </div>
                    <div>
                      <label style={estiloLabel}>Notas internas</label>
                      <input
                        type="text"
                        value={fNotas}
                        onChange={(e) => setFNotas(e.target.value)}
                        placeholder="Observación opcional"
                        style={estiloInput}
                      />
                    </div>
                  </div>
                </>
              )}

              {confirmacionDuplicado && (
                <div
                  style={{
                    padding: "11px 12px",
                    borderRadius: "10px",
                    backgroundColor: COLORES.alertaSuave,
                    border: "1px solid #FCD34D",
                    color: COLORES.alerta,
                    fontSize: "0.82rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div>
                    Posible duplicado detectado: ya existe el registro #{confirmacionDuplicado.secuencial}{" "}
                    del {confirmacionDuplicado.fechaVenta} por{" "}
                    {formatearUsd(confirmacionDuplicado.montoTotal)} (comp.{" "}
                    {confirmacionDuplicado.numeroComprobante || "sin número"}).
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => manejarGuardarVenta(true)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: COLORES.alerta,
                        color: "#FFFFFF",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        cursor: guardando ? "not-allowed" : "pointer",
                        opacity: guardando ? 0.75 : 1,
                      }}
                    >
                      {guardando && <Loader2 size={14} className="eco-spin" />}
                      <span>{guardando ? "Guardando..." : "Guardar Igual"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmacionDuplicado(null)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "8px",
                        border: `1px solid ${COLORES.borde}`,
                        backgroundColor: "#FFFFFF",
                        fontSize: "0.78rem",
                        cursor: "pointer",
                      }}
                    >
                      Revisar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Pie fijo del modal */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
                borderTop: `1px solid ${COLORES.borde}`,
                padding: "12px 18px 16px",
                backgroundColor: COLORES.tarjeta,
                flexShrink: 0,
              }}
            >
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {ventaEditandoId && puedeValidar && (
                  <>
                    <button
                      type="button"
                      disabled={cambiandoEstadoId !== null}
                      onClick={async () => {
                        const actual = ventas.find((x) => x.id === ventaEditandoId);
                        if (actual) {
                          await manejarCambiarEstado(actual, "VALIDADA");
                        }
                        setModalAbierto(false);
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "8px 12px",
                        borderRadius: "9px",
                        border: "none",
                        backgroundColor: COLORES.acento,
                        color: "#FFFFFF",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor: cambiandoEstadoId !== null ? "not-allowed" : "pointer",
                        opacity: cambiandoEstadoId !== null ? 0.75 : 1,
                      }}
                    >
                      {cambiandoEstadoId === ventaEditandoId ? (
                        <Loader2 size={14} className="eco-spin" />
                      ) : (
                        <CheckCircle2 size={14} />
                      )}
                      <span>
                        {cambiandoEstadoId === ventaEditandoId ? "Validando..." : "Validar 👍"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={cambiandoEstadoId !== null}
                      onClick={async () => {
                        const actual = ventas.find((x) => x.id === ventaEditandoId);
                        if (actual) {
                          await manejarCambiarEstado(actual, "ANULADA");
                        }
                        setModalAbierto(false);
                      }}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "8px 12px",
                        borderRadius: "9px",
                        border: `1px solid ${COLORES.borde}`,
                        backgroundColor: COLORES.peligroSuave,
                        color: COLORES.peligro,
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor: cambiandoEstadoId !== null ? "not-allowed" : "pointer",
                        opacity: cambiandoEstadoId !== null ? 0.75 : 1,
                      }}
                    >
                      {cambiandoEstadoId === ventaEditandoId ? (
                        <Loader2 size={14} className="eco-spin" />
                      ) : (
                        <XCircle size={14} />
                      )}
                      <span>Anular</span>
                    </button>
                  </>
                )}

                {ventaEditandoId && puedeEliminar && (
                  <button
                    type="button"
                    onClick={() => {
                      const actual = ventas.find((x) => x.id === ventaEditandoId);
                      if (actual) {
                        setTextoConfirmEliminar("");
                        setVentaPorEliminar(actual);
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "8px 12px",
                      borderRadius: "9px",
                      border: `1px solid ${COLORES.borde}`,
                      backgroundColor: "#FFFFFF",
                      color: COLORES.peligro,
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <Trash2 size={14} />
                    <span>Eliminar</span>
                  </button>
                )}
              </div>

              <div style={{ display: "flex", gap: "8px", marginLeft: "auto" }}>
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  style={{
                    padding: "9px 14px",
                    borderRadius: "9px",
                    border: `1px solid ${COLORES.borde}`,
                    backgroundColor: "#FFFFFF",
                    fontSize: "0.84rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={guardando || ocupadoImagen}
                  onClick={() => manejarGuardarVenta(false)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 16px",
                    borderRadius: "9px",
                    border: "none",
                    backgroundColor: COLORES.primario,
                    color: "#FFFFFF",
                    fontSize: "0.86rem",
                    fontWeight: 700,
                    cursor: guardando || ocupadoImagen ? "not-allowed" : "pointer",
                    opacity: guardando || ocupadoImagen ? 0.7 : 1,
                  }}
                >
                  {guardando && <Loader2 size={15} className="eco-spin" />}
                  <span>
                    {guardando
                      ? "Guardando..."
                      : ocupadoImagen
                        ? "Procesando foto..."
                        : "Guardar Venta"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal confirmar eliminación escribiendo ELIMINAR */}
      {ventaPorEliminar && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(25, 22, 18, 0.65)",
            zIndex: 110,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: "14px",
              padding: "18px",
              maxWidth: "420px",
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: COLORES.peligro }}>
              Eliminar Registro de Venta
            </h3>
            <p style={{ margin: 0, fontSize: "0.84rem", color: COLORES.subtexto }}>
              Para confirmar la eliminación de la venta #{ventaPorEliminar.secuencial} por{" "}
              <strong>{formatearUsd(ventaPorEliminar.montoTotal)}</strong>, escribe{" "}
              <strong>ELIMINAR</strong>:
            </p>
            <input
              type="text"
              value={textoConfirmEliminar}
              onChange={(e) => setTextoConfirmEliminar(e.target.value)}
              placeholder="Escribe ELIMINAR"
              style={estiloInput}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => {
                  setVentaPorEliminar(null);
                  setTextoConfirmEliminar("");
                }}
                style={{
                  padding: "8px 12px",
                  borderRadius: "8px",
                  border: `1px solid ${COLORES.borde}`,
                  backgroundColor: "#FFFFFF",
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  eliminando || textoConfirmEliminar.trim().toUpperCase() !== "ELIMINAR"
                }
                onClick={manejarConfirmarEliminar}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "none",
                  backgroundColor: COLORES.peligro,
                  color: "#FFFFFF",
                  fontWeight: 700,
                  cursor:
                    eliminando || textoConfirmEliminar.trim().toUpperCase() !== "ELIMINAR"
                      ? "not-allowed"
                      : "pointer",
                  opacity:
                    eliminando || textoConfirmEliminar.trim().toUpperCase() !== "ELIMINAR"
                      ? 0.5
                      : 1,
                }}
              >
                {eliminando && <Loader2 size={14} className="eco-spin" />}
                <span>{eliminando ? "Eliminando..." : "Confirmar"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visor ampliación de comprobante */}
      {fotoModalUrl && (
        <div
          onClick={() => setFotoModalUrl(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 12, 10, 0.8)",
            zIndex: 120,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={fotoModalUrl}
            alt="Comprobante ampliado"
            style={{ maxWidth: "95%", maxHeight: "90vh", borderRadius: "12px" }}
          />
        </div>
      )}
    </div>
  );
}
