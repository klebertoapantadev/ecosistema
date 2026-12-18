"use client";

import React, { useEffect, useState } from "react";
import { SelectConBuscador } from "@eco/datagrid";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardEdit,
  Clock,
  Flower2,
  Loader2,
  MapPin,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { obtenerConfiguracionLogisticaAction } from "../acciones-logistica";
import {
  analizarMensajePedidoConAriaAction,
  crearPedidoDesdeMensajeAriaAction,
  obtenerOpcionesNuevoPedidoAction,
  type ClienteLigeroSelectorPedido,
} from "../acciones-operaciones-taller";
import {
  UBICACIONES_FRECUENTES_FUNERARIAS_QUITO,
  type UbicacionFrecuenteLogistica,
} from "../logistica";
import {
  CLASIFICACIONES_OPERATIVAS_PEDIDO,
  OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES,
  OPCIONES_SALA_EXEQUIALES,
  RANGOS_HORARIO_ENTREGA_TIENDA,
  SOLICITANTES_EXEQUIALES_FRECUENTES,
  obtenerFechaHoyEcuadorYmd,
  type ClasificacionOperativaPedido,
  type EstadoPedidoConfig,
  type ProductoLigeroSelectorTaller,
} from "../operaciones-taller";
import type { ResultadoParseoPedidoAria } from "../utils/parsearPedidoAria";

export interface PropsModalWizardPedidoAria {
  abierto: boolean;
  negocio: string;
  estadosDisponibles: EstadoPedidoConfig[];
  onCerrar: () => void;
  onPedidoCreado: (resultado: { codigo: string; ordenId: string }) => void;
}

type ModoCreacionPedido = "manual" | "exequiales" | "texto";

const EJEMPLO_TELEGRAM = `Pedido #3💸NUEVA VENTA💸

🛒PEDIDO
Fecha: Jueves 19 de noviembre
Hora: De 12 pm a 2pm
Arreglo: Bouquet Coreano grande de 40 rosas rojas
1 set de mariposas ll
Color: FALTA

✍🏻TARJETA
Mensaje: Te amo con un cariño que el tiempo no ha borrado. Me encanta estar contigo, ver tu felicidad y soñar con poder hacerte feliz cada día.

De Oscar
Para Alejus
Firma: S/F

🚚DATOS ENTREGA
Sector: Leonisa corporate norte de Quito para Carcelen industrial
Dirección: https://maps.app.goo.gl/JB35dyKv2uxFHeHi9?g_st=awb
Recibe: Alejandra Merino 0967361525
Envia: feliz (Feliz) +593987746739`;

const EJEMPLO_EXEQUIALES = `Exequiales sala 4 , pedido por cristina`;

function construirDatosInicialesManual(hoyYmd: string): ResultadoParseoPedidoAria {
  return {
    clasificacionPedido: "FLORISTERIA_OCASIONES",
    origenTipo: "MANUAL_ADMIN",
    fechaEntrega: hoyYmd,
    franjaHoraria: "A) 09:00 - 13:00",
    horaEspecifica: "",
    productoResumen: "",
    items: [],
    clienteId: null,
    esClienteCredito: false,
    clienteSolicita: "",
    clienteTelefono: "",
    destinatarioFallecido: "",
    salaServicio: null,
    ubicacionEntrega: "",
    enlaceMapa: null,
    retiroEnLocal: false,
    dedicatoria: "",
    observaciones: "",
    totalUsd: undefined,
    estadoInicial: "NUEVO_CONFIRMADO",
    estadoPagoTipo: "CONFIRMADO",
    metodoPago: "manual",
    faltantes: [],
    usadoIa: false,
  };
}

function construirDatosInicialesExequiales(
  hoyYmd: string,
  tarifaExeq: number
): ResultadoParseoPedidoAria {
  return {
    clasificacionPedido: "EXEQUIALES",
    origenTipo: "EXEQUIALES_LLAMADA",
    fechaEntrega: hoyYmd,
    franjaHoraria: null,
    horaEspecifica: "Lo antes posible",
    productoResumen: "Set condolencias (3 arreglos)",
    items: [{ descripcion: "Set condolencias (3 arreglos)", cantidad: 1 }],
    clienteId: null,
    esClienteCredito: false,
    clienteSolicita: "Exequiales IESS",
    clienteTelefono: "",
    destinatarioFallecido: "",
    salaServicio: "",
    ubicacionEntrega: "Exequiales del IESS",
    enlaceMapa: null,
    retiroEnLocal: false,
    dedicatoria: "",
    observaciones: "",
    totalUsd: tarifaExeq,
    estadoInicial: "CONVENIO_IESS",
    estadoPagoTipo: "PENDIENTE",
    metodoPago: "convenio",
    faltantes: [],
    usadoIa: false,
  };
}

