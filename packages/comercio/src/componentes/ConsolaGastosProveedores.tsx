"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { DataGrid, type ColumnaDataGrid } from "@eco/datagrid";
import {
  BarChart3,
  Building2,
  Camera,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  Loader2,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import {
  CATEGORIAS_GASTO,
  ESTADOS_GASTO,
  METODOS_PAGO_GASTO,
  etiquetarCategoriaGasto,
  etiquetarMetodoPagoGasto,
  obtenerFechaHoyEcuadorYmdGasto,
  type CategoriaGasto,
  type CategoriaGastoItem,
  type EstadoGasto,
  type GastoRegistro,
  type MetodoPagoGasto,
  type ProveedorGasto,
} from "../gastos";
import {
  actualizarGastoAction,
  analizarComprobanteGastoIaAction,
  eliminarGastoAction,
  guardarCategoriaGastoAction,
  guardarProveedorGastoAction,
  obtenerPanelGastosYProveedoresAction,
  registrarGastoAction,
} from "../acciones-gastos";
import {
  leerArchivoCompartidoPwa,
  limpiarArchivoCompartidoPwa,
} from "../utils/compartirPwa";

interface Props {
  negocio: string;
  gastosIniciales: GastoRegistro[];
  proveedoresIniciales: ProveedorGasto[];
  categoriasIniciales?: CategoriaGastoItem[];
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

function formatearFechaRegistroEcuador(iso: string | null | undefined): string {
  if (!iso) return "Automática al guardar";
  try {
    return new Intl.DateTimeFormat("es-EC", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16).replace("T", " ");
  }
}

async function comprimirImagenDataUrl(file: File): Promise<string> {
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

export function ConsolaGastosProveedores({
  negocio,
  gastosIniciales,
  proveedoresIniciales,
  categoriasIniciales,
  migracionPendienteInicial = false,
  errorInicial,
  abrirNuevoInicial = false,
  cargarFotoCompartidaInicial = false,
}: Props) {
  const [pestana, setPestana] = useState<"gastos" | "proveedores" | "analisis">("gastos");
  const [vistaTimeline, setVistaTimeline] = useState<"diario" | "semanal" | "proveedores">("diario");
  const [gastos, setGastos] = useState<GastoRegistro[]>(gastosIniciales);
  const [proveedores, setProveedores] = useState<ProveedorGasto[]>(proveedoresIniciales);
  const [categorias, setCategorias] = useState<CategoriaGastoItem[]>(
    categoriasIniciales && categoriasIniciales.length > 0
      ? categoriasIniciales
      : CATEGORIAS_GASTO.map((c, idx) => ({
          id: c.codigo,
          negocio,
          codigo: c.codigo,
          nombre: c.etiqueta,
          orden: idx + 1,
          activo: true,
        }))
  );
  const [migracionPendiente] = useState(migracionPendienteInicial);
  const [mensajeEstado, setMensajeEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(
    errorInicial && !migracionPendienteInicial ? { tipo: "error", texto: errorInicial } : null
  );

  // Filtros de gastos
  const [busqueda, setBusqueda] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("TODAS");
  const [filtroProveedor, setFiltroProveedor] = useState<string>("TODOS");
  const [filtroMetodo, setFiltroMetodo] = useState<string>("TODOS");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");

  // Modal de Gasto (Crear / Editar / Ver)
  const [modalGastoAbierto, setModalGastoAbierto] = useState(Boolean(abrirNuevoInicial));
  const [modoModalGasto, setModoModalGasto] = useState<"crear" | "editar" | "ver">("crear");
  const [gastoEditandoId, setGastoEditandoId] = useState<string | null>(null);

  // Campos formulario gasto
  const [fFecha, setFFecha] = useState(obtenerFechaHoyEcuadorYmdGasto());
  const [fProveedorId, setFProveedorId] = useState("");
  const [fAutoCrearProv, setFAutoCrearProv] = useState(true);
  const [fProvNombre, setFProvNombre] = useState("");
  const [fProvAlias, setFProvAlias] = useState("");
  const [fProvRuc, setFProvRuc] = useState("");
  const [fProvBanco, setFProvBanco] = useState("");
  const [fProvCuenta, setFProvCuenta] = useState("");
  const [fCategoria, setFCategoria] = useState<CategoriaGasto>("FLORES_Y_ROSAS");
  const [fDescripcion, setFDescripcion] = useState("");
  const [fMonto, setFMonto] = useState("");
  const [fComision, setFComision] = useState("0");
  const [fIva, setFIva] = useState("0");
  const [fMetodoPago, setFMetodoPago] = useState<MetodoPagoGasto>("TRANSFERENCIA");
  const [fBancoOrigen, setFBancoOrigen] = useState("");
  const [fNumComprobante, setFNumComprobante] = useState("");
  const [fEstado, setFEstado] = useState<EstadoGasto>("REGISTRADO");
  const [fNotas, setFNotas] = useState("");
  const [fFotoDataUrl, setFFotoDataUrl] = useState<string | null>(null);
  const [fFotoUrlExistente, setFFotoUrlExistente] = useState<string | null>(null);
  const [fOrigenRegistro, setFOrigenRegistro] = useState<"MANUAL" | "IA_RECIBO">("MANUAL");
  const [fCreadoEn, setFCreadoEn] = useState<string | null>(null);
  const [fRegistradoPor, setFRegistradoPor] = useState<string | null>(null);
  const [leyendoIa, setLeyendoIa] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState<"preparando" | "leyendo_ia" | null>(null);
  const [resumenIa, setResumenIa] = useState<string | null>(null);
  const ocupadoImagen = leyendoIa || procesandoFoto !== null;
  const compartidoConsumidoRef = useRef(false);
  const [guardandoGasto, setGuardandoGasto] = useState(false);
  const [gastoPorEliminar, setGastoPorEliminar] = useState<GastoRegistro | null>(null);
  const [eliminandoGasto, setEliminandoGasto] = useState(false);
  const [confirmacionDuplicadoPendiente, setConfirmacionDuplicadoPendiente] = useState<{
    fechaGasto: string;
    montoTotal: number;
    detalle: string;
    numeroComprobante?: string | null;
  } | null>(null);

  // Modal de Proveedor
  const [modalProvAbierto, setModalProvAbierto] = useState(false);
  const [provEditandoId, setProvEditandoId] = useState<string | null>(null);
  const [pNombre, setPNombre] = useState("");
  const [pAlias, setPAlias] = useState("");
  const [pRuc, setPRuc] = useState("");
  const [pTelefono, setPTelefono] = useState("");
  const [pEmail, setPEmail] = useState("");
  const [pBanco, setPBanco] = useState("");
  const [pCuenta, setPCuenta] = useState("");
  const [pCategoria, setPCategoria] = useState<CategoriaGasto>("FLORES_Y_ROSAS");
  const [guardandoProv, setGuardandoProv] = useState(false);
  const [busquedaProv, setBusquedaProv] = useState("");

  // Modal Categorías
  const [modalCatAbierto, setModalCatAbierto] = useState(false);
  const [catNuevaNombre, setCatNuevaNombre] = useState("");
  const [catEditandoId, setCatEditandoId] = useState<string | null>(null);
  const [catEditandoNombre, setCatEditandoNombre] = useState("");
  const [guardandoCat, setGuardandoCat] = useState(false);

  const categoriasActivas = useMemo(
    () => categorias.filter((c) => c.activo),
    [categorias]
  );

  const duplicadoDetectado = useMemo(() => {
    if (!modalGastoAbierto || modoModalGasto === "ver") return null;
    const compLimpio = fNumComprobante.trim().toLowerCase();
    const totalCalc = Number(fMonto || 0) + Number(fComision || 0) + Number(fIva || 0);
    const provLimpio = fProvNombre.trim().toLowerCase();

    return (
      gastos.find((g) => {
        if (g.estado === "ANULADO") return false;
        if (gastoEditandoId && g.id === gastoEditandoId) return false;
        if (compLimpio.length >= 4 && g.numeroComprobante) {
          if (g.numeroComprobante.trim().toLowerCase() === compLimpio) return true;
        }
        if (fFecha && totalCalc > 0 && g.fechaGasto === fFecha && Math.abs(g.montoTotal - totalCalc) < 0.01) {
          if (fProveedorId && g.proveedorId === fProveedorId) return true;
          if (provLimpio && g.proveedorNombre && g.proveedorNombre.toLowerCase().includes(provLimpio)) return true;
        }
        return false;
      }) || null
    );
  }, [
    modalGastoAbierto,
    modoModalGasto,
    gastos,
    gastoEditandoId,
    fNumComprobante,
    fFecha,
    fMonto,
    fComision,
    fIva,
    fProveedorId,
    fProvNombre,
  ]);

  async function recargarDatos() {
    const res = await obtenerPanelGastosYProveedoresAction(negocio);
    if (res.ok) {
      setGastos(res.gastos);
      setProveedores(res.proveedores);
      if (res.categorias && res.categorias.length > 0) {
        setCategorias(res.categorias);
      }
    }
  }

  const gastosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return gastos.filter((g) => {
      if (filtroCategoria !== "TODAS" && g.categoria !== filtroCategoria) return false;
      if (filtroProveedor !== "TODOS" && g.proveedorId !== filtroProveedor) return false;
      if (filtroMetodo !== "TODOS" && g.metodoPago !== filtroMetodo) return false;
      if (fechaDesde && g.fechaGasto < fechaDesde) return false;
      if (fechaHasta && g.fechaGasto > fechaHasta) return false;
      if (q) {
        const texto = [
          g.descripcion,
          g.proveedorNombre,
          g.proveedorAlias,
          g.numeroComprobante,
          g.bancoOrigen,
          etiquetarCategoriaGasto(g.categoria, categorias),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [gastos, busqueda, filtroCategoria, filtroProveedor, filtroMetodo, fechaDesde, fechaHasta]);

  const proveedoresFiltrados = useMemo(() => {
    const q = busquedaProv.trim().toLowerCase();
    const mapaTotales = new Map<string, { count: number; total: number }>();
    for (const g of gastosFiltrados) {
      if (g.estado === "ANULADO" || !g.proveedorId) continue;
      const prev = mapaTotales.get(g.proveedorId) || { count: 0, total: 0 };
      prev.count += 1;
      prev.total += g.montoTotal;
      mapaTotales.set(g.proveedorId, prev);
    }

    return proveedores
      .map((p) => {
        const stats = mapaTotales.get(p.id);
        return {
          ...p,
          cantidadGastos: stats ? stats.count : 0,
          totalGastado: stats ? Number(stats.total.toFixed(2)) : 0,
        };
      })
      .filter((p) => {
        if (fechaDesde || fechaHasta || filtroCategoria !== "TODAS" || filtroMetodo !== "TODOS") {
          if ((p.cantidadGastos || 0) === 0 && p.id !== filtroProveedor) return false;
        }
        if (!q) return true;
        return [p.nombre, p.alias, p.rucCedula, p.banco, p.numeroCuenta]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      });
  }, [proveedores, gastosFiltrados, busquedaProv, fechaDesde, fechaHasta, filtroCategoria, filtroMetodo, filtroProveedor]);

  function aplicarRangoRapido(tipo: "hoy" | "7d" | "mes_actual" | "mes_anterior" | "todo") {
    const hoy = obtenerFechaHoyEcuadorYmdGasto();
    if (tipo === "todo") {
      setFechaDesde("");
      setFechaHasta("");
      return;
    }
    if (tipo === "hoy") {
      setFechaDesde(hoy);
      setFechaHasta(hoy);
      return;
    }
    const [yy, mm, dd] = hoy.split("-").map(Number);
    const dt = new Date(Date.UTC(yy || 2026, (mm || 1) - 1, dd || 1));
    if (tipo === "7d") {
      const desde = new Date(dt);
      desde.setUTCDate(dt.getUTCDate() - 6);
      setFechaDesde(desde.toISOString().slice(0, 10));
      setFechaHasta(hoy);
      return;
    }
    if (tipo === "mes_actual") {
      setFechaDesde(`${hoy.slice(0, 7)}-01`);
      setFechaHasta(hoy);
      return;
    }
    // mes_anterior
    const primerDiaMesActual = new Date(Date.UTC(yy || 2026, (mm || 1) - 1, 1));
    const ultimoDiaMesAnterior = new Date(primerDiaMesActual);
    ultimoDiaMesAnterior.setUTCDate(0);
    const primerDiaMesAnterior = new Date(
      Date.UTC(ultimoDiaMesAnterior.getUTCFullYear(), ultimoDiaMesAnterior.getUTCMonth(), 1)
    );
    setFechaDesde(primerDiaMesAnterior.toISOString().slice(0, 10));
    setFechaHasta(ultimoDiaMesAnterior.toISOString().slice(0, 10));
  }

  const columnasGastos = useMemo<ColumnaDataGrid<GastoRegistro>[]>(
    () => [
      {
        id: "fechaGasto",
        encabezado: "Fecha Gasto",
        valor: (g) => g.fechaGasto,
        render: (g) => (
          <div style={{ whiteSpace: "nowrap" }}>
            <div style={{ fontWeight: 600 }}>{g.fechaGasto}</div>
            <div style={{ fontSize: "0.7rem", color: COLORES.subtexto }}>
              Reg: {formatearFechaRegistroEcuador(g.creadoEn)}
            </div>
          </div>
        ),
      },
      {
        id: "proveedor",
        encabezado: "Proveedor",
        valor: (g) => g.proveedorNombre || "Sin proveedor",
        render: (g) => (
          <div>
            <div style={{ fontWeight: 600, color: COLORES.texto }}>
              {g.proveedorNombre || "Sin proveedor"}
            </div>
            {g.proveedorAlias && (
              <div style={{ fontSize: "0.75rem", color: COLORES.subtexto }}>
                {g.proveedorAlias}
              </div>
            )}
          </div>
        ),
      },
      {
        id: "descripcion",
        encabezado: "Descripción",
        valor: (g) => g.descripcion,
        render: (g) => (
          <div style={{ maxWidth: "280px" }}>
            <div style={{ color: COLORES.texto }}>{g.descripcion}</div>
            {g.origenRegistro === "IA_RECIBO" && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "0.7rem",
                  padding: "1px 6px",
                  borderRadius: "6px",
                  backgroundColor: COLORES.primarioSuave,
                  color: COLORES.primario,
                  marginTop: "2px",
                }}
              >
                <Sparkles size={10} /> Leído con IA
              </span>
            )}
          </div>
        ),
      },
      {
        id: "categoria",
        encabezado: "Categoría",
        valor: (g) => etiquetarCategoriaGasto(g.categoria, categorias),
        render: (g) => (
          <span
            style={{
              fontSize: "0.76rem",
              padding: "3px 8px",
              borderRadius: "999px",
              backgroundColor: COLORES.fondo,
              border: `1px solid ${COLORES.borde}`,
              whiteSpace: "nowrap",
            }}
          >
            {etiquetarCategoriaGasto(g.categoria, categorias)}
          </span>
        ),
      },
      {
        id: "metodoPago",
        encabezado: "Método / Comp.",
        valor: (g) =>
          `${etiquetarMetodoPagoGasto(g.metodoPago)}${g.numeroComprobante ? ` #${g.numeroComprobante}` : ""}`,
        render: (g) => (
          <div style={{ fontSize: "0.8rem", color: COLORES.subtexto }}>
            <div>{etiquetarMetodoPagoGasto(g.metodoPago)}</div>
            {g.numeroComprobante && <div>#{g.numeroComprobante}</div>}
          </div>
        ),
      },
      {
        id: "registradoPor",
        encabezado: "Registrado por",
        valor: (g) => g.registradoPorNombre || "Importación / Sistema",
        render: (g) => (
          <span style={{ fontSize: "0.78rem", color: COLORES.subtexto }}>
            {g.registradoPorNombre || "Importación / Sistema"}
          </span>
        ),
      },
      {
        id: "montoTotal",
        encabezado: "Total",
        valor: (g) => Number(g.montoTotal || 0),
        render: (g) => (
          <span
            style={{
              fontWeight: 700,
              whiteSpace: "nowrap",
              color: g.estado === "ANULADO" ? COLORES.peligro : COLORES.texto,
            }}
          >
            {formatearUsd(g.montoTotal)}
          </span>
        ),
      },
      {
        id: "acciones",
        encabezado: "Acciones",
        ordenable: false,
        valor: () => "",
        render: (g) => (
          <div style={{ display: "inline-flex", gap: "6px", whiteSpace: "nowrap" }}>
            <button
              type="button"
              onClick={() => abrirModalGastoExistente(g, "ver")}
              className="btn-responsive-accion"
              title="Ver detalle del gasto"
              aria-label="Ver gasto"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 10px",
                borderRadius: "8px",
                border: `1px solid ${COLORES.borde}`,
                backgroundColor: COLORES.tarjeta,
                color: COLORES.texto,
                fontSize: "0.78rem",
                cursor: "pointer",
              }}
            >
              <Eye size={14} />
              <span className="btn-texto-responsive">Ver</span>
            </button>
            <button
              type="button"
              onClick={() => abrirModalGastoExistente(g, "editar")}
              className="btn-responsive-accion"
              title="Editar gasto"
              aria-label="Editar gasto"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 10px",
                borderRadius: "8px",
                border: `1px solid ${COLORES.primario}`,
                backgroundColor: COLORES.primarioSuave,
                color: COLORES.primario,
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Edit3 size={14} />
              <span className="btn-texto-responsive">Editar</span>
            </button>
            <button
              type="button"
              onClick={() => setGastoPorEliminar(g)}
              className="btn-responsive-accion"
              title="Eliminar gasto"
              aria-label="Eliminar gasto"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 10px",
                borderRadius: "8px",
                border: `1px solid ${COLORES.peligro}`,
                backgroundColor: COLORES.peligroSuave,
                color: COLORES.peligro,
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              <Trash2 size={14} />
              <span className="btn-texto-responsive">Eliminar</span>
            </button>
          </div>
        ),
      },
    ],
    []
  );

  const columnasProveedores = useMemo<ColumnaDataGrid<ProveedorGasto>[]>(
    () => [
      {
        id: "nombre",
        encabezado: "Proveedor",
        valor: (p) => (p.alias ? `${p.nombre} (${p.alias})` : p.nombre),
        render: (p) => (
          <div>
            <div style={{ fontWeight: 600 }}>{p.nombre}</div>
            <div style={{ fontSize: "0.75rem", color: COLORES.subtexto }}>
              {[p.alias, p.rucCedula, p.telefono].filter(Boolean).join(" · ") || "—"}
            </div>
          </div>
        ),
      },
      {
        id: "banco",
        encabezado: "Banco / Cuenta",
        valor: (p) => [p.banco, p.numeroCuenta].filter(Boolean).join(" ") || "—",
        render: (p) => (
          <div style={{ fontSize: "0.82rem", color: COLORES.subtexto }}>
            <div>{p.banco || "—"}</div>
            <div>{p.numeroCuenta || ""}</div>
          </div>
        ),
      },
      {
        id: "categoriaDefecto",
        encabezado: "Categoría",
        valor: (p) => etiquetarCategoriaGasto(p.categoriaDefecto, categorias),
      },
      {
        id: "cantidadGastos",
        encabezado: "Compras",
        valor: (p) => Number(p.cantidadGastos || 0),
        render: (p) => <span style={{ fontWeight: 600 }}>{p.cantidadGastos || 0}</span>,
      },
      {
        id: "totalGastado",
        encabezado: "Total Pagado",
        valor: (p) => Number(p.totalGastado || 0),
        render: (p) => (
          <span style={{ fontWeight: 700, color: COLORES.primario }}>
            {formatearUsd(p.totalGastado || 0)}
          </span>
        ),
      },
      {
        id: "acciones",
        encabezado: "Acciones",
        ordenable: false,
        valor: () => "",
        render: (p) => (
          <button
            type="button"
            onClick={() => abrirModalProveedor(p)}
            className="btn-responsive-accion"
            title="Editar proveedor"
            aria-label="Editar proveedor"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "6px 10px",
              borderRadius: "8px",
              border: `1px solid ${COLORES.primario}`,
              backgroundColor: COLORES.primarioSuave,
              color: COLORES.primario,
              fontSize: "0.78rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Edit3 size={14} />
            <span className="btn-texto-responsive">Editar</span>
          </button>
        ),
      },
    ],
    []
  );

  const kpis = useMemo(() => {
    const hoy = obtenerFechaHoyEcuadorYmdGasto();
    const activos = gastosFiltrados.filter((g) => g.estado !== "ANULADO");
    const totalFiltro = activos.reduce((acc, g) => acc + g.montoTotal, 0);
    const totalHoy = gastos
      .filter((g) => g.estado !== "ANULADO" && g.fechaGasto === hoy)
      .reduce((acc, g) => acc + g.montoTotal, 0);
    return {
      totalFiltro,
      totalHoy,
      cantidad: activos.length,
      proveedoresActivos: proveedores.filter((p) => p.activo).length,
    };
  }, [gastosFiltrados, gastos, proveedores]);

  const analisisGastos = useMemo(() => {
    const activos = gastosFiltrados.filter((g) => g.estado !== "ANULADO");
    const total = activos.reduce((acc, g) => acc + g.montoTotal, 0);
    const cantidad = activos.length;
    const totalComisiones = activos.reduce(
      (acc, g) => acc + Number(g.comisionBancaria || 0) + Number(g.ivaComision || 0),
      0
    );

    // Serie diaria
    const mapaDiario = new Map<string, { fecha: string; total: number; cantidad: number }>();
    for (const g of activos) {
      const prev = mapaDiario.get(g.fechaGasto) || { fecha: g.fechaGasto, total: 0, cantidad: 0 };
      prev.total += g.montoTotal;
      prev.cantidad += 1;
      mapaDiario.set(g.fechaGasto, prev);
    }
    const serieDiaria = Array.from(mapaDiario.values()).sort((a, b) =>
      a.fecha.localeCompare(b.fecha)
    );
    const diasConGasto = serieDiaria.length;
    const promedioDiario = diasConGasto > 0 ? total / diasConGasto : 0;
    const ticketPromedio = cantidad > 0 ? total / cantidad : 0;
    const diaPico =
      serieDiaria.length > 0
        ? serieDiaria.reduce((max, d) => (d.total > max.total ? d : max), serieDiaria[0]!)
        : null;
    const gastoMaximo =
      activos.length > 0
        ? activos.reduce((max, g) => (g.montoTotal > max.montoTotal ? g : max), activos[0]!)
        : null;

    // Serie semanal (lunes a domingo)
    const mapaSemanal = new Map<
      string,
      { claveSemana: string; inicio: string; fin: string; total: number; cantidad: number }
    >();
    for (const g of activos) {
      const [yy, mm, dd] = g.fechaGasto.split("-").map(Number);
      const dt = new Date(Date.UTC(yy || 2026, (mm || 1) - 1, dd || 1));
      const day = dt.getUTCDay();
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const lunes = new Date(dt);
      lunes.setUTCDate(dt.getUTCDate() + diffToMonday);
      const domingo = new Date(lunes);
      domingo.setUTCDate(lunes.getUTCDate() + 6);
      const clave = lunes.toISOString().slice(0, 10);
      const fin = domingo.toISOString().slice(0, 10);
      const prev = mapaSemanal.get(clave) || {
        claveSemana: clave,
        inicio: clave,
        fin,
        total: 0,
        cantidad: 0,
      };
      prev.total += g.montoTotal;
      prev.cantidad += 1;
      mapaSemanal.set(clave, prev);
    }
    const semanasOrdenadas = Array.from(mapaSemanal.values()).sort((a, b) =>
      a.claveSemana.localeCompare(b.claveSemana)
    );
    const serieSemanal = semanasOrdenadas.map((s, idx) => {
      const prev = idx > 0 ? semanasOrdenadas[idx - 1] : null;
      const variacionPct =
        prev && prev.total > 0 ? ((s.total - prev.total) / prev.total) * 100 : null;
      return {
        ...s,
        etiqueta: `${s.inicio.slice(5)} a ${s.fin.slice(5)}`,
        variacionPct,
      };
    });

    // Ranking de proveedores
    const mapaProv = new Map<
      string,
      {
        clave: string;
        nombre: string;
        alias: string | null;
        total: number;
        cantidad: number;
        ultimoGasto: string;
      }
    >();
    for (const g of activos) {
      const clave = g.proveedorId || g.proveedorNombre || "sin-proveedor";
      const prev = mapaProv.get(clave) || {
        clave,
        nombre: g.proveedorNombre || "Sin proveedor",
        alias: g.proveedorAlias || null,
        total: 0,
        cantidad: 0,
        ultimoGasto: g.fechaGasto,
      };
      prev.total += g.montoTotal;
      prev.cantidad += 1;
      if (g.fechaGasto > prev.ultimoGasto) prev.ultimoGasto = g.fechaGasto;
      mapaProv.set(clave, prev);
    }
    const rankingProveedores = Array.from(mapaProv.values())
      .sort((a, b) => b.total - a.total)
      .map((p) => ({
        ...p,
        ticketPromedio: p.cantidad > 0 ? p.total / p.cantidad : 0,
        porcentaje: total > 0 ? (p.total / total) * 100 : 0,
      }));

    // Desglose por categoría
    const mapaCat = new Map<string, { codigo: string; total: number; cantidad: number }>();
    for (const g of activos) {
      const prev = mapaCat.get(g.categoria) || { codigo: g.categoria, total: 0, cantidad: 0 };
      prev.total += g.montoTotal;
      prev.cantidad += 1;
      mapaCat.set(g.categoria, prev);
    }
    const desgloseCategorias = Array.from(mapaCat.values())
      .sort((a, b) => b.total - a.total)
      .map((c) => ({
        ...c,
        etiqueta: etiquetarCategoriaGasto(c.codigo, categorias),
        porcentaje: total > 0 ? (c.total / total) * 100 : 0,
      }));

    // Desglose por método
    const mapaMet = new Map<string, { codigo: string; total: number; cantidad: number }>();
    for (const g of activos) {
      const prev = mapaMet.get(g.metodoPago) || { codigo: g.metodoPago, total: 0, cantidad: 0 };
      prev.total += g.montoTotal;
      prev.cantidad += 1;
      mapaMet.set(g.metodoPago, prev);
    }
    const desgloseMetodos = Array.from(mapaMet.values())
      .sort((a, b) => b.total - a.total)
      .map((m) => ({
        ...m,
        etiqueta: etiquetarMetodoPagoGasto(m.codigo),
        porcentaje: total > 0 ? (m.total / total) * 100 : 0,
      }));

    return {
      total,
      cantidad,
      diasConGasto,
      promedioDiario,
      ticketPromedio,
      totalComisiones,
      diaPico,
      gastoMaximo,
      serieDiaria,
      serieSemanal,
      rankingProveedores,
      desgloseCategorias,
      desgloseMetodos,
    };
  }, [gastosFiltrados]);

  function abrirModalNuevoGasto() {
    setModoModalGasto("crear");
    setGastoEditandoId(null);
    setFFecha(obtenerFechaHoyEcuadorYmdGasto());
    setFProveedorId("");
    setFAutoCrearProv(true);
    setFProvNombre("");
    setFProvAlias("");
    setFProvRuc("");
    setFProvBanco("");
    setFProvCuenta("");
    setFCategoria("FLORES_Y_ROSAS");
    setFDescripcion("");
    setFMonto("");
    setFComision("0");
    setFIva("0");
    setFMetodoPago("TRANSFERENCIA");
    setFBancoOrigen("");
    setFNumComprobante("");
    setFEstado("REGISTRADO");
    setFNotas("");
    setFFotoDataUrl(null);
    setFFotoUrlExistente(null);
    setFOrigenRegistro("MANUAL");
    setFCreadoEn(null);
    setFRegistradoPor(null);
    setResumenIa(null);
    setModalGastoAbierto(true);
  }

  function abrirModalGastoExistente(g: GastoRegistro, modo: "ver" | "editar") {
    setModoModalGasto(modo);
    setGastoEditandoId(g.id);
    setFFecha(g.fechaGasto);
    setFProveedorId(g.proveedorId || "");
    setFAutoCrearProv(false);
    setFProvNombre(g.proveedorNombre || "");
    setFProvAlias(g.proveedorAlias || "");
    setFProvRuc("");
    setFProvBanco("");
    setFProvCuenta("");
    setFCategoria(g.categoria);
    setFDescripcion(g.descripcion);
    setFMonto(String(g.monto));
    setFComision(String(g.comisionBancaria || 0));
    setFIva(String(g.ivaComision || 0));
    setFMetodoPago(g.metodoPago);
    setFBancoOrigen(g.bancoOrigen || "");
    setFNumComprobante(g.numeroComprobante || "");
    setFEstado(g.estado);
    setFNotas(g.notas || "");
    setFFotoDataUrl(null);
    setFFotoUrlExistente(g.comprobanteUrl);
    setFOrigenRegistro(g.origenRegistro === "IA_RECIBO" ? "IA_RECIBO" : "MANUAL");
    setFCreadoEn(g.creadoEn || null);
    setFRegistradoPor(g.registradoPorNombre || "Importación / Sistema");
    setResumenIa(null);
    setModalGastoAbierto(true);
  }

  async function manejarSeleccionFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setProcesandoFoto("preparando");
    setResumenIa(null);
    try {
      const dataUrl = await comprimirImagenDataUrl(file);
      setFFotoDataUrl(dataUrl);
      await ejecutarLecturaIa(dataUrl);
    } catch {
      setProcesandoFoto(null);
      setMensajeEstado({ tipo: "error", texto: "No se pudo procesar la foto seleccionada." });
    }
  }

  async function ejecutarLecturaIa(imagenOverride?: string) {
    const img = imagenOverride || fFotoDataUrl;
    if (!img) return;
    setLeyendoIa(true);
    setProcesandoFoto("leyendo_ia");
    setResumenIa(null);
    try {
      const res = await analizarComprobanteGastoIaAction({
        negocio,
        imagenDataUrl: img,
      });
      if (!res.ok || !res.datos) {
        setResumenIa(`No se pudo leer con IA: ${res.error || "intenta manualmente"}`);
        return;
      }
      const d = res.datos;
      setFOrigenRegistro("IA_RECIBO");
      if (d.comprobanteUrl) setFFotoUrlExistente(d.comprobanteUrl);
      if (d.fechaGasto) setFFecha(d.fechaGasto);
      if (d.monto !== null) setFMonto(String(d.monto));
      if (d.comisionBancaria !== null) setFComision(String(d.comisionBancaria));
      if (d.ivaComision !== null) setFIva(String(d.ivaComision));
      if (d.metodoPago) setFMetodoPago(d.metodoPago);
      if (d.bancoOrigen) setFBancoOrigen(d.bancoOrigen);
      if (d.numeroComprobante) setFNumComprobante(d.numeroComprobante);
      if (d.categoriaSugerida) setFCategoria(d.categoriaSugerida);
      if (d.descripcionSugerida) setFDescripcion(d.descripcionSugerida);

      if (d.proveedorExistenteId) {
        setFProveedorId(d.proveedorExistenteId);
        setFAutoCrearProv(false);
        setFProvNombre(d.proveedorExistenteNombre || d.proveedorNombre || "");
        setResumenIa(
          `IA (${d.modeloIa}) detectó ${formatearUsd(d.montoTotal || d.monto || 0)} · Proveedor encontrado: ${d.proveedorExistenteNombre}`
        );
      } else if (d.proveedorNombre) {
        setFProveedorId("");
        setFAutoCrearProv(true);
        setFProvNombre(d.proveedorNombre);
        setFProvAlias(d.proveedorAlias || "");
        setFProvRuc(d.proveedorRucCedula || "");
        setFProvBanco(d.proveedorBanco || "");
        setFProvCuenta(d.proveedorCuenta || "");
        setResumenIa(
          `IA (${d.modeloIa}) detectó ${formatearUsd(d.montoTotal || d.monto || 0)} · Nuevo proveedor listo para crearse: ${d.proveedorNombre}`
        );
      } else {
        setResumenIa(`IA (${d.modeloIa}) completó los datos del comprobante.`);
      }
    } finally {
      setLeyendoIa(false);
      setProcesandoFoto(null);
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

        abrirModalNuevoGasto();
        setProcesandoFoto("preparando");
        const notaCompartida = [meta?.titulo, meta?.texto]
          .map((v) => String(v || "").trim())
          .filter(Boolean)
          .join(" · ");
        if (notaCompartida) {
          setFNotas(notaCompartida.slice(0, 300));
        }
        const dataUrl = await comprimirImagenDataUrl(archivo);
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

  async function manejarConfirmarEliminarGasto() {
    if (!gastoPorEliminar) return;
    setEliminandoGasto(true);
    setMensajeEstado(null);
    try {
      const res = await eliminarGastoAction({
        negocio,
        id: gastoPorEliminar.id,
      });
      if (!res.ok) {
        setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo eliminar el gasto." });
        return;
      }
      setGastoPorEliminar(null);
      setModalGastoAbierto(false);
      setMensajeEstado({ tipo: "ok", texto: "Gasto eliminado correctamente." });
      await recargarDatos();
    } finally {
      setEliminandoGasto(false);
    }
  }

  async function manejarGuardarGasto(e: React.FormEvent) {
    e.preventDefault();
    await ejecutarGuardadoGasto(false);
  }

  async function ejecutarGuardadoGasto(confirmarDuplicado: boolean) {
    if (modoModalGasto === "crear" && !confirmarDuplicado && duplicadoDetectado) {
      setConfirmacionDuplicadoPendiente({
        fechaGasto: duplicadoDetectado.fechaGasto,
        montoTotal: duplicadoDetectado.montoTotal,
        detalle: duplicadoDetectado.proveedorNombre || duplicadoDetectado.descripcion,
        numeroComprobante: duplicadoDetectado.numeroComprobante,
      });
      return;
    }

    setGuardandoGasto(true);
    setMensajeEstado(null);
    try {
      const montoNum = Number(fMonto || 0);
      const comisionNum = Number(fComision || 0);
      const ivaNum = Number(fIva || 0);

      if (modoModalGasto === "crear") {
        const res = await registrarGastoAction({
          negocio,
          fechaGasto: fFecha,
          categoria: fCategoria,
          descripcion: fDescripcion,
          monto: montoNum,
          comisionBancaria: comisionNum,
          ivaComision: ivaNum,
          metodoPago: fMetodoPago,
          bancoOrigen: fBancoOrigen,
          numeroComprobante: fNumComprobante,
          comprobanteUrl: fFotoUrlExistente,
          comprobanteDataUrl: fFotoUrlExistente ? null : fFotoDataUrl,
          proveedorId: fProveedorId || null,
          autoCrearProveedor: !fProveedorId && fAutoCrearProv,
          proveedorNombre: fProvNombre || null,
          proveedorAlias: fProvAlias || null,
          proveedorRucCedula: fProvRuc || null,
          proveedorBanco: fProvBanco || null,
          proveedorCuenta: fProvCuenta || null,
          origenRegistro: fOrigenRegistro,
          notas: fNotas || null,
          confirmarDuplicado,
        });
        if (res.requiereConfirmacionDuplicado && res.duplicadoExistente) {
          setConfirmacionDuplicadoPendiente({
            fechaGasto: res.duplicadoExistente.fechaGasto,
            montoTotal: res.duplicadoExistente.montoTotal,
            detalle: res.duplicadoExistente.descripcion,
            numeroComprobante: res.duplicadoExistente.numeroComprobante,
          });
          return;
        }
        if (!res.ok) {
          setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo guardar el gasto." });
          return;
        }
        setConfirmacionDuplicadoPendiente(null);
        setMensajeEstado({
          tipo: "ok",
          texto: res.proveedorCreado
            ? `Gasto guardado y proveedor "${res.proveedorCreado.nombre}" creado automáticamente.`
            : confirmarDuplicado
            ? "Gasto duplicado registrado por confirmación del usuario."
            : "Gasto registrado correctamente.",
        });
      } else if (gastoEditandoId) {
        const res = await actualizarGastoAction({
          negocio,
          id: gastoEditandoId,
          fechaGasto: fFecha,
          categoria: fCategoria,
          descripcion: fDescripcion,
          monto: montoNum,
          comisionBancaria: comisionNum,
          ivaComision: ivaNum,
          metodoPago: fMetodoPago,
          bancoOrigen: fBancoOrigen,
          numeroComprobante: fNumComprobante,
          estado: fEstado,
          proveedorId: fProveedorId || null,
          autoCrearProveedor: !fProveedorId && fAutoCrearProv,
          proveedorNombre: fProvNombre || null,
          comprobanteDataUrl: fFotoDataUrl,
          comprobanteUrl: fFotoUrlExistente,
          notas: fNotas || null,
        });
        if (!res.ok) {
          setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo actualizar el gasto." });
          return;
        }
        setMensajeEstado({ tipo: "ok", texto: "Gasto actualizado correctamente." });
      }

      setModalGastoAbierto(false);
      await recargarDatos();
    } finally {
      setGuardandoGasto(false);
    }
  }

  function abrirModalProveedor(prov?: ProveedorGasto) {
    if (prov) {
      setProvEditandoId(prov.id);
      setPNombre(prov.nombre);
      setPAlias(prov.alias || "");
      setPRuc(prov.rucCedula || "");
      setPTelefono(prov.telefono || "");
      setPEmail(prov.email || "");
      setPBanco(prov.banco || "");
      setPCuenta(prov.numeroCuenta || "");
      setPCategoria(prov.categoriaDefecto);
    } else {
      setProvEditandoId(null);
      setPNombre("");
      setPAlias("");
      setPRuc("");
      setPTelefono("");
      setPEmail("");
      setPBanco("");
      setPCuenta("");
      setPCategoria("FLORES_Y_ROSAS");
    }
    setModalProvAbierto(true);
  }

  async function manejarGuardarProveedor(e: React.FormEvent) {
    e.preventDefault();
    setGuardandoProv(true);
    setMensajeEstado(null);
    try {
      const res = await guardarProveedorGastoAction({
        negocio,
        id: provEditandoId,
        nombre: pNombre,
        alias: pAlias,
        rucCedula: pRuc,
        telefono: pTelefono,
        email: pEmail,
        banco: pBanco,
        numeroCuenta: pCuenta,
        categoriaDefecto: pCategoria,
      });
      if (!res.ok) {
        setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo guardar el proveedor." });
        return;
      }
      setMensajeEstado({
        tipo: "ok",
        texto: provEditandoId ? "Proveedor actualizado." : "Proveedor registrado.",
      });
      setModalProvAbierto(false);
      await recargarDatos();
      if (modalGastoAbierto && res.proveedor) {
        setFProveedorId(res.proveedor.id);
        setFAutoCrearProv(false);
        setFProvNombre(res.proveedor.nombre);
        setFCategoria(res.proveedor.categoriaDefecto);
      }
    } finally {
      setGuardandoProv(false);
    }
  }

  function exportarCsv() {
    const encabezados = [
      "Fecha Gasto Real",
      "Fecha Registro",
      "Proveedor",
      "Categoría",
      "Descripción",
      "Método",
      "Comprobante",
      "Monto",
      "Comisión",
      "IVA",
      "Total",
      "Estado",
      "Registrado Por",
    ];
    const filas = gastosFiltrados.map((g) => [
      g.fechaGasto,
      formatearFechaRegistroEcuador(g.creadoEn),
      g.proveedorNombre || "",
      etiquetarCategoriaGasto(g.categoria, categorias),
      g.descripcion,
      etiquetarMetodoPagoGasto(g.metodoPago),
      g.numeroComprobante || "",
      g.monto.toFixed(2),
      g.comisionBancaria.toFixed(2),
      g.ivaComision.toFixed(2),
      g.montoTotal.toFixed(2),
      g.estado,
      g.registradoPorNombre || "Importación / Sistema",
    ]);
    const csv = [encabezados, ...filas]
      .map((fila) => fila.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gastos-${negocio}-${obtenerFechaHoyEcuadorYmdGasto()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (migracionPendiente) {
    return (
      <div
        style={{
          padding: "20px",
          borderRadius: "12px",
          backgroundColor: COLORES.alertaSuave,
          border: `1px solid ${COLORES.alerta}`,
          color: COLORES.texto,
        }}
      >
        <strong>Migración pendiente en Supabase:</strong> Ejecuta la migración{" "}
        <code>20261217000002_comun_comercio_gastos_y_proveedores.sql</code> para activar las tablas{" "}
        <code>com_gasto</code> y <code>com_proveedor_gasto</code>.
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      {/* Barra superior de pestañas y acción principal */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setPestana("gastos")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 16px",
              borderRadius: "10px",
              border: `1px solid ${pestana === "gastos" ? COLORES.primario : COLORES.borde}`,
              backgroundColor: pestana === "gastos" ? COLORES.primario : COLORES.tarjeta,
              color: pestana === "gastos" ? "#FFFFFF" : COLORES.texto,
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
            }}
          >
            <Receipt size={16} />
            Gastos Diarios ({gastos.length})
          </button>
          <button
            type="button"
            onClick={() => setPestana("proveedores")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 16px",
              borderRadius: "10px",
              border: `1px solid ${pestana === "proveedores" ? COLORES.primario : COLORES.borde}`,
              backgroundColor: pestana === "proveedores" ? COLORES.primario : COLORES.tarjeta,
              color: pestana === "proveedores" ? "#FFFFFF" : COLORES.texto,
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
            }}
          >
            <Building2 size={16} />
            Proveedores ({proveedores.length})
          </button>
          <button
            type="button"
            onClick={() => setPestana("analisis")}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              padding: "9px 16px",
              borderRadius: "10px",
              border: `1px solid ${pestana === "analisis" ? COLORES.primario : COLORES.borde}`,
              backgroundColor: pestana === "analisis" ? COLORES.primario : COLORES.tarjeta,
              color: pestana === "analisis" ? "#FFFFFF" : COLORES.texto,
              fontWeight: 600,
              fontSize: "0.88rem",
              cursor: "pointer",
            }}
          >
            <BarChart3 size={16} />
            Análisis
          </button>
        </div>

        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setModalCatAbierto(true)}
            className="btn-responsive-accion"
            title="Administrar categorías"
            aria-label="Categorías"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 14px",
              borderRadius: "10px",
              border: `1px solid ${COLORES.borde}`,
              backgroundColor: COLORES.tarjeta,
              color: COLORES.texto,
              fontWeight: 600,
              fontSize: "0.85rem",
              cursor: "pointer",
            }}
          >
            <Tag size={16} />
            <span className="btn-texto-responsive">Categorías</span>
          </button>
          {pestana === "gastos" ? (
            <>
              <button
                type="button"
                onClick={exportarCsv}
                className="btn-responsive-accion"
                title="Exportar gastos a CSV"
                aria-label="Exportar gastos a CSV"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: `1px solid ${COLORES.borde}`,
                  backgroundColor: COLORES.tarjeta,
                  color: COLORES.texto,
                  fontWeight: 600,
                  fontSize: "0.85rem",
                  cursor: "pointer",
                }}
              >
                <Download size={16} />
                <span className="btn-texto-responsive">Exportar CSV</span>
              </button>
              <button
                type="button"
                onClick={abrirModalNuevoGasto}
                className="btn-responsive-accion"
                title="Registrar nuevo gasto o leer recibo con IA"
                aria-label="Nuevo Gasto"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: COLORES.primario,
                  color: "#FFFFFF",
                  fontWeight: 600,
                  fontSize: "0.88rem",
                  cursor: "pointer",
                }}
              >
                <Camera size={16} />
                <span className="btn-texto-responsive">Nuevo Gasto</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => abrirModalProveedor()}
              className="btn-responsive-accion"
              title="Registrar nuevo proveedor"
              aria-label="Nuevo Proveedor"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "9px 16px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: COLORES.primario,
                color: "#FFFFFF",
                fontWeight: 600,
                fontSize: "0.88rem",
                cursor: "pointer",
              }}
            >
              <Plus size={16} />
              <span className="btn-texto-responsive">Nuevo Proveedor</span>
            </button>
          )}
        </div>
      </div>

      {mensajeEstado && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "10px",
            backgroundColor: mensajeEstado.tipo === "ok" ? COLORES.acentoSuave : COLORES.peligroSuave,
            color: mensajeEstado.tipo === "ok" ? COLORES.acento : COLORES.peligro,
            fontSize: "0.86rem",
            fontWeight: 600,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{mensajeEstado.texto}</span>
          <button
            type="button"
            onClick={() => setMensajeEstado(null)}
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "12px",
        }}
      >
        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "12px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, fontWeight: 600 }}>
            Total Filtrado
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 700, color: COLORES.primario, marginTop: "4px" }}>
            {formatearUsd(kpis.totalFiltro)}
          </div>
        </div>
        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "12px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, fontWeight: 600 }}>
            Gastado Hoy
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 700, color: COLORES.texto, marginTop: "4px" }}>
            {formatearUsd(kpis.totalHoy)}
          </div>
        </div>
        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "12px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, fontWeight: 600 }}>
            Comprobantes
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 700, color: COLORES.texto, marginTop: "4px" }}>
            {kpis.cantidad}
          </div>
        </div>
        <div
          style={{
            backgroundColor: COLORES.tarjeta,
            border: `1px solid ${COLORES.borde}`,
            borderRadius: "12px",
            padding: "14px 16px",
          }}
        >
          <div style={{ fontSize: "0.76rem", color: COLORES.subtexto, fontWeight: 600 }}>
            Proveedores Activos
          </div>
          <div style={{ fontSize: "1.35rem", fontWeight: 700, color: COLORES.acento, marginTop: "4px" }}>
            {kpis.proveedoresActivos}
          </div>
        </div>
      </div>

      {/* BARRA COMPARTIDA DE FILTROS Y RANGO DE FECHAS (APLICA A GASTOS, PROVEEDORES Y ANÁLISIS) */}
      <div
        style={{
          backgroundColor: COLORES.tarjeta,
          border: `1px solid ${COLORES.borde}`,
          borderRadius: "12px",
          padding: "14px",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "6px",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", alignItems: "center" }}>
            <span style={{ fontSize: "0.78rem", fontWeight: 700, color: COLORES.subtexto, marginRight: "4px" }}>
              Rango rápido:
            </span>
            {(
              [
                { id: "hoy", label: "Hoy" },
                { id: "7d", label: "Últimos 7 días" },
                { id: "mes_actual", label: "Este mes" },
                { id: "mes_anterior", label: "Mes anterior" },
                { id: "todo", label: "Todo" },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => aplicarRangoRapido(r.id)}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border: `1px solid ${COLORES.borde}`,
                  backgroundColor: COLORES.fondo,
                  color: COLORES.texto,
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
          {(fechaDesde || fechaHasta || filtroCategoria !== "TODAS" || filtroProveedor !== "TODOS" || filtroMetodo !== "TODOS" || busqueda) && (
            <button
              type="button"
              onClick={() => {
                setBusqueda("");
                setFiltroCategoria("TODAS");
                setFiltroProveedor("TODOS");
                setFiltroMetodo("TODOS");
                setFechaDesde("");
                setFechaHasta("");
              }}
              style={{
                padding: "5px 10px",
                borderRadius: "8px",
                border: `1px solid ${COLORES.primario}`,
                backgroundColor: COLORES.primarioSuave,
                color: COLORES.primario,
                fontSize: "0.78rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Limpiar filtros
            </button>
          )}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "10px",
            alignItems: "end",
          }}
        >
            <div>
              <label style={estiloLabel}>Buscar</label>
              <div style={{ position: "relative" }}>
                <Search
                  size={15}
                  style={{
                    position: "absolute",
                    left: "10px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: COLORES.subtexto,
                  }}
                />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Proveedor, detalle, #..."
                  style={{ ...estiloInput, paddingLeft: "32px" }}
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
                <option value="TODAS">Todas las categorías</option>
                {categoriasActivas.map((c) => (
                  <option key={c.codigo} value={c.codigo}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={estiloLabel}>Proveedor</label>
              <select
                value={filtroProveedor}
                onChange={(e) => setFiltroProveedor(e.target.value)}
                style={estiloInput}
              >
                <option value="TODOS">Todos los proveedores</option>
                {proveedores.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.alias ? `${p.alias} (${p.nombre})` : p.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={estiloLabel}>Método</label>
              <select
                value={filtroMetodo}
                onChange={(e) => setFiltroMetodo(e.target.value)}
                style={estiloInput}
              >
                <option value="TODOS">Todos</option>
                {METODOS_PAGO_GASTO.map((m) => (
                  <option key={m.codigo} value={m.codigo}>
                    {m.etiqueta}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={estiloLabel}>Desde</label>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                style={estiloInput}
              />
            </div>

          <div>
            <label style={estiloLabel}>Hasta</label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              style={estiloInput}
            />
          </div>
        </div>
      </div>

      {/* PESTAÑA 1: GASTOS DIARIOS */}
      {pestana === "gastos" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <DataGrid
            columnas={columnasGastos}
            filas={gastosFiltrados}
            idFila={(g) => g.id}
            nombreExportacion={`gastos-${negocio}`}
            contenidoExpandible={(g) => (
              <div
                style={{
                  padding: "10px 12px",
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "16px",
                  alignItems: "center",
                  fontSize: "0.82rem",
                  color: COLORES.texto,
                }}
              >
                {g.comprobanteUrl && (
                  <img
                    src={g.comprobanteUrl}
                    alt="Comprobante"
                    style={{
                      maxHeight: "120px",
                      borderRadius: "8px",
                      border: `1px solid ${COLORES.borde}`,
                    }}
                  />
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div>
                    <strong>Origen:</strong> {g.origenRegistro} · <strong>Banco origen:</strong>{" "}
                    {g.bancoOrigen || "—"}
                  </div>
                  <div>
                    <strong>Monto base:</strong> {formatearUsd(g.monto)} · <strong>Comisión:</strong>{" "}
                    {formatearUsd(g.comisionBancaria)} · <strong>IVA:</strong>{" "}
                    {formatearUsd(g.ivaComision)}
                  </div>
                  {g.notas && (
                    <div>
                      <strong>Notas:</strong> {g.notas}
                    </div>
                  )}
                </div>
              </div>
            )}
          />
        </div>
      )}

      {/* PESTAÑA 2: PROVEEDORES */}
      {pestana === "proveedores" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <DataGrid
            columnas={columnasProveedores}
            filas={proveedoresFiltrados}
            idFila={(p) => p.id}
            nombreExportacion={`proveedores-${negocio}`}
          />
        </div>
      )}

      {/* PESTAÑA 3: ANÁLISIS Y LÍNEA DE TIEMPO */}
      {pestana === "analisis" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* KPIs analíticos clave */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "12px",
            }}
          >
            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "14px 16px",
              }}
            >
              <div style={{ fontSize: "0.75rem", color: COLORES.subtexto, fontWeight: 600 }}>
                Promedio Diario ({analisisGastos.diasConGasto} días)
              </div>
              <div style={{ fontSize: "1.25rem", fontWeight: 700, color: COLORES.primario, marginTop: "4px" }}>
                {formatearUsd(analisisGastos.promedioDiario)}
              </div>
            </div>

            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "14px 16px",
              }}
            >
              <div style={{ fontSize: "0.75rem", color: COLORES.subtexto, fontWeight: 600 }}>
                Ticket Promedio / Compra
              </div>
              <div style={{ fontSize: "1.25rem", fontWeight: 700, color: COLORES.texto, marginTop: "4px" }}>
                {formatearUsd(analisisGastos.ticketPromedio)}
              </div>
            </div>

            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "14px 16px",
              }}
            >
              <div style={{ fontSize: "0.75rem", color: COLORES.subtexto, fontWeight: 600 }}>
                Día Pico de Gasto
              </div>
              <div style={{ fontSize: "1.15rem", fontWeight: 700, color: COLORES.alerta, marginTop: "4px" }}>
                {analisisGastos.diaPico ? formatearUsd(analisisGastos.diaPico.total) : "$0.00"}
              </div>
              <div style={{ fontSize: "0.73rem", color: COLORES.subtexto }}>
                {analisisGastos.diaPico
                  ? `${analisisGastos.diaPico.fecha} (${analisisGastos.diaPico.cantidad} comp.)`
                  : "Sin datos"}
              </div>
            </div>

            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "14px 16px",
              }}
            >
              <div style={{ fontSize: "0.75rem", color: COLORES.subtexto, fontWeight: 600 }}>
                Gasto Individual Más Alto
              </div>
              <div style={{ fontSize: "1.15rem", fontWeight: 700, color: COLORES.texto, marginTop: "4px" }}>
                {analisisGastos.gastoMaximo ? formatearUsd(analisisGastos.gastoMaximo.montoTotal) : "$0.00"}
              </div>
              <div
                style={{
                  fontSize: "0.73rem",
                  color: COLORES.subtexto,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {analisisGastos.gastoMaximo
                  ? `${analisisGastos.gastoMaximo.proveedorNombre || analisisGastos.gastoMaximo.descripcion}`
                  : "Sin datos"}
              </div>
            </div>

            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "14px 16px",
              }}
            >
              <div style={{ fontSize: "0.75rem", color: COLORES.subtexto, fontWeight: 600 }}>
                Categoría Principal
              </div>
              <div style={{ fontSize: "1.02rem", fontWeight: 700, color: COLORES.acento, marginTop: "4px" }}>
                {analisisGastos.desgloseCategorias[0]?.etiqueta || "—"}
              </div>
              <div style={{ fontSize: "0.73rem", color: COLORES.subtexto }}>
                {analisisGastos.desgloseCategorias[0]
                  ? `${formatearUsd(analisisGastos.desgloseCategorias[0].total)} (${analisisGastos.desgloseCategorias[0].porcentaje.toFixed(1)}%)`
                  : "Sin datos"}
              </div>
            </div>

            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "14px 16px",
              }}
            >
              <div style={{ fontSize: "0.75rem", color: COLORES.subtexto, fontWeight: 600 }}>
                Comisiones Bancarias + IVA
              </div>
              <div style={{ fontSize: "1.15rem", fontWeight: 700, color: COLORES.subtexto, marginTop: "4px" }}>
                {formatearUsd(analisisGastos.totalComisiones)}
              </div>
            </div>
          </div>

          {/* Línea de tiempo interactiva */}
          <div
            style={{
              backgroundColor: COLORES.tarjeta,
              border: `1px solid ${COLORES.borde}`,
              borderRadius: "12px",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <TrendingUp size={18} color={COLORES.primario} />
                <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 700, color: COLORES.texto }}>
                  Línea de Tiempo de Gastos
                </h3>
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {(
                  [
                    { id: "diario", label: "Diario" },
                    { id: "semanal", label: "Semanal" },
                    { id: "proveedores", label: "Proveedores" },
                  ] as const
                ).map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setVistaTimeline(op.id)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: "8px",
                      border: `1px solid ${vistaTimeline === op.id ? COLORES.primario : COLORES.borde}`,
                      backgroundColor: vistaTimeline === op.id ? COLORES.primario : COLORES.fondo,
                      color: vistaTimeline === op.id ? "#FFFFFF" : COLORES.texto,
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {op.label}
                  </button>
                ))}
              </div>
            </div>

            {vistaTimeline === "diario" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {analisisGastos.serieDiaria.length === 0 ? (
                  <div style={{ padding: "20px", textAlign: "center", color: COLORES.subtexto }}>
                    No hay gastos para graficar.
                  </div>
                ) : (
                  (() => {
                    const maxDiario = Math.max(...analisisGastos.serieDiaria.map((d) => d.total), 1);
                    return (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "flex-end",
                          gap: "10px",
                          overflowX: "auto",
                          padding: "16px 8px 8px 8px",
                          minHeight: "220px",
                          borderBottom: `1px solid ${COLORES.borde}`,
                        }}
                      >
                        {analisisGastos.serieDiaria.map((d) => {
                          const alturaPx = Math.max(Math.round((d.total / maxDiario) * 145), 10);
                          return (
                            <div
                              key={d.fecha}
                              title={`${d.fecha}: ${formatearUsd(d.total)} (${d.cantidad} comp.)`}
                              style={{
                                minWidth: "68px",
                                flex: "1 0 68px",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <div style={{ fontSize: "0.74rem", fontWeight: 700, color: COLORES.primario }}>
                                {formatearUsd(d.total)}
                              </div>
                              <div
                                style={{
                                  width: "34px",
                                  height: `${alturaPx}px`,
                                  borderRadius: "8px 8px 2px 2px",
                                  backgroundColor: COLORES.primario,
                                  transition: "height 0.2s ease",
                                }}
                              />
                              <div style={{ fontSize: "0.73rem", fontWeight: 600, color: COLORES.texto }}>
                                {d.fecha.slice(5)}
                              </div>
                              <div style={{ fontSize: "0.68rem", color: COLORES.subtexto }}>
                                {d.cantidad} comp.
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()
                )}
              </div>
            )}

            {vistaTimeline === "semanal" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {analisisGastos.serieSemanal.length === 0 ? (
                  <div style={{ padding: "20px", textAlign: "center", color: COLORES.subtexto }}>
                    No hay semanas registradas.
                  </div>
                ) : (
                  (() => {
                    const maxSem = Math.max(...analisisGastos.serieSemanal.map((s) => s.total), 1);
                    return analisisGastos.serieSemanal.map((s) => {
                      const pct = Math.max(Math.round((s.total / maxSem) * 100), 4);
                      return (
                        <div
                          key={s.claveSemana}
                          style={{
                            padding: "10px 12px",
                            borderRadius: "10px",
                            backgroundColor: COLORES.fondo,
                            border: `1px solid ${COLORES.borde}`,
                            display: "flex",
                            flexDirection: "column",
                            gap: "6px",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: "8px",
                            }}
                          >
                            <div style={{ fontWeight: 700, fontSize: "0.86rem", color: COLORES.texto }}>
                              Semana {s.etiqueta} ({s.cantidad} comprobantes)
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              {s.variacionPct !== null && (
                                <span
                                  style={{
                                    fontSize: "0.74rem",
                                    fontWeight: 700,
                                    padding: "2px 7px",
                                    borderRadius: "999px",
                                    backgroundColor:
                                      s.variacionPct > 0 ? COLORES.alertaSuave : COLORES.acentoSuave,
                                    color: s.variacionPct > 0 ? COLORES.alerta : COLORES.acento,
                                  }}
                                >
                                  {s.variacionPct > 0 ? "▲" : "▼"} {Math.abs(s.variacionPct).toFixed(1)}%
                                </span>
                              )}
                              <span style={{ fontWeight: 700, fontSize: "0.94rem", color: COLORES.primario }}>
                                {formatearUsd(s.total)}
                              </span>
                            </div>
                          </div>
                          <div
                            style={{
                              width: "100%",
                              height: "10px",
                              borderRadius: "999px",
                              backgroundColor: "#EADFD7",
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                width: `${pct}%`,
                                height: "100%",
                                backgroundColor: COLORES.primario,
                                borderRadius: "999px",
                              }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()
                )}
              </div>
            )}

            {vistaTimeline === "proveedores" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {analisisGastos.rankingProveedores.length === 0 ? (
                  <div style={{ padding: "20px", textAlign: "center", color: COLORES.subtexto }}>
                    No hay proveedores con gastos.
                  </div>
                ) : (
                  analisisGastos.rankingProveedores.slice(0, 15).map((p, idx) => (
                    <div
                      key={p.clave}
                      style={{
                        padding: "10px 12px",
                        borderRadius: "10px",
                        backgroundColor: COLORES.fondo,
                        border: `1px solid ${COLORES.borde}`,
                        display: "flex",
                        flexDirection: "column",
                        gap: "5px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <div>
                          <span style={{ fontWeight: 700, color: COLORES.primario, marginRight: "6px" }}>
                            #{idx + 1}
                          </span>
                          <span style={{ fontWeight: 700, fontSize: "0.86rem", color: COLORES.texto }}>
                            {p.alias ? `${p.alias} — ${p.nombre}` : p.nombre}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: COLORES.subtexto, marginLeft: "8px" }}>
                            ({p.cantidad} compras · Prom. {formatearUsd(p.ticketPromedio)} · Últ: {p.ultimoGasto})
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: "0.9rem", color: COLORES.texto }}>
                          {formatearUsd(p.total)}{" "}
                          <span style={{ fontSize: "0.76rem", color: COLORES.subtexto }}>
                            ({p.porcentaje.toFixed(1)}%)
                          </span>
                        </div>
                      </div>
                      <div
                        style={{
                          width: "100%",
                          height: "8px",
                          borderRadius: "999px",
                          backgroundColor: "#EADFD7",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.max(p.porcentaje, 2)}%`,
                            height: "100%",
                            backgroundColor: COLORES.acento,
                            borderRadius: "999px",
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Desglose por Categoría y por Método de Pago */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "12px",
            }}
          >
            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700 }}>
                Distribución por Categoría
              </h3>
              {analisisGastos.desgloseCategorias.map((c) => (
                <div key={c.codigo} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.82rem",
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>{c.etiqueta}</span>
                    <span style={{ fontWeight: 700 }}>
                      {formatearUsd(c.total)} ({c.porcentaje.toFixed(1)}%)
                    </span>
                  </div>
                  <div
                    style={{
                      width: "100%",
                      height: "8px",
                      borderRadius: "999px",
                      backgroundColor: "#EADFD7",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(c.porcentaje, 2)}%`,
                        height: "100%",
                        backgroundColor: COLORES.primario,
                        borderRadius: "999px",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                backgroundColor: COLORES.tarjeta,
                border: `1px solid ${COLORES.borde}`,
                borderRadius: "12px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 700 }}>
                Distribución por Método de Pago
              </h3>
              {analisisGastos.desgloseMetodos.map((m) => (
                <div key={m.codigo} style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "0.82rem",
                    }}
                  >
                    <span style={{ fontWeight: 600 }}>
                      {m.etiqueta} ({m.cantidad})
                    </span>
                    <span style={{ fontWeight: 700 }}>
                      {formatearUsd(m.total)} ({m.porcentaje.toFixed(1)}%)
                    </span>
                  </div>
                  <div
                    style={{
                      width: "100%",
                      height: "8px",
                      borderRadius: "999px",
                      backgroundColor: "#EADFD7",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(m.porcentaje, 2)}%`,
                        height: "100%",
                        backgroundColor: COLORES.alerta,
                        borderRadius: "999px",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL GASTO (CREAR / EDITAR / VER) */}
      {modalGastoAbierto && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            zIndex: 1000,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: COLORES.tarjeta,
              borderRadius: "14px",
              width: "100%",
              maxWidth: "740px",
              maxHeight: "92vh",
              overflowY: "auto",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: COLORES.texto }}>
                {modoModalGasto === "crear"
                  ? "Registrar Gasto"
                  : modoModalGasto === "editar"
                  ? "Editar Gasto"
                  : "Detalle del Gasto"}
              </h2>
              <button
                type="button"
                onClick={() => setModalGastoAbierto(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: COLORES.subtexto }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Escáner IA de comprobante */}
            {modoModalGasto !== "ver" && (
              <div
                style={{
                  backgroundColor: COLORES.primarioSuave,
                  border: `1px dashed ${COLORES.primario}`,
                  borderRadius: "12px",
                  padding: "14px",
                  marginBottom: "16px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: "0.9rem",
                        color: COLORES.primario,
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <Sparkles size={16} /> Lectura Automática con IA
                    </div>
                    <div style={{ fontSize: "0.78rem", color: COLORES.subtexto, marginTop: "2px" }}>
                      Toma o sube la foto del recibo/transferencia y la IA llenará fecha, proveedor, valor y comprobante.
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "8px 12px",
                        borderRadius: "8px",
                        backgroundColor: COLORES.primario,
                        color: "#FFFFFF",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        cursor: ocupadoImagen ? "not-allowed" : "pointer",
                        opacity: ocupadoImagen ? 0.7 : 1,
                        pointerEvents: ocupadoImagen ? "none" : "auto",
                      }}
                    >
                      {ocupadoImagen ? (
                        <Loader2 size={15} className="eco-spin" />
                      ) : (
                        <Upload size={15} />
                      )}
                      {procesandoFoto === "preparando"
                        ? "Optimizando..."
                        : ocupadoImagen
                        ? "Leyendo IA..."
                        : "Subir / Tomar Foto"}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        onChange={manejarSeleccionFoto}
                        disabled={ocupadoImagen}
                        style={{ display: "none" }}
                      />
                    </label>
                    {fFotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => ejecutarLecturaIa()}
                        disabled={ocupadoImagen}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "8px 12px",
                          borderRadius: "8px",
                          border: `1px solid ${COLORES.primario}`,
                          backgroundColor: "#FFFFFF",
                          color: COLORES.primario,
                          fontSize: "0.82rem",
                          fontWeight: 600,
                          cursor: ocupadoImagen ? "not-allowed" : "pointer",
                          opacity: ocupadoImagen ? 0.7 : 1,
                        }}
                      >
                        {ocupadoImagen ? (
                          <Loader2 size={14} className="eco-spin" />
                        ) : (
                          <Sparkles size={14} />
                        )}{" "}
                        {ocupadoImagen ? "Leyendo..." : "Leer con IA"}
                      </button>
                    )}
                  </div>
                </div>

                {ocupadoImagen && (
                  <div
                    role="status"
                    aria-live="polite"
                    style={{
                      marginTop: "10px",
                      padding: "10px 12px",
                      borderRadius: "10px",
                      backgroundColor: "#FFFFFF",
                      border: `1px solid ${COLORES.primario}`,
                      color: COLORES.primario,
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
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

                {resumenIa && (
                  <div
                    style={{
                      marginTop: "10px",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      backgroundColor: "#FFFFFF",
                      fontSize: "0.8rem",
                      color: COLORES.texto,
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <CheckCircle2 size={15} color={COLORES.acento} />
                    <span>{resumenIa}</span>
                  </div>
                )}
              </div>
            )}

            {(fFotoDataUrl || fFotoUrlExistente) && (
              <div style={{ marginBottom: "14px", textAlign: "center" }}>
                <div style={{ position: "relative", display: "inline-block" }}>
                  <img
                    src={fFotoDataUrl || fFotoUrlExistente || ""}
                    alt="Comprobante del gasto"
                    style={{
                      maxHeight: "220px",
                      maxWidth: "100%",
                      borderRadius: "10px",
                      border: `1px solid ${COLORES.borde}`,
                      display: "block",
                    }}
                  />
                  {ocupadoImagen && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: "10px",
                        backgroundColor: "rgba(25, 22, 18, 0.52)",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                        color: "#FFFFFF",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                      }}
                    >
                      <Loader2 size={28} className="eco-spin" />
                      <span>Leyendo comprobante...</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <form onSubmit={manejarGuardarGasto} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: "12px",
                }}
              >
                <div>
                  <label style={estiloLabel}>Fecha del Gasto Real *</label>
                  <input
                    type="date"
                    required
                    disabled={modoModalGasto === "ver"}
                    value={fFecha}
                    onChange={(e) => setFFecha(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Fecha de Registro (Sistema)</label>
                  <div
                    style={{
                      ...estiloInput,
                      backgroundColor: COLORES.fondo,
                      color: COLORES.subtexto,
                      fontSize: "0.82rem",
                    }}
                  >
                    {modoModalGasto === "crear"
                      ? "Automática al guardar"
                      : formatearFechaRegistroEcuador(fCreadoEn)}
                  </div>
                  {modoModalGasto !== "crear" && (
                    <div style={{ fontSize: "0.73rem", color: COLORES.subtexto, marginTop: "4px" }}>
                      Registrado por:{" "}
                      <strong style={{ color: COLORES.texto }}>
                        {fRegistradoPor || "Importación / Sistema"}
                      </strong>
                    </div>
                  )}
                </div>
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "6px",
                      marginBottom: "4px",
                    }}
                  >
                    <label style={{ ...estiloLabel, marginBottom: 0 }}>Categoría *</label>
                    {modoModalGasto !== "ver" && (
                      <button
                        type="button"
                        onClick={() => setModalCatAbierto(true)}
                        title="Agregar o editar categorías de gasto"
                        aria-label="Editar categorías"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          border: `1px solid ${COLORES.borde}`,
                          backgroundColor: "#FFFFFF",
                          color: COLORES.primario,
                          fontSize: "0.72rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Edit3 size={11} />
                        <span>Editar</span>
                      </button>
                    )}
                  </div>
                  <select
                    disabled={modoModalGasto === "ver"}
                    value={fCategoria}
                    onChange={(e) => setFCategoria(e.target.value as CategoriaGasto)}
                    style={estiloInput}
                  >
                    {categoriasActivas.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Proveedor */}
              <div
                style={{
                  padding: "12px",
                  borderRadius: "10px",
                  backgroundColor: COLORES.fondo,
                  border: `1px solid ${COLORES.borde}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "6px",
                  }}
                >
                  <label style={{ ...estiloLabel, marginBottom: 0 }}>Proveedor</label>
                  {modoModalGasto !== "ver" && (
                    <div style={{ display: "flex", gap: "6px" }}>
                      {fProveedorId && (
                        <button
                          type="button"
                          onClick={() => {
                            const provSel = proveedores.find((x) => x.id === fProveedorId);
                            if (provSel) abrirModalProveedor(provSel);
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "4px 9px",
                            borderRadius: "7px",
                            border: `1px solid ${COLORES.primario}`,
                            backgroundColor: "#FFFFFF",
                            color: COLORES.primario,
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          <Edit3 size={12} /> Editar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => abrirModalProveedor()}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "4px 9px",
                          borderRadius: "7px",
                          border: "none",
                          backgroundColor: COLORES.primario,
                          color: "#FFFFFF",
                          fontSize: "0.75rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Plus size={12} /> Nuevo
                      </button>
                    </div>
                  )}
                </div>
                <select
                  disabled={modoModalGasto === "ver"}
                  value={fProveedorId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setFProveedorId(id);
                    if (id) {
                      setFAutoCrearProv(false);
                      const p = proveedores.find((x) => x.id === id);
                      if (p) {
                        setFProvNombre(p.nombre);
                        setFCategoria(p.categoriaDefecto);
                      }
                    }
                  }}
                  style={estiloInput}
                >
                  <option value="">-- Nuevo proveedor / Sin vincular --</option>
                  {proveedores.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.alias ? `${p.alias} — ${p.nombre}` : p.nombre}
                    </option>
                  ))}
                </select>

                {!fProveedorId && modoModalGasto !== "ver" && (
                  <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        color: COLORES.primario,
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={fAutoCrearProv}
                        onChange={(e) => setFAutoCrearProv(e.target.checked)}
                      />
                      Crear proveedor automáticamente al guardar
                    </label>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="text"
                        value={fProvNombre}
                        onChange={(e) => setFProvNombre(e.target.value)}
                        placeholder="Nombre del proveedor"
                        style={estiloInput}
                      />
                      <input
                        type="text"
                        value={fProvBanco}
                        onChange={(e) => setFProvBanco(e.target.value)}
                        placeholder="Banco destino"
                        style={estiloInput}
                      />
                      <input
                        type="text"
                        value={fProvCuenta}
                        onChange={(e) => setFProvCuenta(e.target.value)}
                        placeholder="Cuenta destino"
                        style={estiloInput}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label style={estiloLabel}>Descripción / Concepto *</label>
                <input
                  type="text"
                  required
                  disabled={modoModalGasto === "ver"}
                  value={fDescripcion}
                  onChange={(e) => setFDescripcion(e.target.value)}
                  placeholder="Ej: Rosas rojas 10 paquetes, Follaje noviembre, Pago agua..."
                  style={estiloInput}
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                  gap: "10px",
                }}
              >
                <div>
                  <label style={estiloLabel}>Monto ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    disabled={modoModalGasto === "ver"}
                    value={fMonto}
                    onChange={(e) => setFMonto(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Comisión ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={modoModalGasto === "ver"}
                    value={fComision}
                    onChange={(e) => setFComision(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>IVA Com. ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    disabled={modoModalGasto === "ver"}
                    value={fIva}
                    onChange={(e) => setFIva(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Total Calculado</label>
                  <div
                    style={{
                      ...estiloInput,
                      backgroundColor: COLORES.fondo,
                      fontWeight: 700,
                      color: COLORES.primario,
                    }}
                  >
                    {formatearUsd(Number(fMonto || 0) + Number(fComision || 0) + Number(fIva || 0))}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: "10px",
                }}
              >
                <div>
                  <label style={estiloLabel}>Método de Pago</label>
                  <select
                    disabled={modoModalGasto === "ver"}
                    value={fMetodoPago}
                    onChange={(e) => setFMetodoPago(e.target.value as MetodoPagoGasto)}
                    style={estiloInput}
                  >
                    {METODOS_PAGO_GASTO.map((m) => (
                      <option key={m.codigo} value={m.codigo}>
                        {m.etiqueta}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={estiloLabel}>Banco / Cuenta Origen</label>
                  <input
                    type="text"
                    disabled={modoModalGasto === "ver"}
                    value={fBancoOrigen}
                    onChange={(e) => setFBancoOrigen(e.target.value)}
                    placeholder="Ej: Banco Pichincha, Deuna"
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>N.° Comprobante</label>
                  <input
                    type="text"
                    disabled={modoModalGasto === "ver"}
                    value={fNumComprobante}
                    onChange={(e) => setFNumComprobante(e.target.value)}
                    placeholder="Ej: 132485618"
                    style={estiloInput}
                  />
                </div>
              </div>

              {modoModalGasto !== "crear" && (
                <div>
                  <label style={estiloLabel}>Estado</label>
                  <select
                    disabled={modoModalGasto === "ver"}
                    value={fEstado}
                    onChange={(e) => setFEstado(e.target.value as EstadoGasto)}
                    style={estiloInput}
                  >
                    {ESTADOS_GASTO.map((es) => (
                      <option key={es.codigo} value={es.codigo}>
                        {es.etiqueta}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label style={estiloLabel}>Notas adicionales</label>
                <input
                  type="text"
                  disabled={modoModalGasto === "ver"}
                  value={fNotas}
                  onChange={(e) => setFNotas(e.target.value)}
                  placeholder="Observaciones opcionales..."
                  style={estiloInput}
                />
              </div>

              {duplicadoDetectado && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    backgroundColor: COLORES.alertaSuave,
                    border: `1px solid ${COLORES.alerta}`,
                    color: COLORES.texto,
                    fontSize: "0.82rem",
                    lineHeight: 1.4,
                  }}
                >
                  <strong>Posible comprobante duplicado:</strong> Ya existe un gasto registrado el{" "}
                  <strong>{duplicadoDetectado.fechaGasto}</strong> por{" "}
                  <strong>{formatearUsd(duplicadoDetectado.montoTotal)}</strong> (
                  {duplicadoDetectado.proveedorNombre || duplicadoDetectado.descripcion}
                  {duplicadoDetectado.numeroComprobante
                    ? ` · Comp. #${duplicadoDetectado.numeroComprobante}`
                    : ""}
                  ). Puedes guardarlo de todas formas si corresponde a otro pago.
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                {modoModalGasto === "ver" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setModoModalGasto("editar")}
                      style={{
                        padding: "9px 16px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: COLORES.primario,
                        color: "#FFFFFF",
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Editar Gasto
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalGastoAbierto(false)}
                      style={{
                        padding: "9px 16px",
                        borderRadius: "8px",
                        border: `1px solid ${COLORES.borde}`,
                        backgroundColor: COLORES.tarjeta,
                        color: COLORES.texto,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Cerrar
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setModalGastoAbierto(false)}
                      style={{
                        padding: "9px 16px",
                        borderRadius: "8px",
                        border: `1px solid ${COLORES.borde}`,
                        backgroundColor: COLORES.tarjeta,
                        color: COLORES.texto,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={guardandoGasto || ocupadoImagen}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "9px 18px",
                        borderRadius: "8px",
                        border: "none",
                        backgroundColor: duplicadoDetectado ? COLORES.alerta : COLORES.primario,
                        color: "#FFFFFF",
                        fontWeight: 600,
                        cursor: guardandoGasto || ocupadoImagen ? "not-allowed" : "pointer",
                        opacity: guardandoGasto || ocupadoImagen ? 0.7 : 1,
                      }}
                    >
                      {guardandoGasto && <Loader2 size={15} className="eco-spin" />}
                      <span>
                        {guardandoGasto
                          ? "Guardando..."
                          : ocupadoImagen
                          ? "Procesando foto..."
                          : duplicadoDetectado
                          ? "Guardar de todas formas"
                          : "Guardar Gasto"}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN DUPLICADO */}
      {confirmacionDuplicadoPendiente && (
        <div
          role="alertdialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.58)",
            zIndex: 1250,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: COLORES.tarjeta,
              borderRadius: "14px",
              width: "100%",
              maxWidth: "460px",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: COLORES.alerta }}>
              Posible Gasto Duplicado
            </h3>
            <div style={{ fontSize: "0.86rem", color: COLORES.texto, lineHeight: 1.45 }}>
              Ya existe un registro similar en el sistema:
              <div
                style={{
                  marginTop: "8px",
                  padding: "10px",
                  borderRadius: "8px",
                  backgroundColor: COLORES.alertaSuave,
                  border: `1px solid ${COLORES.alerta}`,
                }}
              >
                <strong>{confirmacionDuplicadoPendiente.fechaGasto}</strong> ·{" "}
                <strong>{formatearUsd(confirmacionDuplicadoPendiente.montoTotal)}</strong>
                <div>{confirmacionDuplicadoPendiente.detalle}</div>
                {confirmacionDuplicadoPendiente.numeroComprobante && (
                  <div>Comprobante: #{confirmacionDuplicadoPendiente.numeroComprobante}</div>
                )}
              </div>
              <div style={{ marginTop: "8px" }}>
                ¿Estás seguro de que deseas crear un registro duplicado?
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
              <button
                type="button"
                disabled={guardandoGasto}
                onClick={() => setConfirmacionDuplicadoPendiente(null)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: `1px solid ${COLORES.borde}`,
                  backgroundColor: COLORES.tarjeta,
                  color: COLORES.texto,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar / Revisar
              </button>
              <button
                type="button"
                disabled={guardandoGasto}
                onClick={() => ejecutarGuardadoGasto(true)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "none",
                  backgroundColor: COLORES.alerta,
                  color: "#FFFFFF",
                  fontWeight: 600,
                  cursor: guardandoGasto ? "not-allowed" : "pointer",
                  opacity: guardandoGasto ? 0.75 : 1,
                }}
              >
                {guardandoGasto && <Loader2 size={14} className="eco-spin" />}
                <span>{guardandoGasto ? "Guardando..." : "Sí, crear duplicado"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONFIRMACIÓN ELIMINAR GASTO */}
      {gastoPorEliminar && (
        <div
          role="alertdialog"
          aria-modal="true"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.55)",
            zIndex: 1100,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: COLORES.tarjeta,
              borderRadius: "14px",
              width: "100%",
              maxWidth: "440px",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.28)",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: COLORES.peligro }}>
              ¿Eliminar este gasto?
            </h3>
            <div style={{ fontSize: "0.86rem", color: COLORES.texto, lineHeight: 1.45 }}>
              Se eliminará el registro del <strong>{gastoPorEliminar.fechaGasto}</strong> por{" "}
              <strong>{formatearUsd(gastoPorEliminar.montoTotal)}</strong> (
              {gastoPorEliminar.proveedorNombre || gastoPorEliminar.descripcion}).
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
              <button
                type="button"
                disabled={eliminandoGasto}
                onClick={() => setGastoPorEliminar(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: `1px solid ${COLORES.borde}`,
                  backgroundColor: COLORES.tarjeta,
                  color: COLORES.texto,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminandoGasto}
                onClick={manejarConfirmarEliminarGasto}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "none",
                  backgroundColor: COLORES.peligro,
                  color: "#FFFFFF",
                  fontWeight: 600,
                  cursor: eliminandoGasto ? "not-allowed" : "pointer",
                  opacity: eliminandoGasto ? 0.75 : 1,
                }}
              >
                {eliminandoGasto && <Loader2 size={14} className="eco-spin" />}
                <span>{eliminandoGasto ? "Eliminando..." : "Confirmar Eliminar"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PROVEEDOR */}
      {modalProvAbierto && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            zIndex: 1200,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: COLORES.tarjeta,
              borderRadius: "14px",
              width: "100%",
              maxWidth: "540px",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "14px",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700 }}>
                {provEditandoId ? "Editar Proveedor" : "Nuevo Proveedor"}
              </h2>
              <button
                type="button"
                onClick={() => setModalProvAbierto(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: COLORES.subtexto }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={manejarGuardarProveedor} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div>
                <label style={estiloLabel}>Nombre o Razón Social *</label>
                <input
                  type="text"
                  required
                  value={pNombre}
                  onChange={(e) => setPNombre(e.target.value)}
                  style={estiloInput}
                />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={estiloLabel}>Alias / Nombre corto</label>
                  <input
                    type="text"
                    value={pAlias}
                    onChange={(e) => setPAlias(e.target.value)}
                    placeholder="Ej: Don José, Nayeflor"
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>RUC / Cédula</label>
                  <input
                    type="text"
                    value={pRuc}
                    onChange={(e) => setPRuc(e.target.value)}
                    style={estiloInput}
                  />
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={estiloLabel}>Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    value={pTelefono}
                    onChange={(e) => setPTelefono(e.target.value)}
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Categoría por defecto</label>
                  <select
                    value={pCategoria}
                    onChange={(e) => setPCategoria(e.target.value as CategoriaGasto)}
                    style={estiloInput}
                  >
                    {categoriasActivas.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={estiloLabel}>Banco</label>
                  <input
                    type="text"
                    value={pBanco}
                    onChange={(e) => setPBanco(e.target.value)}
                    placeholder="Ej: Banco Pichincha"
                    style={estiloInput}
                  />
                </div>
                <div>
                  <label style={estiloLabel}>Número de Cuenta</label>
                  <input
                    type="text"
                    value={pCuenta}
                    onChange={(e) => setPCuenta(e.target.value)}
                    style={estiloInput}
                  />
                </div>
              </div>
              <div>
                <label style={estiloLabel}>Correo electrónico</label>
                <input
                  type="email"
                  value={pEmail}
                  onChange={(e) => setPEmail(e.target.value)}
                  style={estiloInput}
                />
              </div>

              {duplicadoDetectado && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    backgroundColor: COLORES.alertaSuave,
                    border: `1px solid ${COLORES.alerta}`,
                    color: COLORES.texto,
                    fontSize: "0.82rem",
                    lineHeight: 1.4,
                  }}
                >
                  <strong>Posible comprobante duplicado:</strong> Ya existe un gasto registrado el{" "}
                  <strong>{duplicadoDetectado.fechaGasto}</strong> por{" "}
                  <strong>{formatearUsd(duplicadoDetectado.montoTotal)}</strong> (
                  {duplicadoDetectado.proveedorNombre || duplicadoDetectado.descripcion}
                  {duplicadoDetectado.numeroComprobante
                    ? ` · Comp. #${duplicadoDetectado.numeroComprobante}`
                    : ""}
                  ). Puedes guardarlo de todas formas si corresponde a otro pago.
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                <button
                  type="button"
                  onClick={() => setModalProvAbierto(false)}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "8px",
                    border: `1px solid ${COLORES.borde}`,
                    backgroundColor: COLORES.tarjeta,
                    color: COLORES.texto,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoProv}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 18px",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: COLORES.primario,
                    color: "#FFFFFF",
                    fontWeight: 600,
                    cursor: guardandoProv ? "not-allowed" : "pointer",
                    opacity: guardandoProv ? 0.75 : 1,
                  }}
                >
                  {guardandoProv && <Loader2 size={15} className="eco-spin" />}
                  <span>{guardandoProv ? "Guardando..." : "Guardar Proveedor"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL ADMINISTRAR CATEGORÍAS */}
      {modalCatAbierto && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            zIndex: 1200,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "16px",
          }}
        >
          <div
            style={{
              backgroundColor: COLORES.tarjeta,
              borderRadius: "14px",
              width: "100%",
              maxWidth: "560px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "20px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700 }}>
                Administrar Categorías de Gasto
              </h2>
              <button
                type="button"
                onClick={() => setModalCatAbierto(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: COLORES.subtexto }}
              >
                <X size={20} />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!catNuevaNombre.trim()) return;
                setGuardandoCat(true);
                try {
                  const res = await guardarCategoriaGastoAction({
                    negocio,
                    nombre: catNuevaNombre,
                    orden: categorias.length + 1,
                  });
                  if (!res.ok) {
                    setMensajeEstado({ tipo: "error", texto: res.error || "No se pudo crear la categoría." });
                    return;
                  }
                  setCatNuevaNombre("");
                  await recargarDatos();
                  if (modalGastoAbierto && res.categoria?.codigo) {
                    setFCategoria(res.categoria.codigo);
                  }
                } finally {
                  setGuardandoCat(false);
                }
              }}
              style={{ display: "flex", gap: "8px" }}
            >
              <input
                type="text"
                value={catNuevaNombre}
                onChange={(e) => setCatNuevaNombre(e.target.value)}
                placeholder="Nueva categoría (ej: Arriendo, Publicidad, Sueldos...)"
                style={{ ...estiloInput, flex: 1 }}
              />
              <button
                type="submit"
                disabled={guardandoCat}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 14px",
                  borderRadius: "8px",
                  border: "none",
                  backgroundColor: COLORES.primario,
                  color: "#FFFFFF",
                  fontWeight: 600,
                  cursor: guardandoCat ? "not-allowed" : "pointer",
                  opacity: guardandoCat ? 0.75 : 1,
                  whiteSpace: "nowrap",
                }}
              >
                {guardandoCat && <Loader2 size={14} className="eco-spin" />}
                <span>{guardandoCat ? "Agregando..." : "+ Agregar"}</span>
              </button>
            </form>

            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {categorias.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    padding: "9px 12px",
                    borderRadius: "10px",
                    backgroundColor: COLORES.fondo,
                    border: `1px solid ${COLORES.borde}`,
                    opacity: c.activo ? 1 : 0.55,
                  }}
                >
                  {catEditandoId === c.id ? (
                    <input
                      type="text"
                      value={catEditandoNombre}
                      onChange={(e) => setCatEditandoNombre(e.target.value)}
                      style={{ ...estiloInput, flex: 1 }}
                    />
                  ) : (
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: "0.86rem" }}>{c.nombre}</div>
                      <div style={{ fontSize: "0.7rem", color: COLORES.subtexto }}>{c.codigo}</div>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: "6px" }}>
                    {catEditandoId === c.id ? (
                      <>
                        <button
                          type="button"
                          disabled={guardandoCat}
                          onClick={async () => {
                            setGuardandoCat(true);
                            try {
                              await guardarCategoriaGastoAction({
                                negocio,
                                id: c.id,
                                nombre: catEditandoNombre,
                                orden: c.orden,
                                activo: c.activo,
                              });
                              setCatEditandoId(null);
                              await recargarDatos();
                            } finally {
                              setGuardandoCat(false);
                            }
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "5px 10px",
                            borderRadius: "7px",
                            border: "none",
                            backgroundColor: COLORES.acento,
                            color: "#FFFFFF",
                            fontSize: "0.76rem",
                            fontWeight: 600,
                            cursor: guardandoCat ? "not-allowed" : "pointer",
                            opacity: guardandoCat ? 0.75 : 1,
                          }}
                        >
                          {guardandoCat && <Loader2 size={12} className="eco-spin" />}
                          <span>Guardar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCatEditandoId(null)}
                          style={{
                            padding: "5px 10px",
                            borderRadius: "7px",
                            border: `1px solid ${COLORES.borde}`,
                            backgroundColor: "#FFFFFF",
                            fontSize: "0.76rem",
                            cursor: "pointer",
                          }}
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setCatEditandoId(c.id);
                            setCatEditandoNombre(c.nombre);
                          }}
                          style={{
                            padding: "5px 10px",
                            borderRadius: "7px",
                            border: `1px solid ${COLORES.primario}`,
                            backgroundColor: COLORES.primarioSuave,
                            color: COLORES.primario,
                            fontSize: "0.76rem",
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={guardandoCat}
                          onClick={async () => {
                            setGuardandoCat(true);
                            try {
                              await guardarCategoriaGastoAction({
                                negocio,
                                id: c.id,
                                nombre: c.nombre,
                                orden: c.orden,
                                activo: !c.activo,
                              });
                              await recargarDatos();
                            } finally {
                              setGuardandoCat(false);
                            }
                          }}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            padding: "5px 10px",
                            borderRadius: "7px",
                            border: `1px solid ${COLORES.borde}`,
                            backgroundColor: "#FFFFFF",
                            color: COLORES.texto,
                            fontSize: "0.76rem",
                            fontWeight: 600,
                            cursor: guardandoCat ? "not-allowed" : "pointer",
                            opacity: guardandoCat ? 0.75 : 1,
                          }}
                        >
                          {guardandoCat && <Loader2 size={12} className="eco-spin" />}
                          <span>{c.activo ? "Desactivar" : "Activar"}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