export function ModalWizardPedidoAria({
  abierto,
  negocio,
  estadosDisponibles,
  onCerrar,
  onPedidoCreado,
}: PropsModalWizardPedidoAria) {
  const hoyYmd = obtenerFechaHoyEcuadorYmd();

  const [modo, setModo] = useState<ModoCreacionPedido>("manual");
  const [pasoTexto, setPasoTexto] = useState<1 | 2>(1);
  const [textoMensaje, setTextoMensaje] = useState<string>("");
  const [analizando, setAnalizando] = useState<boolean>(false);
  const [guardando, setGuardando] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [cargandoOpciones, setCargandoOpciones] = useState<boolean>(false);
  const [productosCatalogo, setProductosCatalogo] = useState<ProductoLigeroSelectorTaller[]>([]);
  const [clientesCatalogo, setClientesCatalogo] = useState<ClienteLigeroSelectorPedido[]>([]);
  const [tarifaExequialesUsd, setTarifaExequialesUsd] = useState<number>(19.5);
  const [catalogoFunerarias, setCatalogoFunerarias] = useState<UbicacionFrecuenteLogistica[]>(() => {
    const negNorm = negocio.trim().toLowerCase();
    return negNorm === "tinkay" || negNorm === "margaritas"
      ? UBICACIONES_FRECUENTES_FUNERARIAS_QUITO.filter((u) => u.activo !== false)
      : [];
  });
  const [modoDireccionCondolencias, setModoDireccionCondolencias] = useState<"catalogo" | "manual">(
    "catalogo"
  );
  const [funerariaSeleccionadaId, setFunerariaSeleccionadaId] = useState<string>("");

  const [modoProducto, setModoProducto] = useState<"catalogo" | "texto">("catalogo");
  const [skuSeleccionado, setSkuSeleccionado] = useState<string>("");
  const [modoCliente, setModoCliente] = useState<"catalogo" | "manual">("manual");
  const [datos, setDatos] = useState<ResultadoParseoPedidoAria>(() =>
    construirDatosInicialesManual(hoyYmd)
  );

  useEffect(() => {
    if (!abierto) return;
    let activo = true;
    setErrorMsg(null);
    setModo("manual");
    setPasoTexto(1);
    setModoProducto("catalogo");
    setSkuSeleccionado("");
    setModoCliente("manual");
    setFunerariaSeleccionadaId("");
    setModoDireccionCondolencias(catalogoFunerarias.length > 0 ? "catalogo" : "manual");
    setDatos(construirDatosInicialesManual(obtenerFechaHoyEcuadorYmd()));

    setCargandoOpciones(true);
    Promise.all([
      obtenerOpcionesNuevoPedidoAction(negocio).catch(() => null),
      obtenerConfiguracionLogisticaAction(negocio).catch(() => null),
    ])
      .then(([res, cfgLog]) => {
        if (!activo) return;
        setCargandoOpciones(false);
        if (res && res.ok) {
          setProductosCatalogo(res.productosCatalogo);
          setClientesCatalogo(res.clientes);
          setTarifaExequialesUsd(res.tarifaExequialesUsd);
          if (res.productosCatalogo.length === 0) {
            setModoProducto("texto");
          }
        }
        if (cfgLog && Array.isArray(cfgLog.ubicacionesFrecuentes)) {
          const activas = cfgLog.ubicacionesFrecuentes.filter((u) => u.activo !== false);
          setCatalogoFunerarias(activas);
          if (activas.length === 0) {
            setModoDireccionCondolencias("manual");
          } else {
            setModoDireccionCondolencias("catalogo");
          }
        }
      })
      .catch(() => {
        if (activo) setCargandoOpciones(false);
      });

    return () => {
      activo = false;
    };
  }, [abierto, negocio]);

  if (!abierto) return null;

  const cambiarModo = (nuevoModo: ModoCreacionPedido) => {
    setErrorMsg(null);
    setModo(nuevoModo);
    setFunerariaSeleccionadaId("");
    setModoDireccionCondolencias(catalogoFunerarias.length > 0 ? "catalogo" : "manual");
    const fechaActual = obtenerFechaHoyEcuadorYmd();
    if (nuevoModo === "manual") {
      setModoProducto(productosCatalogo.length > 0 ? "catalogo" : "texto");
      setSkuSeleccionado("");
      setModoCliente("manual");
      setDatos(construirDatosInicialesManual(fechaActual));
    } else if (nuevoModo === "exequiales") {
      setModoProducto("texto");
      setSkuSeleccionado("");
      setModoCliente("manual");
      setDatos(construirDatosInicialesExequiales(fechaActual, tarifaExequialesUsd));
    } else {
      setPasoTexto(1);
    }
  };

  const handleAnalizar = async (textoOverride?: string) => {
    const txt = (textoOverride ?? textoMensaje).trim();
    if (txt.length < 4) {
      setErrorMsg("Pega el mensaje de ManyChat / Telegram o escribe los datos del pedido.");
      return;
    }
    setAnalizando(true);
    setErrorMsg(null);
    const res = await analizarMensajePedidoConAriaAction({
      negocio,
      textoMensaje: txt,
    });
    setAnalizando(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    const esExeq =
      res.datos.clasificacionPedido === "EXEQUIALES" ||
      res.datos.origenTipo === "EXEQUIALES_LLAMADA";
    setModoProducto("texto");
    setSkuSeleccionado("");
    setModoCliente("manual");
    setDatos({
      ...res.datos,
      totalUsd:
        res.datos.totalUsd && res.datos.totalUsd > 0
          ? res.datos.totalUsd
          : esExeq
            ? tarifaExequialesUsd
            : undefined,
      estadoPagoTipo:
        res.datos.estadoInicial === "NUEVO_CONFIRMADO" ? "CONFIRMADO" : "PENDIENTE",
    });
    setPasoTexto(2);
  };

  const handleSeleccionarProductoCatalogo = (clave: string) => {
    setSkuSeleccionado(clave);
    const p = productosCatalogo.find(
      (item) => `${item.productoId}::${item.varianteId}` === clave
    );
    if (!p) return;
    const varNom = (p.varianteNombre || "").trim();
    const resumen =
      varNom && varNom !== "Estándar" && !p.productoNombre.includes(varNom)
        ? `${p.productoNombre} (${varNom})`
        : p.productoNombre;
    setDatos((prev) => ({
      ...prev,
      productoResumen: resumen,
      items: [{ descripcion: resumen, cantidad: 1 }],
      totalUsd: p.pvp > 0 ? p.pvp : prev.totalUsd,
    }));
  };

  const handleSeleccionarFunerariaCatalogo = (funerariaId: string) => {
    setFunerariaSeleccionadaId(funerariaId);
    if (!funerariaId) return;
    const u = catalogoFunerarias.find((item) => item.id === funerariaId);
    if (!u) return;
    const direccionFormateada = u.direccion
      ? `${u.nombre} · ${u.direccion}`
      : `${u.nombre} (${u.sector})`;
    setDatos((prev) => ({
      ...prev,
      ubicacionEntrega: direccionFormateada,
      enlaceMapa: u.urlMaps || prev.enlaceMapa,
    }));
  };

  const handleSeleccionarClienteCatalogo = (cliId: string) => {
    if (!cliId) {
      setDatos((prev) => ({
        ...prev,
        clienteId: null,
        esClienteCredito: false,
      }));
      return;
    }
    const cli = clientesCatalogo.find((c) => c.id === cliId);
    if (!cli) return;
    setDatos((prev) => {
      const esExeq = prev.clasificacionPedido === "EXEQUIALES";
      const siguientePagoTipo = cli.tieneCredito
        ? "PENDIENTE"
        : prev.estadoPagoTipo ?? "CONFIRMADO";
      const siguienteEstado = esExeq
        ? "CONVENIO_IESS"
        : siguientePagoTipo === "CONFIRMADO"
          ? "NUEVO_CONFIRMADO"
          : cli.tieneCredito
            ? "CREDITO_PENDIENTE"
            : "NUEVO_POR_CONFIRMAR";
      return {
        ...prev,
        clienteId: cli.id,
        esClienteCredito: cli.tieneCredito,
        clienteSolicita: cli.nombre,
        clienteTelefono: cli.telefono || prev.clienteTelefono || "",
        estadoPagoTipo: siguientePagoTipo,
        estadoInicial: siguienteEstado,
      };
    });
  };

  const handleCambiarEstadoPago = (tipo: "CONFIRMADO" | "PENDIENTE") => {
    setDatos((prev) => {
      const esExeq = prev.clasificacionPedido === "EXEQUIALES";
      const estadoSig = esExeq
        ? "CONVENIO_IESS"
        : tipo === "CONFIRMADO"
          ? "NUEVO_CONFIRMADO"
          : prev.esClienteCredito && prev.clienteId
            ? "CREDITO_PENDIENTE"
            : "NUEVO_POR_CONFIRMAR";
      return {
        ...prev,
        estadoPagoTipo: tipo,
        estadoInicial: estadoSig,
      };
    });
  };

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const esExeq = datos.clasificacionPedido === "EXEQUIALES";
    if (!datos.productoResumen.trim()) {
      setErrorMsg("Selecciona o escribe el arreglo / producto del pedido.");
      return;
    }
    if (!datos.clienteSolicita.trim()) {
      setErrorMsg("Indica el cliente o quien solicita el pedido.");
      return;
    }
    const totalNum = Number(datos.totalUsd ?? 0);
    if (!esExeq && (!Number.isFinite(totalNum) || totalNum <= 0)) {
      setErrorMsg("Ingresa el valor del pedido en USD (mayor a $0.00) para registrarlo en Ventas.");
      return;
    }

    setGuardando(true);
    setErrorMsg(null);
    const res = await crearPedidoDesdeMensajeAriaAction({
      negocio,
      datos: {
        ...datos,
        totalUsd: esExeq && totalNum <= 0 ? tarifaExequialesUsd : totalNum,
      },
    });
    setGuardando(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setTextoMensaje("");
    onPedidoCreado({ codigo: res.codigo, ordenId: res.ordenId });
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "0.75rem",
    fontWeight: 700,
    color: "var(--ct-334155, #334155)",
    marginBottom: "4px",
  };
  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 10px",
    borderRadius: "8px",
    border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
    fontSize: "0.82rem",
    background: "var(--cf-ffffff, #FFFFFF)",
    color: "var(--ct-0f172a, #0F172A)",
    boxSizing: "border-box",
  };
  const pillToggle = (activo: boolean): React.CSSProperties => ({
    padding: "3px 9px",
    borderRadius: "999px",
    border: activo ? "1.5px solid #2F4737" : "1px solid var(--cb-cbd5e1, #CBD5E1)",
    background: activo ? "#2F4737" : "var(--cf-ffffff, #FFFFFF)",
    color: activo ? "#FFFFFF" : "var(--ct-475569, #475569)",
    fontSize: "0.71rem",
    fontWeight: 700,
    cursor: "pointer",
  });

  const mostrarFormulario = modo !== "texto" || pasoTexto === 2;
  const esExequiales = datos.clasificacionPedido === "EXEQUIALES";
  const esCondolencias = datos.clasificacionPedido === "CONDOLENCIAS";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.58)",
        zIndex: 80,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "14px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "700px",
          maxHeight: "92vh",
          overflowY: "auto",
          background: "var(--cf-ffffff, #FFFFFF)",
          borderRadius: "16px",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.28)",
        }}
      >
        {/* CABECERA */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                background:
                  modo === "texto"
                    ? "linear-gradient(135deg, #EC4899 0%, #7C3AED 100%)"
                    : modo === "exequiales"
                      ? "#4C1D95"
                      : "#2F4737",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {modo === "texto" ? (
                <Sparkles size={17} />
              ) : modo === "exequiales" ? (
                <Flower2 size={17} />
              ) : (
                <ClipboardEdit size={17} />
              )}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "1rem", color: "var(--ct-0f172a, #0F172A)" }}>
                Nuevo Pedido
              </h3>
              <div style={{ fontSize: "0.73rem", color: "var(--ct-64748b, #64748B)" }}>
                {modo === "manual"
                  ? "Ingreso manual con catálogo y cliente"
                  : modo === "exequiales"
                    ? `Exequiales IESS rápido ($${tarifaExequialesUsd.toFixed(2)})`
                    : pasoTexto === 1
                      ? "Paso 1 de 2 · Pega mensaje de ManyChat / Telegram"
                      : "Paso 2 de 2 · Revisa, completa valor y confirma"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            title="Cerrar ventana"
            aria-label="Cerrar"
            style={{
              border: "none",
              background: "transparent",
              cursor: "pointer",
              color: "var(--ct-64748b, #64748B)",
            }}
          >
            <X size={19} />
          </button>
        </div>

        {/* SELECTOR DE 3 MODOS DE CREACIÓN */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "8px",
            padding: "6px",
            borderRadius: "12px",
            background: "var(--cf-f8fafc, #F8FAFC)",
            border: "1px solid var(--cb-e2e8f0, #E2E8F0)",
          }}
        >
          {(
            [
              { id: "manual", titulo: "1) Manual", sub: "Catálogo + Cliente" },
              { id: "exequiales", titulo: "2) Exequiales Rápido", sub: `IESS $${tarifaExequialesUsd.toFixed(2)}` },
              { id: "texto", titulo: "3) Mensaje ManyChat", sub: "Analizar con ARIA" },
            ] as const
          ).map((tab) => {
            const act = modo === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => cambiarModo(tab.id)}
                title={tab.titulo}
                aria-label={tab.titulo}
                style={{
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: act
                    ? tab.id === "exequiales"
                      ? "1.5px solid #6D28D9"
                      : tab.id === "texto"
                        ? "1.5px solid #7C3AED"
                        : "1.5px solid #2F4737"
                    : "1px solid transparent",
                  background: act ? "#FFFFFF" : "transparent",
                  color: act ? "#0F172A" : "#475569",
                  textAlign: "left",
                  cursor: "pointer",
                  boxShadow: act ? "0 1px 4px rgba(15, 23, 42, 0.08)" : "none",
                }}
              >
                <div style={{ fontSize: "0.79rem", fontWeight: 800 }}>{tab.titulo}</div>
                <div style={{ fontSize: "0.69rem", color: "#64748B" }}>{tab.sub}</div>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div
            style={{
              padding: "9px 12px",
              borderRadius: "9px",
              background: "var(--cf-fef2f2, #FEF2F2)",
              border: "1px solid var(--cb-fecaca, #FECACA)",
              color: "var(--ct-991b1b, #991B1B)",
              fontSize: "0.8rem",
              fontWeight: 600,
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* MODO 3 · PASO 1: MENSAJE MANYCHAT / TELEGRAM CON ARIA */}
        {!mostrarFormulario ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: "0.74rem", color: "var(--ct-64748b, #64748B)", fontWeight: 600 }}>
                Ejemplos rápidos:
              </span>
              <button
                type="button"
                onClick={() => setTextoMensaje(EJEMPLO_TELEGRAM)}
                style={{
                  padding: "4px 9px",
                  borderRadius: "999px",
                  border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                  background: "var(--cf-f8fafc, #F8FAFC)",
                  color: "var(--ct-334155, #334155)",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Mensaje Telegram / ManyChat
              </button>
              <button
                type="button"
                onClick={() => setTextoMensaje(EJEMPLO_EXEQUIALES)}
                style={{
                  padding: "4px 9px",
                  borderRadius: "999px",
                  border: "1px solid var(--cb-e9d5ff, #E9D5FF)",
                  background: "var(--cf-faf5ff, #FAF5FF)",
                  color: "var(--ct-6b21a8, #6B21A8)",
                  fontSize: "0.72rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Exequiales rápido
              </button>
            </div>

            <textarea
              rows={9}
              value={textoMensaje}
              onChange={(e) => setTextoMensaje(e.target.value)}
              placeholder={`Pega aquí el mensaje de ManyChat / Telegram o escribe directo:\nEj: "Exequiales sala 4 , pedido por cristina"`}
              style={{
                ...inputStyle,
                resize: "vertical",
                fontFamily: "inherit",
                lineHeight: 1.45,
              }}
            />

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={onCerrar}
                style={{
                  padding: "8px 14px",
                  borderRadius: "8px",
                  border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                  background: "var(--cf-ffffff, #FFFFFF)",
                  color: "var(--ct-475569, #475569)",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={analizando || !textoMensaje.trim()}
                onClick={() => void handleAnalizar()}
                title="Analizar texto del pedido con ARIA"
                aria-label="Analizar con ARIA"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "9px",
                  border: "none",
                  background: "linear-gradient(135deg, #0F172A 0%, #312E81 100%)",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: analizando ? "wait" : "pointer",
                }}
              >
                {analizando ? <Loader2 size={14} className="eco-spin" /> : <Sparkles size={14} />}
                <span>{analizando ? "Analizando..." : "Analizar con ARIA"}</span>
              </button>
            </div>
          </div>
        ) : (
          /* FORMULARIO UNIFICADO (1) Manual, 2) Exequiales Rápido, 3) Revisión tras ARIA) */
          <form
            onSubmit={(e) => void handleGuardar(e)}
            style={{ display: "flex", flexDirection: "column", gap: "11px" }}
          >
            {modo === "texto" && datos.faltantes.length > 0 && (
              <div
                style={{
                  padding: "9px 12px",
                  borderRadius: "9px",
                  background: "var(--cf-fffbeb, #FFFBEB)",
                  border: "1px solid var(--cb-fde68a, #FDE68A)",
                  color: "var(--ct-92400e, #92400E)",
                  fontSize: "0.77rem",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "7px",
                }}
              >
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: "1px" }} />
                <div>
                  <strong>Datos por confirmar:</strong> {datos.faltantes.join(" · ")}
                </div>
              </div>
            )}

            {/* CLASIFICACIÓN + VALOR + ESTADO DE PAGO */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                gap: "10px",
              }}
            >
              <div>
                <label style={labelStyle}>Clasificación *</label>
                <select
                  value={datos.clasificacionPedido}
                  onChange={(e) => {
                    const cl = e.target.value as ClasificacionOperativaPedido;
                    if (cl === "CONDOLENCIAS") {
                      setFunerariaSeleccionadaId("");
                      setModoDireccionCondolencias(
                        catalogoFunerarias.length > 0 ? "catalogo" : "manual"
                      );
                    }
                    setDatos((prev) => ({
                      ...prev,
                      clasificacionPedido: cl,
                      origenTipo: cl === "EXEQUIALES" ? "EXEQUIALES_LLAMADA" : "MANUAL_ADMIN",
                      ...(cl === "EXEQUIALES" && !(prev.totalUsd && prev.totalUsd > 0)
                        ? { totalUsd: tarifaExequialesUsd, estadoInicial: "CONVENIO_IESS" }
                        : {}),
                    }));
                  }}
                  style={inputStyle}
                >
                  {CLASIFICACIONES_OPERATIVAS_PEDIDO.map((c) => (
                    <option key={c.clave} value={c.clave}>
                      {c.etiqueta}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Valor del Pedido (USD) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required={!esExequiales}
                  value={datos.totalUsd ?? ""}
                  onChange={(e) =>
                    setDatos((prev) => ({
                      ...prev,
                      totalUsd: e.target.value ? Number(e.target.value) : undefined,
                    }))
                  }
                  placeholder={esExequiales ? tarifaExequialesUsd.toFixed(2) : "0.00"}
                  style={{ ...inputStyle, fontWeight: 800 }}
                />
              </div>

              <div>
                <label style={labelStyle}>Estado Inicial *</label>
                <select
                  value={datos.estadoInicial}
                  onChange={(e) =>
                    setDatos((prev) => ({ ...prev, estadoInicial: e.target.value }))
                  }
                  style={{
                    ...inputStyle,
                    fontWeight: 700,
                    background: "var(--cf-fef3c7, #FEF3C7)",
                    color: "var(--ct-92400e, #92400E)",
                  }}
                >
                  {estadosDisponibles.map((est) => (
                    <option key={est.valor} value={est.valor}>
                      {est.etiqueta}
                    </option>
                  ))}
                  {datos.esClienteCredito && (
                    <option value="CREDITO_PENDIENTE">Crédito (CxC · A Taller)</option>
                  )}
                  {esExequiales && <option value="CONVENIO_IESS">Convenio Exequiales IESS</option>}
                </select>
              </div>
            </div>

            {/* PAGO CONFIRMADO VS PAGO PENDIENTE */}
            {esExequiales ? (
              <div
                style={{
                  padding: "8px 11px",
                  borderRadius: "9px",
                  background: "#F5F3FF",
                  border: "1px solid #DDD6FE",
                  color: "#5B21B6",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                }}
              >
                Convenio Exequiales IESS · Se envía directo a Taller y se registra como venta / CxC de ${Number(datos.totalUsd || tarifaExequialesUsd).toFixed(2)}.
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  padding: "9px 11px",
                  borderRadius: "10px",
                  background: "#FAF8F5",
                  border: "1px solid #E6E2DA",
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
                  <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#334155" }}>
                    Estado de Pago (se registra en Ventas) *
                  </span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      type="button"
                      onClick={() => handleCambiarEstadoPago("CONFIRMADO")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        border:
                          datos.estadoPagoTipo === "CONFIRMADO"
                            ? "1.5px solid #15803D"
                            : "1px solid #CBD5E1",
                        background: datos.estadoPagoTipo === "CONFIRMADO" ? "#DCFCE7" : "#FFFFFF",
                        color: datos.estadoPagoTipo === "CONFIRMADO" ? "#166534" : "#475569",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <CheckCircle2 size={13} />
                      <span>Pago confirmado</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCambiarEstadoPago("PENDIENTE")}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "5px 10px",
                        borderRadius: "8px",
                        border:
                          datos.estadoPagoTipo !== "CONFIRMADO"
                            ? "1.5px solid #B45309"
                            : "1px solid #CBD5E1",
                        background: datos.estadoPagoTipo !== "CONFIRMADO" ? "#FEF3C7" : "#FFFFFF",
                        color: datos.estadoPagoTipo !== "CONFIRMADO" ? "#92400E" : "#475569",
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Clock size={13} />
                      <span>Pago pendiente</span>
                    </button>
                  </div>
                </div>
                {datos.esClienteCredito && datos.estadoPagoTipo !== "CONFIRMADO" && (
                  <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#854D0E" }}>
                    ★ Cliente con crédito: pasará directo a Taller y se cargará a Cuentas por Cobrar.
                  </div>
                )}
              </div>
            )}

            {/* PRODUCTO / ARREGLO: DEL CATÁLOGO (CON BUSCADOR) O TEXTO SIMPLE */}
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <label style={{ ...labelStyle, marginBottom: 0 }}>
                  Arreglo / Producto * {cargandoOpciones ? "(cargando catálogo…)" : ""}
                </label>
                <div style={{ display: "flex", gap: "5px" }}>
                  <button
                    type="button"
                    onClick={() => setModoProducto("catalogo")}
                    style={pillToggle(modoProducto === "catalogo")}
                  >
                    Del catálogo ({productosCatalogo.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoProducto("texto")}
                    style={pillToggle(modoProducto === "texto")}
                  >
                    Texto simple
                  </button>
                </div>
              </div>

              {modo === "exequiales" && (
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {OPCIONES_DESCRIPCION_SERVICIO_EXEQUIALES.map((op) => (
                    <button
                      key={op}
                      type="button"
                      onClick={() =>
                        setDatos((prev) => ({
                          ...prev,
                          productoResumen: op,
                          items: [{ descripcion: op, cantidad: 1 }],
                        }))
                      }
                      style={{
                        padding: "3px 9px",
                        borderRadius: "999px",
                        border:
                          datos.productoResumen === op
                            ? "1.5px solid #6D28D9"
                            : "1px solid #DDD6FE",
                        background: datos.productoResumen === op ? "#EDE9FE" : "#FFFFFF",
                        color: "#5B21B6",
                        fontSize: "0.71rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {op}
                    </button>
                  ))}
                </div>
              )}

              {modoProducto === "catalogo" && (
                <SelectConBuscador
                  value={skuSeleccionado}
                  onChange={(e) => handleSeleccionarProductoCatalogo(e.target.value)}
                  placeholderBusqueda="Buscar arreglo, variante o precio…"
                  aria-label="Seleccionar producto del catálogo"
                  style={inputStyle}
                >
                  <option value="">-- Buscar y seleccionar producto del catálogo --</option>
                  {productosCatalogo.map((p) => {
                    const nomVar = (p.varianteNombre || "").trim();
                    const etq =
                      nomVar && nomVar !== "Estándar" && nomVar !== p.productoNombre
                        ? `${p.productoNombre} — ${nomVar}`
                        : p.productoNombre;
                    return (
                      <option
                        key={`${p.productoId}::${p.varianteId}`}
                        value={`${p.productoId}::${p.varianteId}`}
                      >
                        {etq} · ${p.pvp.toFixed(2)}
                      </option>
                    );
                  })}
                </SelectConBuscador>
              )}

              <input
                type="text"
                required
                value={datos.productoResumen}
                onChange={(e) =>
                  setDatos((prev) => ({
                    ...prev,
                    productoResumen: e.target.value,
                    items: [{ descripcion: e.target.value, cantidad: 1 }],
                  }))
                }
                placeholder="Detalle del arreglo / producto (editable)"
                style={inputStyle}
              />
            </div>

            {/* CLIENTE: DEL CATÁLOGO (CON BUSCADOR) O MANUAL */}
            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                  flexWrap: "wrap",
                }}
              >
                <label style={{ ...labelStyle, marginBottom: 0 }}>
                  Cliente (Quien Solicita / Envía) *
                </label>
                <div style={{ display: "flex", gap: "5px" }}>
                  <button
                    type="button"
                    onClick={() => setModoCliente("catalogo")}
                    style={pillToggle(modoCliente === "catalogo")}
                  >
                    <UserCheck size={11} style={{ marginRight: "3px", verticalAlign: "-1px" }} />
                    Del catálogo ({clientesCatalogo.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModoCliente("manual");
                      setDatos((prev) => ({
                        ...prev,
                        clienteId: null,
                        esClienteCredito: false,
                      }));
                    }}
                    style={pillToggle(modoCliente === "manual")}
                  >
                    Manual
                  </button>
                </div>
              </div>

              {modo === "exequiales" && (
                <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                  {SOLICITANTES_EXEQUIALES_FRECUENTES.map((sol) => (
                    <button
                      key={sol}
                      type="button"
                      onClick={() =>
                        setDatos((prev) => ({
                          ...prev,
                          clienteId: null,
                          esClienteCredito: false,
                          clienteSolicita: sol,
                        }))
                      }
                      style={{
                        padding: "3px 8px",
                        borderRadius: "999px",
                        border:
                          datos.clienteSolicita === sol
                            ? "1.5px solid #2F4737"
                            : "1px solid #CBD5E1",
                        background: datos.clienteSolicita === sol ? "#EAF3ED" : "#FFFFFF",
                        color: "#1F352C",
                        fontSize: "0.7rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {sol}
                    </button>
                  ))}
                </div>
              )}

              {modoCliente === "catalogo" && (
                <SelectConBuscador
                  value={datos.clienteId ?? ""}
                  onChange={(e) => handleSeleccionarClienteCatalogo(e.target.value)}
                  placeholderBusqueda="Buscar cliente por nombre, teléfono o VIP…"
                  aria-label="Seleccionar cliente del catálogo"
                  style={inputStyle}
                >
                  <option value="">-- Seleccionar cliente registrado / VIP --</option>
                  {clientesCatalogo.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.tieneCredito ? `★ ${c.etiquetaCredito || "VIP"} · ` : ""}
                      {c.nombre}
                      {c.telefono ? ` (${c.telefono})` : ""}
                    </option>
                  ))}
                </SelectConBuscador>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "10px",
                }}
              >
                <div>
                  <label style={labelStyle}>Nombre del Cliente / Solicitante *</label>
                  <input
                    type="text"
                    required
                    value={datos.clienteSolicita}
                    onChange={(e) =>
                      setDatos((prev) => ({ ...prev, clienteSolicita: e.target.value }))
                    }
                    placeholder="Nombre del cliente"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Teléfono / WhatsApp</label>
                  <input
                    type="text"
                    value={datos.clienteTelefono}
                    onChange={(e) =>
                      setDatos((prev) => ({ ...prev, clienteTelefono: e.target.value }))
                    }
                    placeholder="099..."
                    style={inputStyle}
                  />
                </div>
              </div>
            </div>

            {/* FECHA Y HORARIO */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                gap: "10px",
              }}
            >
              <div>
                <label style={labelStyle}>Fecha de Entrega *</label>
                <input
                  type="date"
                  required
                  value={datos.fechaEntrega}
                  onChange={(e) =>
                    setDatos((prev) => ({ ...prev, fechaEntrega: e.target.value }))
                  }
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Franja Horaria</label>
                <select
                  value={datos.franjaHoraria ?? ""}
                  onChange={(e) =>
                    setDatos((prev) => ({
                      ...prev,
                      franjaHoraria: e.target.value || null,
                    }))
                  }
                  style={inputStyle}
                >
                  <option value="">Sin franja / Hora puntual</option>
                  {RANGOS_HORARIO_ENTREGA_TIENDA.map((r) => (
                    <option key={r.codigo} value={r.valor}>
                      {r.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Hora / Detalle Horario</label>
                <input
                  type="text"
                  value={datos.horaEspecifica ?? ""}
                  onChange={(e) =>
                    setDatos((prev) => ({
                      ...prev,
                      horaEspecifica: e.target.value || null,
                    }))
                  }
                  placeholder={esExequiales ? "Máx 14:00 / Lo antes posible" : "De 12 pm a 2pm"}
                  style={inputStyle}
                />
              </div>
            </div>

            {/* DESTINATARIO Y SALA / DIRECCIÓN */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "10px",
              }}
            >
              <div>
                <label style={labelStyle}>
                  {esExequiales ? "Persona Fallecida" : "Destinatario / Quien Recibe"}
                </label>
                <input
                  type="text"
                  value={datos.destinatarioFallecido}
                  onChange={(e) =>
                    setDatos((prev) => ({ ...prev, destinatarioFallecido: e.target.value }))
                  }
                  placeholder={esExequiales ? "Nombre completo (o Por confirmar)" : "Nombre y teléfono"}
                  style={inputStyle}
                />
              </div>

              {esExequiales && (
                <div>
                  <label style={labelStyle}>Sala Exequiales</label>
                  <select
                    value={datos.salaServicio ?? ""}
                    onChange={(e) =>
                      setDatos((prev) => ({ ...prev, salaServicio: e.target.value || null }))
                    }
                    style={inputStyle}
                  >
                    <option value="">Por confirmar / Capilla</option>
                    {OPCIONES_SALA_EXEQUIALES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {esCondolencias ? (
              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <label style={{ ...labelStyle, marginBottom: 0 }}>
                    Funeraria / Sector / Dirección de Entrega
                  </label>
                  <div style={{ display: "flex", gap: "5px" }}>
                    <button
                      type="button"
                      disabled={catalogoFunerarias.length === 0}
                      onClick={() => setModoDireccionCondolencias("catalogo")}
                      style={{
                        ...pillToggle(
                          modoDireccionCondolencias === "catalogo" &&
                            catalogoFunerarias.length > 0
                        ),
                        opacity: catalogoFunerarias.length === 0 ? 0.5 : 1,
                        cursor: catalogoFunerarias.length === 0 ? "not-allowed" : "pointer",
                      }}
                    >
                      <MapPin size={11} style={{ marginRight: "3px", verticalAlign: "-1px" }} />
                      Del catálogo ({catalogoFunerarias.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModoDireccionCondolencias("manual");
                        setFunerariaSeleccionadaId("");
                      }}
                      style={pillToggle(modoDireccionCondolencias === "manual")}
                    >
                      Manual
                    </button>
                  </div>
                </div>

                {modoDireccionCondolencias === "catalogo" && catalogoFunerarias.length > 0 && (
                  <SelectConBuscador
                    value={funerariaSeleccionadaId}
                    onChange={(e) => handleSeleccionarFunerariaCatalogo(e.target.value)}
                    placeholderBusqueda="Buscar funeraria, camposanto o sector…"
                    aria-label="Seleccionar funeraria del catálogo"
                    style={inputStyle}
                  >
                    <option value="">-- Seleccionar funeraria o camposanto --</option>
                    {catalogoFunerarias.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nombre} ({u.sector})
                      </option>
                    ))}
                  </SelectConBuscador>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: "10px",
                  }}
                >
                  <div>
                    <label style={labelStyle}>Sector / Dirección de Entrega</label>
                    <input
                      type="text"
                      value={datos.ubicacionEntrega}
                      onChange={(e) =>
                        setDatos((prev) => ({ ...prev, ubicacionEntrega: e.target.value }))
                      }
                      placeholder="Nombre de funeraria, sala o dirección manual"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Enlace Google Maps</label>
                    <input
                      type="url"
                      value={datos.enlaceMapa ?? ""}
                      onChange={(e) =>
                        setDatos((prev) => ({ ...prev, enlaceMapa: e.target.value || null }))
                      }
                      placeholder="https://maps.app.goo.gl/..."
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "10px",
                }}
              >
                <div>
                  <label style={labelStyle}>Sector / Dirección de Entrega</label>
                  <input
                    type="text"
                    value={datos.ubicacionEntrega}
                    onChange={(e) =>
                      setDatos((prev) => ({ ...prev, ubicacionEntrega: e.target.value }))
                    }
                    placeholder="Sector, calles o retiro en local"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Enlace Google Maps</label>
                  <input
                    type="url"
                    value={datos.enlaceMapa ?? ""}
                    onChange={(e) =>
                      setDatos((prev) => ({ ...prev, enlaceMapa: e.target.value || null }))
                    }
                    placeholder="https://maps.app.goo.gl/..."
                    style={inputStyle}
                  />
                </div>
              </div>
            )}

            {!esExequiales && (
              <div>
                <label style={labelStyle}>Mensaje de Tarjeta (Dedicatoria)</label>
                <textarea
                  rows={2}
                  value={datos.dedicatoria}
                  onChange={(e) =>
                    setDatos((prev) => ({ ...prev, dedicatoria: e.target.value }))
                  }
                  placeholder="Mensaje opcional para la tarjeta"
                  style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
                />
              </div>
            )}

            <div>
              <label style={labelStyle}>Observaciones / Datos Adicionales</label>
              <input
                type="text"
                value={datos.observaciones}
                onChange={(e) =>
                  setDatos((prev) => ({ ...prev, observaciones: e.target.value }))
                }
                placeholder="Colores, extras o indicaciones para taller"
                style={inputStyle}
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "8px",
                flexWrap: "wrap",
                marginTop: "4px",
              }}
            >
              {modo === "texto" ? (
                <button
                  type="button"
                  onClick={() => setPasoTexto(1)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "5px",
                    padding: "8px 13px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-334155, #334155)",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Editar Texto</span>
                </button>
              ) : (
                <span />
              )}

              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={onCerrar}
                  style={{
                    padding: "8px 13px",
                    borderRadius: "8px",
                    border: "1px solid var(--cb-cbd5e1, #CBD5E1)",
                    background: "var(--cf-ffffff, #FFFFFF)",
                    color: "var(--ct-475569, #475569)",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  title="Guardar pedido y registrar venta"
                  aria-label="Guardar Pedido"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "9px 16px",
                    borderRadius: "9px",
                    border: "none",
                    background: "#15803D",
                    color: "#FFFFFF",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    cursor: guardando ? "wait" : "pointer",
                  }}
                >
                  {guardando ? (
                    <Loader2 size={14} className="eco-spin" />
                  ) : (
                    <CheckCircle2 size={14} />
                  )}
                  <span>{guardando ? "Guardando..." : "Guardar Pedido"}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
