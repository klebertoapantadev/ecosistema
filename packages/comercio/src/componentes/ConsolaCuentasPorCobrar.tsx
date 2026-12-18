"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { DataGrid, SelectConBuscador, type ColumnaDataGrid } from "@eco/datagrid";
import { validarTextoConfirmacionEliminacion } from "@eco/primitivas";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  FileDown,
  History,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import {
  actualizarCuentaCobrarAction,
  buscarClientesParaCreditoAction,
  configurarCreditoClienteAction,
  eliminarCuentaCobrarAction,
  obtenerPanelCuentasPorCobrarAction,
  registrarAbonoCuentaCobrarAction,
  registrarCargoRetroactivoCreditoAction,
} from "../acciones-cuentas-por-cobrar";
import {
  construirTextoEstadoCuentaWhatsapp,
  distribuirAbonoFifo,
  ETIQUETAS_CREDITO_SUGERIDAS,
  normalizarFechaEcuadorYmdCxC,
  type AbonoCxCRegistro,
  type ClienteCreditoCxC,
  type ItemPendienteCxC,
  type PanelCuentasPorCobrar,
  type ResumenDeudorCxC,
} from "../cuentas-por-cobrar";
import { generarPdfInformeCuentasPorCobrar } from "../pdf-informe-cxc";

export interface PropsConsolaCuentasPorCobrar {
  negocio: string;
  datosIniciales: PanelCuentasPorCobrar;
}

type PestanaCxC = "resumen" | "pendientes" | "clientes" | "historial";

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "9px 11px",
  borderRadius: "10px",
  border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
  backgroundColor: "var(--cf-ffffff, #FFFFFF)",
  color: "var(--ct-221e1b, #221E1B)",
  fontSize: "0.84rem",
  outline: "none",
  boxSizing: "border-box",
};

const estiloLabel: React.CSSProperties = {
  display: "block",
  fontSize: "0.75rem",
  fontWeight: 700,
  color: "var(--ct-57524c, #57524C)",
  marginBottom: "5px",
};

function formatearUsd(valor: number): string {
  return `$${(Number(valor) || 0).toFixed(2)}`;
}

function leerArchivoComoBase64(
  file: File
): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const idx = dataUrl.indexOf(",");
      resolve({
        base64: idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl,
        mimeType: file.type || "image/jpeg",
        previewUrl: dataUrl,
      });
    };
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

export function ConsolaCuentasPorCobrar({
  negocio,
  datosIniciales,
}: PropsConsolaCuentasPorCobrar) {
  const negNorm = negocio.trim().toLowerCase();
  const hoyYmd = useMemo(() => normalizarFechaEcuadorYmdCxC(), []);

  const [panel, setPanel] = useState<PanelCuentasPorCobrar>(datosIniciales);
  const [pestana, setPestana] = useState<PestanaCxC>("resumen");
  const [recargando, setRecargando] = useState(false);
  const [mensajeOk, setMensajeOk] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiadoClave, setCopiadoClave] = useState<string | null>(null);

  // Filtros detalle pendientes
  const [filtroDeudorClave, setFiltroDeudorClave] = useState<string>("TODOS");
  const [filtroTipoDeudor, setFiltroTipoDeudor] = useState<string>("TODOS");
  const [busquedaPendiente, setBusquedaPendiente] = useState<string>("");

  // Modal Cargo Retroactivo
  const [modalRetroAbierto, setModalRetroAbierto] = useState(false);
  const [retroClienteId, setRetroClienteId] = useState<string>("");
  const [retroFecha, setRetroFecha] = useState<string>(hoyYmd);
  const [retroMonto, setRetroMonto] = useState<string>("");
  const [retroClasif, setRetroClasif] = useState<string>("DOMICILIO");
  const [retroDetalle, setRetroDetalle] = useState<string>("");
  const [retroNotas, setRetroNotas] = useState<string>("");
  const [guardandoRetro, setGuardandoRetro] = useState(false);

  // Modal Gestión de Crédito en Clientes
  const [busquedaCliente, setBusquedaCliente] = useState<string>("");
  const [filtroSoloCredito, setFiltroSoloCredito] = useState<boolean>(false);
  const [resultadosBusquedaClientes, setResultadosBusquedaClientes] = useState<
    ClienteCreditoCxC[] | null
  >(null);
  const [buscandoClientes, setBuscandoClientes] = useState<boolean>(false);
  const [errorBusquedaClientes, setErrorBusquedaClientes] = useState<string | null>(null);
  const [procesandoClienteId, setProcesandoClienteId] = useState<string | null>(null);
  const [modalNuevoCliAbierto, setModalNuevoCliAbierto] = useState(false);
  const [nuevoCliNombre, setNuevoCliNombre] = useState("");
  const [nuevoCliTel, setNuevoCliTel] = useState("");
  const [nuevoCliCorreo, setNuevoCliCorreo] = useState("");
  const [nuevoCliEtiqueta, setNuevoCliEtiqueta] = useState("VIP");
  const [guardandoNuevoCli, setGuardandoNuevoCli] = useState(false);

  // Modal Registrar Cobro / Abono (Solo Admin)
  const [deudorCobro, setDeudorCobro] = useState<ResumenDeudorCxC | null>(null);
  const [seleccionItemsCobro, setSeleccionItemsCobro] = useState<Record<string, boolean>>({});
  const [montosPorItem, setMontosPorItem] = useState<Record<string, string>>({});
  const [cobroFecha, setCobroFecha] = useState<string>(hoyYmd);
  const [cobroMetodo, setCobroMetodo] = useState<string>("TRANSFERENCIA");
  const [cobroBanco, setCobroBanco] = useState<string>("");
  const [cobroComprobante, setCobroComprobante] = useState<string>("");
  const [cobroNotas, setCobroNotas] = useState<string>("");
  const [cobroFoto, setCobroFoto] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
  } | null>(null);
  const [montoAbonarRapido, setMontoAbonarRapido] = useState<string>("");
  const [guardandoCobro, setGuardandoCobro] = useState(false);

  // Modal Editar Cuenta por Cobrar
  const [itemEditando, setItemEditando] = useState<ItemPendienteCxC | null>(null);
  const [editFechaEntrega, setEditFechaEntrega] = useState<string>("");
  const [editMontoUsd, setEditMontoUsd] = useState<string>("");
  const [editClasif, setEditClasif] = useState<string>("DOMICILIO");
  const [editDetalle, setEditDetalle] = useState<string>("");
  const [editNotas, setEditNotas] = useState<string>("");
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  // Modal Eliminar Cuenta por Cobrar
  const [itemEliminando, setItemEliminando] = useState<ItemPendienteCxC | null>(null);
  const [textoConfirmacionElim, setTextoConfirmacionElim] = useState<string>("");
  const [motivoElim, setMotivoElim] = useState<string>("");
  const [eliminandoItem, setEliminandoItem] = useState(false);

  // Informe PDF
  const [generandoPdf, setGenerandoPdf] = useState(false);

  // Visor de foto comprobante en historial
  const [fotoVisorUrl, setFotoVisorUrl] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    setRecargando(true);
    setErrorMsg(null);
    const res = await obtenerPanelCuentasPorCobrarAction(negNorm);
    setRecargando(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setPanel(res.datos);
  }, [negNorm]);

  const copiarEstadoWhatsapp = async (deudor: ResumenDeudorCxC) => {
    const texto = construirTextoEstadoCuentaWhatsapp(
      deudor,
      panel.itemsPendientes,
      negNorm === "margaritas" ? "Margaritas Floristería" : "Tinkay Floristería"
    );
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoClave(deudor.deudorClave);
      setMensajeOk(`Estado de cuenta de "${deudor.nombre}" copiado al portapapeles.`);
      setTimeout(() => setCopiadoClave(null), 2200);
    } catch {
      setErrorMsg("No se pudo copiar al portapapeles.");
    }
  };

  const abrirModalCobro = (deudor: ResumenDeudorCxC, itemFocalId?: string) => {
    const itemsDeudor = panel.itemsPendientes.filter(
      (it) => it.deudorClave === deudor.deudorClave && it.saldoPendiente > 0.005
    );
    const selIni: Record<string, boolean> = {};
    const montosIni: Record<string, string> = {};
    let montoInicialTotal = 0;
    for (const it of itemsDeudor) {
      const marcado = itemFocalId ? it.id === itemFocalId : true;
      selIni[it.id] = marcado;
      montosIni[it.id] = it.saldoPendiente.toFixed(2);
      if (marcado) montoInicialTotal += it.saldoPendiente;
    }
    setDeudorCobro(deudor);
    setSeleccionItemsCobro(selIni);
    setMontosPorItem(montosIni);
    setMontoAbonarRapido(montoInicialTotal > 0 ? montoInicialTotal.toFixed(2) : "");
    setCobroFecha(hoyYmd);
    setCobroMetodo("TRANSFERENCIA");
    setCobroBanco("");
    setCobroComprobante("");
    setCobroNotas("");
    setCobroFoto(null);
    setErrorMsg(null);
  };

  const abrirModalCobroPorItem = (it: ItemPendienteCxC) => {
    const encontrado = panel.resumenDeudores.find((d) => d.deudorClave === it.deudorClave);
    const deudor: ResumenDeudorCxC = encontrado ?? {
      deudorClave: it.deudorClave,
      tipoDeudor: it.tipoDeudor,
      clienteId: it.clienteId ?? null,
      convenioCodigo: it.convenioCodigo ?? null,
      nombre: it.deudorNombre,
      telefono: it.deudorTelefono ?? null,
      correo: null,
      etiquetaCredito: it.etiquetaCredito ?? null,
      cantidadPendientes: 1,
      saldoPendienteTotal: it.saldoPendiente,
      fechaMasAntigua: it.fechaEntrega,
      fechaMasReciente: it.fechaEntrega,
      diasAntiguedadMax: 0,
    };
    abrirModalCobro(deudor, it.id);
  };

  const abrirModalEdicion = (it: ItemPendienteCxC) => {
    setItemEditando(it);
    setEditFechaEntrega(it.fechaEntrega);
    setEditMontoUsd(it.montoTotal.toFixed(2));
    setEditClasif(it.clasificacionPedido || "DOMICILIO");
    setEditDetalle(it.descripcion);
    setEditNotas(it.observaciones || "");
    setErrorMsg(null);
  };

  const handleGuardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemEditando) return;
    const montoNum = Number(editMontoUsd);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      setErrorMsg("Ingresa un valor válido mayor a $0.00.");
      return;
    }
    if (montoNum < itemEditando.montoPagado - 0.005) {
      setErrorMsg(
        `El valor no puede ser menor al monto ya abonado (${formatearUsd(itemEditando.montoPagado)}).`
      );
      return;
    }
    if (!editDetalle.trim()) {
      setErrorMsg("Ingresa el detalle del arreglo o servicio.");
      return;
    }

    setGuardandoEdicion(true);
    setErrorMsg(null);
    const res = await actualizarCuentaCobrarAction({
      negocio: negNorm,
      ordenId: itemEditando.id,
      fechaEntrega: editFechaEntrega,
      montoUsd: montoNum,
      productoResumen: editDetalle.trim(),
      clasificacionPedido: editClasif,
      observaciones: editNotas.trim() || null,
    });
    setGuardandoEdicion(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setItemEditando(null);
    setMensajeOk(`Cuenta por cobrar ${res.codigo} actualizada correctamente.`);
    await recargar();
  };

  const abrirModalEliminacion = (it: ItemPendienteCxC) => {
    setItemEliminando(it);
    setTextoConfirmacionElim("");
    setMotivoElim("");
    setErrorMsg(null);
  };

  const handleConfirmarEliminacion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemEliminando) return;
    if (!validarTextoConfirmacionEliminacion(textoConfirmacionElim, itemEliminando.codigo)) {
      setErrorMsg(`Escribe "Eliminar" o "${itemEliminando.codigo}" para confirmar.`);
      return;
    }
    setEliminandoItem(true);
    setErrorMsg(null);
    const res = await eliminarCuentaCobrarAction({
      negocio: negNorm,
      ordenId: itemEliminando.id,
      motivo: motivoElim.trim() || null,
    });
    setEliminandoItem(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setItemEliminando(null);
    setMensajeOk(`Cuenta por cobrar ${res.codigo} eliminada.`);
    await recargar();
  };

  const itemsDelDeudorCobro = useMemo(() => {
    if (!deudorCobro) return [];
    return panel.itemsPendientes.filter(
      (it) => it.deudorClave === deudorCobro.deudorClave && it.saldoPendiente > 0.005
    );
  }, [deudorCobro, panel.itemsPendientes]);

  const quincenasDelDeudor = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const it of itemsDelDeudorCobro) {
      if (!mapa.has(it.quincenaClave)) {
        mapa.set(it.quincenaClave, it.quincenaEtiqueta);
      }
    }
    return Array.from(mapa.entries()).map(([clave, etiqueta]) => ({ clave, etiqueta }));
  }, [itemsDelDeudorCobro]);

  const totalSeleccionadoCobro = useMemo(() => {
    let suma = 0;
    for (const it of itemsDelDeudorCobro) {
      if (!seleccionItemsCobro[it.id]) continue;
      const val = Number(montosPorItem[it.id] ?? it.saldoPendiente) || 0;
      suma += Math.min(it.saldoPendiente, Math.max(0, val));
    }
    return Math.round(suma * 100) / 100;
  }, [itemsDelDeudorCobro, seleccionItemsCobro, montosPorItem]);

  const seleccionarPorQuincena = (quincenaClave: string) => {
    const nextSel: Record<string, boolean> = {};
    const nextMontos: Record<string, string> = {};
    let suma = 0;
    for (const it of itemsDelDeudorCobro) {
      const match = quincenaClave === "TODAS" || it.quincenaClave === quincenaClave;
      nextSel[it.id] = match;
      nextMontos[it.id] = it.saldoPendiente.toFixed(2);
      if (match) suma += it.saldoPendiente;
    }
    setSeleccionItemsCobro(nextSel);
    setMontosPorItem(nextMontos);
    setMontoAbonarRapido(suma > 0 ? suma.toFixed(2) : "");
  };

  const aplicarMontoAbonoRapido = (valorTexto: string) => {
    setMontoAbonarRapido(valorTexto);
    const num = Number(valorTexto);
    if (!Number.isFinite(num) || num <= 0) {
      const nextSel: Record<string, boolean> = {};
      for (const it of itemsDelDeudorCobro) nextSel[it.id] = false;
      setSeleccionItemsCobro(nextSel);
      return;
    }
    const dist = distribuirAbonoFifo(itemsDelDeudorCobro, num);
    setSeleccionItemsCobro(dist.seleccion);
    setMontosPorItem(dist.montos);
  };

  const handleDescargarInformePdf = async (deudorUnico?: ResumenDeudorCxC) => {
    setGenerandoPdf(true);
    setErrorMsg(null);
    try {
      const itemsInforme = deudorUnico
        ? panel.itemsPendientes.filter((it) => it.deudorClave === deudorUnico.deudorClave)
        : pestana === "pendientes"
          ? itemsFiltrados
          : panel.itemsPendientes;
      const deudoresInforme = deudorUnico ? [deudorUnico] : panel.resumenDeudores;
      const bytes = await generarPdfInformeCuentasPorCobrar({
        negocioNombre: negNorm === "margaritas" ? "Margaritas Floristería" : "Tinkay Floristería",
        fechaEmision: hoyYmd,
        tituloFiltro: deudorUnico
          ? deudorUnico.nombre
          : pestana === "pendientes" && (filtroDeudorClave !== "TODOS" || filtroTipoDeudor !== "TODOS" || busquedaPendiente.trim())
            ? "Selección filtrada"
            : "Cartera completa",
        items: itemsInforme,
        deudores: deudoresInforme,
      });
      const blob = new Blob([Uint8Array.from(bytes)], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = deudorUnico
        ? deudorUnico.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 28)
        : "general";
      a.href = url;
      a.download = `informe-cxc-${negNorm}-${slug}-${hoyYmd}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "No se pudo generar el informe PDF.");
    } finally {
      setGenerandoPdf(false);
    }
  };

  const handleGuardarCobro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deudorCobro) return;

    const aplicaciones = itemsDelDeudorCobro
      .filter((it) => seleccionItemsCobro[it.id])
      .map((it) => {
        const montoNum = Math.round(
          Math.min(it.saldoPendiente, Math.max(0, Number(montosPorItem[it.id] ?? 0))) * 100
        ) / 100;
        return {
          tipo: it.tipoOrigen,
          id: it.id,
          monto: montoNum,
        };
      })
      .filter((a) => a.monto > 0);

    if (aplicaciones.length === 0) {
      setErrorMsg("Selecciona al menos un ítem pendiente con monto mayor a $0.00.");
      return;
    }

    setGuardandoCobro(true);
    setErrorMsg(null);
    const res = await registrarAbonoCuentaCobrarAction({
      negocio: negNorm,
      tipoDeudor: deudorCobro.tipoDeudor,
      clienteId: deudorCobro.clienteId ?? null,
      convenioCodigo: deudorCobro.convenioCodigo ?? null,
      deudorNombre: deudorCobro.nombre,
      fechaPago: cobroFecha,
      montoTotal: totalSeleccionadoCobro,
      metodoPago: cobroMetodo,
      bancoOrigen: cobroBanco.trim() || null,
      numeroComprobante: cobroComprobante.trim() || null,
      observaciones: cobroNotas.trim() || null,
      comprobanteBase64: cobroFoto?.base64 ?? null,
      comprobanteMimeType: cobroFoto?.mimeType ?? null,
      aplicaciones,
    });
    setGuardandoCobro(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setDeudorCobro(null);
    setMensajeOk(
      `Cobro registrado (${formatearUsd(res.montoAplicado)}) aplicado a ${res.aplicaciones} ítem(s).`
    );
    await recargar();
  };

  const handleGuardarRetro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retroClienteId) {
      setErrorMsg("Selecciona un cliente con crédito.");
      return;
    }
    const monto = Number(retroMonto);
    if (!Number.isFinite(monto) || monto <= 0) {
      setErrorMsg("Ingresa un monto válido mayor a $0.00.");
      return;
    }
    if (!retroDetalle.trim()) {
      setErrorMsg("Describe brevemente el arreglo o detalle entregado.");
      return;
    }

    setGuardandoRetro(true);
    setErrorMsg(null);
    const res = await registrarCargoRetroactivoCreditoAction({
      negocio: negNorm,
      clienteId: retroClienteId,
      fechaEntrega: retroFecha,
      montoUsd: monto,
      productoResumen: retroDetalle.trim(),
      clasificacionPedido: retroClasif,
      observaciones: retroNotas.trim() || null,
    });
    setGuardandoRetro(false);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setModalRetroAbierto(false);
    setRetroMonto("");
    setRetroDetalle("");
    setRetroNotas("");
    setMensajeOk(`Cargo retroactivo ${res.codigo} (${formatearUsd(monto)}) agregado a CxC.`);
    await recargar();
  };

  useEffect(() => {
    const q = busquedaCliente.trim();
    if (pestana !== "clientes" || q.length < 2) {
      setResultadosBusquedaClientes(null);
      setBuscandoClientes(false);
      setErrorBusquedaClientes(null);
      return;
    }

    let activo = true;
    setBuscandoClientes(true);
    setErrorBusquedaClientes(null);
    const timer = setTimeout(() => {
      void buscarClientesParaCreditoAction({
        negocio: negNorm,
        consulta: q,
        soloCredito: filtroSoloCredito,
      }).then((res) => {
        if (!activo) return;
        setBuscandoClientes(false);
        if (!res.ok) {
          setErrorBusquedaClientes(res.error);
          return;
        }
        setResultadosBusquedaClientes(res.clientes);
      });
    }, 280);

    return () => {
      activo = false;
      clearTimeout(timer);
    };
  }, [pestana, busquedaCliente, filtroSoloCredito, negNorm]);

  const handleToggleCredito = async (
    cliente: ClienteCreditoCxC,
    nuevoEstado: boolean,
    etiqueta?: string
  ) => {
    setProcesandoClienteId(cliente.id);
    setErrorMsg(null);
    const esDesdeDirectorio =
      Boolean(cliente.directorioId) || cliente.id.startsWith("dir:");
    const res = await configurarCreditoClienteAction(
      esDesdeDirectorio
        ? {
            negocio: negNorm,
            directorioId: cliente.directorioId || cliente.id.slice(4),
            tieneCredito: nuevoEstado,
            etiquetaCredito: etiqueta ?? cliente.etiquetaCredito ?? "VIP",
            nuevoCliente: {
              nombre: cliente.nombre,
              telefono: cliente.telefono ?? null,
              correo: cliente.correo ?? null,
            },
          }
        : {
            negocio: negNorm,
            clienteId: cliente.id,
            tieneCredito: nuevoEstado,
            etiquetaCredito: etiqueta ?? cliente.etiquetaCredito ?? "VIP",
          }
    );
    setProcesandoClienteId(null);

    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }

    setMensajeOk(
      nuevoEstado
        ? `Crédito habilitado para "${cliente.nombre}".`
        : `Crédito desactivado para "${cliente.nombre}".`
    );
    await recargar();
    const q = busquedaCliente.trim();
    if (q.length >= 2) {
      const resRefresco = await buscarClientesParaCreditoAction({
        negocio: negNorm,
        consulta: q,
        soloCredito: filtroSoloCredito,
      });
      if (resRefresco.ok) {
        setResultadosBusquedaClientes(resRefresco.clientes);
      }
    }
  };

  const handleCrearClienteCredito = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoCliNombre.trim()) {
      setErrorMsg("Ingresa el nombre del cliente.");
      return;
    }
    setGuardandoNuevoCli(true);
    setErrorMsg(null);
    const res = await configurarCreditoClienteAction({
      negocio: negNorm,
      tieneCredito: true,
      etiquetaCredito: nuevoCliEtiqueta,
      nuevoCliente: {
        nombre: nuevoCliNombre.trim(),
        telefono: nuevoCliTel.trim() || null,
        correo: nuevoCliCorreo.trim() || null,
      },
    });
    setGuardandoNuevoCli(false);
    if (!res.ok) {
      setErrorMsg(res.error);
      return;
    }
    setModalNuevoCliAbierto(false);
    setNuevoCliNombre("");
    setNuevoCliTel("");
    setNuevoCliCorreo("");
    setMensajeOk(`Cliente "${nuevoCliNombre.trim()}" creado con crédito activo.`);
    await recargar();
  };

  const itemsFiltrados = useMemo(() => {
    const q = busquedaPendiente.trim().toLowerCase();
    return panel.itemsPendientes.filter((it) => {
      if (filtroDeudorClave !== "TODOS" && it.deudorClave !== filtroDeudorClave) return false;
      if (filtroTipoDeudor !== "TODOS" && it.tipoDeudor !== filtroTipoDeudor) return false;
      if (q) {
        const bolsa = `${it.codigo} ${it.deudorNombre} ${it.descripcion} ${it.quincenaEtiqueta}`.toLowerCase();
        if (!bolsa.includes(q)) return false;
      }
      return true;
    });
  }, [panel.itemsPendientes, filtroDeudorClave, filtroTipoDeudor, busquedaPendiente]);

  const clientesFiltrados = useMemo(() => {
    const q = busquedaCliente.trim().toLowerCase();
    if (q.length >= 2 && resultadosBusquedaClientes !== null) {
      return resultadosBusquedaClientes;
    }
    return panel.todosClientes.filter((c) => {
      if (filtroSoloCredito && !c.tieneCredito) return false;
      if (q) {
        const bolsa = `${c.nombre} ${c.telefono || ""} ${c.correo || ""} ${c.etiquetaCredito || ""}`.toLowerCase();
        if (!bolsa.includes(q)) return false;
      }
      return true;
    });
  }, [panel.todosClientes, busquedaCliente, filtroSoloCredito, resultadosBusquedaClientes]);

  const columnasPendientes: ColumnaDataGrid<ItemPendienteCxC>[] = [
    {
      id: "fecha",
      encabezado: "Fecha Entrega",
      valor: (r) => r.fechaEntrega,
      render: (r) => (
        <div style={{ display: "grid", gap: "2px" }}>
          <strong style={{ fontSize: "0.82rem", color: "#221E1B" }}>{r.fechaEntrega}</strong>
          <span style={{ fontSize: "0.7rem", color: "#847D74" }}>{r.quincenaEtiqueta}</span>
          {r.ultimaFechaPago && (
            <span style={{ fontSize: "0.68rem", color: "#15803D", fontWeight: 700 }}>
              Últ. pago: {r.ultimaFechaPago}
            </span>
          )}
        </div>
      ),
    },
    {
      id: "deudor",
      encabezado: "Cliente / Convenio",
      valor: (r) => r.deudorNombre,
      render: (r) => (
        <div style={{ display: "grid", gap: "2px" }}>
          <strong style={{ fontSize: "0.82rem", color: "#221E1B" }}>{r.deudorNombre}</strong>
          <span
            style={{
              display: "inline-block",
              width: "fit-content",
              padding: "1px 7px",
              borderRadius: "999px",
              fontSize: "0.68rem",
              fontWeight: 700,
              backgroundColor: r.tipoDeudor === "CONVENIO_EXEQUIALES" ? "#F5F3FF" : "#FEFCE8",
              color: r.tipoDeudor === "CONVENIO_EXEQUIALES" ? "#6D28D9" : "#854D0E",
              border:
                r.tipoDeudor === "CONVENIO_EXEQUIALES"
                  ? "1px solid #DDD6FE"
                  : "1px solid #FDE047",
            }}
          >
            {r.etiquetaCredito || (r.tipoDeudor === "CONVENIO_EXEQUIALES" ? "IESS" : "VIP")}
          </span>
        </div>
      ),
    },
    {
      id: "codigo",
      encabezado: "Código",
      valor: (r) => r.codigo,
      render: (r) => (
        <div style={{ display: "grid", gap: "2px" }}>
          <span style={{ fontWeight: 700, fontSize: "0.8rem" }}>{r.codigo}</span>
          {r.esCargoRetroactivo && (
            <span style={{ fontSize: "0.68rem", color: "#92400E" }}>Cargo retroactivo</span>
          )}
        </div>
      ),
    },
    {
      id: "detalle",
      encabezado: "Detalle",
      valor: (r) => r.descripcion,
      render: (r) => (
        <div style={{ maxWidth: "280px", fontSize: "0.8rem", color: "#3A3530" }}>
          <div>{r.descripcion}</div>
          {r.observaciones && (
            <div style={{ fontSize: "0.69rem", color: "#847D74", marginTop: "2px" }}>
              {r.observaciones}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "saldo",
      encabezado: "Saldo Pendiente",
      valor: (r) => r.saldoPendiente,
      render: (r) => (
        <div style={{ textAlign: "right" }}>
          <strong style={{ fontSize: "0.88rem", color: "#B91C1C" }}>
            {formatearUsd(r.saldoPendiente)}
          </strong>
          {r.montoPagado > 0.005 && (
            <div style={{ fontSize: "0.68rem", color: "#15803D", fontWeight: 600 }}>
              Abonado {formatearUsd(r.montoPagado)} de {formatearUsd(r.montoTotal)}
            </div>
          )}
        </div>
      ),
    },
    {
      id: "acciones",
      encabezado: "Acciones",
      valor: (r) => r.codigo,
      render: (r) => {
        const esOrdenEditable = r.tipoOrigen === "ORDEN_TALLER";
        const tieneAbonos = r.montoPagado > 0.005;
        return (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "5px" }}>
            {panel.esAdminCxC && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  abrirModalCobroPorItem(r);
                }}
                title="Registrar pago total o abono parcial"
                aria-label={`Abonar ${r.codigo}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 8px",
                  borderRadius: "7px",
                  border: "none",
                  backgroundColor: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.71rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <DollarSign size={12} />
                <span>Abonar</span>
              </button>
            )}
            {panel.puedeRegistrarCargoRetroactivo && esOrdenEditable && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    abrirModalEdicion(r);
                  }}
                  title="Editar fecha de entrega, valor o detalle"
                  aria-label={`Editar ${r.codigo}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "4px 8px",
                    borderRadius: "7px",
                    border: "1px solid #D5CFC4",
                    backgroundColor: "#FFFFFF",
                    color: "#221E1B",
                    fontSize: "0.71rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Edit3 size={12} />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  disabled={tieneAbonos}
                  onClick={(e) => {
                    e.stopPropagation();
                    abrirModalEliminacion(r);
                  }}
                  title={
                    tieneAbonos
                      ? "No se puede eliminar porque ya tiene abonos aplicados"
                      : "Eliminar cuenta por cobrar"
                  }
                  aria-label={`Eliminar ${r.codigo}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "4px 8px",
                    borderRadius: "7px",
                    border: tieneAbonos ? "1px solid #E5E7EB" : "1px solid #FECACA",
                    backgroundColor: tieneAbonos ? "#F3F4F6" : "#FEF2F2",
                    color: tieneAbonos ? "#9CA3AF" : "#991B1B",
                    fontSize: "0.71rem",
                    fontWeight: 700,
                    cursor: tieneAbonos ? "not-allowed" : "pointer",
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const columnasHistorial: ColumnaDataGrid<AbonoCxCRegistro>[] = [
    {
      id: "fecha",
      encabezado: "Fecha Pago",
      valor: (r) => r.fechaPago,
      render: (r) => <strong style={{ fontSize: "0.82rem" }}>{r.fechaPago}</strong>,
    },
    {
      id: "deudor",
      encabezado: "Deudor",
      valor: (r) => r.deudorNombre,
      render: (r) => (
        <div style={{ display: "grid", gap: "2px" }}>
          <strong style={{ fontSize: "0.82rem" }}>{r.deudorNombre}</strong>
          <span style={{ fontSize: "0.7rem", color: "#847D74" }}>
            {r.aplicaciones.length} ítem(s):{" "}
            {r.aplicaciones
              .slice(0, 3)
              .map((a) => a.codigo)
              .join(", ")}
            {r.aplicaciones.length > 3 ? ` +${r.aplicaciones.length - 3}` : ""}
          </span>
        </div>
      ),
    },
    {
      id: "metodo",
      encabezado: "Método / Ref.",
      valor: (r) => `${r.metodoPago} ${r.numeroComprobante || ""}`,
      render: (r) => (
        <div style={{ fontSize: "0.78rem", color: "#57524C" }}>
          <div>
            <strong>{r.metodoPago}</strong>
            {r.bancoOrigen ? ` · ${r.bancoOrigen}` : ""}
          </div>
          {r.numeroComprobante && <div>Comp: {r.numeroComprobante}</div>}
        </div>
      ),
    },
    {
      id: "monto",
      encabezado: "Cobrado",
      valor: (r) => r.montoTotal,
      render: (r) => (
        <strong style={{ fontSize: "0.9rem", color: "#15803D" }}>
          {formatearUsd(r.montoTotal)}
        </strong>
      ),
    },
    {
      id: "comprobante",
      encabezado: "Soporte",
      valor: (r) => r.registradoPorNombre || "",
      render: (r) => (
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {r.comprobanteUrl && (
            <button
              type="button"
              onClick={() => setFotoVisorUrl(r.comprobanteUrl!)}
              style={{
                padding: "4px 8px",
                borderRadius: "7px",
                border: "1px solid #C6DEC9",
                backgroundColor: "#EAF3ED",
                color: "#1F352C",
                fontSize: "0.72rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Ver Foto
            </button>
          )}
          <span style={{ fontSize: "0.72rem", color: "#847D74" }}>
            {r.registradoPorNombre || "Admin"}
          </span>
        </div>
      ),
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px", paddingBottom: "40px" }}>
      {/* CABECERA */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          backgroundColor: "#FFFFFF",
          border: "1px solid #E6E2DA",
          borderRadius: "16px",
          padding: "16px",
        }}
      >
        <div style={{ display: "grid", gap: "4px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <Wallet size={20} color="#2F4737" />
            <h1 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800, color: "#221E1B" }}>
              Cuentas por Cobrar
            </h1>
            <span
              style={{
                padding: "2px 9px",
                borderRadius: "999px",
                backgroundColor: "#F5F3FF",
                border: "1px solid #DDD6FE",
                color: "#6D28D9",
                fontSize: "0.72rem",
                fontWeight: 700,
              }}
            >
              Exequiales desde 01 Dic 2026 · {formatearUsd(panel.tarifaExequialesUsd)} c/u
            </span>
          </div>
          <p style={{ margin: 0, fontSize: "0.8rem", color: "#57524C" }}>
            Cartera de clientes VIP / con crédito y liquidaciones quincenales de Exequiales IESS. Sin límite bloqueante y sin doble conteo en Ventas.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <a
            href="/panel/ventas"
            title="Ir a Ventas y Transferencias"
            aria-label="Ver Ventas"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "10px",
              border: "1px solid #D5CFC4",
              backgroundColor: "#FFFFFF",
              color: "#221E1B",
              fontSize: "0.8rem",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            <ExternalLink size={14} />
            <span>Ver Ventas</span>
          </a>

          <button
            type="button"
            onClick={() => void recargar()}
            disabled={recargando}
            title="Actualizar cuentas por cobrar"
            aria-label="Actualizar"
            className="btn-responsive-accion"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "10px",
              border: "1px solid #D5CFC4",
              backgroundColor: "#FFFFFF",
              color: "#221E1B",
              fontSize: "0.8rem",
              fontWeight: 700,
              cursor: recargando ? "wait" : "pointer",
            }}
          >
            {recargando ? <Loader2 size={14} className="eco-spin" /> : <RefreshCw size={14} />}
            <span className="btn-texto-responsive">Actualizar</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDescargarInformePdf()}
            disabled={generandoPdf}
            title="Descargar informe PDF de valores pendientes"
            aria-label="Informe PDF"
            className="btn-responsive-accion"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "10px",
              border: "1px solid #C6DEC9",
              backgroundColor: "#EAF3ED",
              color: "#1F352C",
              fontSize: "0.8rem",
              fontWeight: 700,
              cursor: generandoPdf ? "wait" : "pointer",
            }}
          >
            {generandoPdf ? <Loader2 size={14} className="eco-spin" /> : <FileDown size={14} />}
            <span className="btn-texto-responsive">Informe PDF</span>
          </button>

          {panel.puedeRegistrarCargoRetroactivo && (
            <button
              type="button"
              onClick={() => {
                setRetroClienteId(panel.clientesCredito[0]?.id ?? "");
                setRetroFecha(hoyYmd);
                setModalRetroAbierto(true);
              }}
              title="Registrar orden pasada pendiente de cobro para cliente con crédito"
              aria-label="Cargo Retroactivo"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "8px 13px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "#2F4737",
                color: "#FFFFFF",
                fontSize: "0.8rem",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              <Plus size={14} />
              <span>Cargo Retroactivo</span>
            </button>
          )}
        </div>
      </div>

      {/* ALERTAS */}
      {errorMsg && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            padding: "11px 14px",
            borderRadius: "12px",
            backgroundColor: "#FEF2F2",
            border: "1px solid #FECACA",
            color: "#991B1B",
            fontSize: "0.82rem",
            fontWeight: 600,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
            <AlertCircle size={16} />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            style={{ border: "none", background: "transparent", cursor: "pointer", color: "#991B1B" }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {mensajeOk && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            padding: "11px 14px",
            borderRadius: "12px",
            backgroundColor: "#F0FDF4",
            border: "1px solid #BBF7D0",
            color: "#166534",
            fontSize: "0.82rem",
            fontWeight: 600,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
            <CheckCircle2 size={16} />
            {mensajeOk}
          </span>
          <button
            type="button"
            onClick={() => setMensajeOk(null)}
            style={{ border: "none", background: "transparent", cursor: "pointer", color: "#166534" }}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* KPIS */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "12px",
        }}
      >
        <div
          style={{
            padding: "14px",
            borderRadius: "14px",
            backgroundColor: "#FFFFFF",
            border: "1px solid #E6E2DA",
          }}
        >
          <div style={{ fontSize: "0.73rem", fontWeight: 700, color: "#847D74" }}>
            TOTAL POR COBRAR
          </div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#B91C1C", marginTop: "4px" }}>
            {formatearUsd(panel.kpis.totalPorCobrar)}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#57524C", marginTop: "2px" }}>
            {panel.itemsPendientes.length} ítems pendientes
          </div>
        </div>

        <div
          style={{
            padding: "14px",
            borderRadius: "14px",
            backgroundColor: "#FEFCE8",
            border: "1px solid #FDE047",
          }}
        >
          <div style={{ fontSize: "0.73rem", fontWeight: 700, color: "#854D0E" }}>
            CLIENTES VIP / CRÉDITO
          </div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#713F12", marginTop: "4px" }}>
            {formatearUsd(panel.kpis.montoClientesVip)}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#854D0E", marginTop: "2px" }}>
            {panel.kpis.clientesVipConSaldo} cliente(s) con saldo · {panel.clientesCredito.length} habilitados
          </div>
        </div>

        <div
          style={{
            padding: "14px",
            borderRadius: "14px",
            backgroundColor: "#F5F3FF",
            border: "1px solid #DDD6FE",
          }}
        >
          <div style={{ fontSize: "0.73rem", fontWeight: 700, color: "#6D28D9" }}>
            EXEQUIALES IESS (DESDE DIC 2026)
          </div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#4C1D95", marginTop: "4px" }}>
            {formatearUsd(panel.kpis.exequialesPendientesMonto)}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#6D28D9", marginTop: "2px" }}>
            {panel.kpis.exequialesPendientesCantidad} entrega(s) por liquidar
          </div>
        </div>

        <div
          style={{
            padding: "14px",
            borderRadius: "14px",
            backgroundColor: "#F0FDF4",
            border: "1px solid #BBF7D0",
          }}
        >
          <div style={{ fontSize: "0.73rem", fontWeight: 700, color: "#166534" }}>
            COBRADO ESTE MES
          </div>
          <div style={{ fontSize: "1.45rem", fontWeight: 800, color: "#15803D", marginTop: "4px" }}>
            {formatearUsd(panel.kpis.cobradoMesActual)}
          </div>
          <div style={{ fontSize: "0.72rem", color: "#166534", marginTop: "2px" }}>
            {panel.abonos.length} cobro(s) registrados
          </div>
        </div>
      </div>

      {/* PESTAÑAS */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          flexWrap: "wrap",
          borderBottom: "1px solid #E6E2DA",
          paddingBottom: "8px",
        }}
      >
        {(
          [
            { id: "resumen", label: `Por Cliente / Convenio (${panel.resumenDeudores.length})` },
            { id: "pendientes", label: `Detalle Pendientes (${panel.itemsPendientes.length})` },
            { id: "clientes", label: `Clientes con Crédito (${panel.clientesCredito.length})` },
            { id: "historial", label: `Historial de Cobros (${panel.abonos.length})` },
          ] as Array<{ id: PestanaCxC; label: string }>
        ).map((t) => {
          const act = pestana === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setPestana(t.id)}
              style={{
                padding: "7px 13px",
                borderRadius: "999px",
                border: act ? "1.5px solid #2F4737" : "1px solid #D5CFC4",
                backgroundColor: act ? "#2F4737" : "#FFFFFF",
                color: act ? "#FFFFFF" : "#57524C",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: RESUMEN POR DEUDOR */}
      {pestana === "resumen" && (
        <div style={{ display: "grid", gap: "12px" }}>
          {panel.resumenDeudores.length === 0 ? (
            <div
              style={{
                padding: "36px 20px",
                textAlign: "center",
                backgroundColor: "#FFFFFF",
                border: "1px solid #E6E2DA",
                borderRadius: "14px",
                color: "#57524C",
                fontSize: "0.9rem",
              }}
            >
              No hay saldos pendientes por cobrar en este momento.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
                gap: "12px",
              }}
            >
              {panel.resumenDeudores.map((d) => {
                const esConv = d.tipoDeudor === "CONVENIO_EXEQUIALES";
                return (
                  <div
                    key={d.deudorClave}
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: esConv ? "1.5px solid #DDD6FE" : "1px solid #E6E2DA",
                      borderRadius: "14px",
                      padding: "14px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                      <div style={{ display: "grid", gap: "3px" }}>
                        <strong style={{ fontSize: "0.95rem", color: "#221E1B" }}>
                          {d.nombre}
                        </strong>
                        <span
                          style={{
                            display: "inline-block",
                            width: "fit-content",
                            padding: "1px 8px",
                            borderRadius: "999px",
                            fontSize: "0.69rem",
                            fontWeight: 800,
                            backgroundColor: esConv ? "#F5F3FF" : "#FEFCE8",
                            color: esConv ? "#6D28D9" : "#854D0E",
                            border: esConv ? "1px solid #DDD6FE" : "1px solid #FDE047",
                          }}
                        >
                          {d.etiquetaCredito || (esConv ? "Convenio Quincenal" : "VIP")}
                        </span>
                        {d.telefono && (
                          <span style={{ fontSize: "0.75rem", color: "#57524C" }}>
                            WhatsApp: {d.telefono}
                          </span>
                        )}
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "1.22rem", fontWeight: 800, color: "#B91C1C" }}>
                          {formatearUsd(d.saldoPendienteTotal)}
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "#57524C" }}>
                          {d.cantidadPendientes} pendiente(s)
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: "0.75rem",
                        color: "#57524C",
                        backgroundColor: "#FAF8F5",
                        padding: "7px 10px",
                        borderRadius: "8px",
                      }}
                    >
                      Más antiguo: <strong>{d.fechaMasAntigua || "—"}</strong> ({d.diasAntiguedadMax}{" "}
                      día(s)) · Último: <strong>{d.fechaMasReciente || "—"}</strong>
                    </div>

                    <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setFiltroDeudorClave(d.deudorClave);
                          setPestana("pendientes");
                        }}
                        title="Ver detalle de órdenes pendientes"
                        aria-label="Ver Detalle"
                        style={{
                          padding: "6px 10px",
                          borderRadius: "8px",
                          border: "1px solid #D5CFC4",
                          backgroundColor: "#FFFFFF",
                          color: "#221E1B",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Ver Detalle
                      </button>

                      <button
                        type="button"
                        onClick={() => void copiarEstadoWhatsapp(d)}
                        title="Copiar resumen para WhatsApp"
                        aria-label="Copiar Estado"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "6px 10px",
                          borderRadius: "8px",
                          border: "1px solid #C6DEC9",
                          backgroundColor: "#EAF3ED",
                          color: "#1F352C",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {copiadoClave === d.deudorClave ? (
                          <Check size={13} />
                        ) : (
                          <Copy size={13} />
                        )}
                        <span>{copiadoClave === d.deudorClave ? "Copiado" : "Copiar Estado"}</span>
                      </button>

                      <button
                        type="button"
                        disabled={generandoPdf}
                        onClick={() => void handleDescargarInformePdf(d)}
                        title="Descargar informe PDF de valores pendientes de este cliente"
                        aria-label={`Informe PDF ${d.nombre}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "6px 10px",
                          borderRadius: "8px",
                          border: "1px solid #D5CFC4",
                          backgroundColor: "#FFFFFF",
                          color: "#221E1B",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: generandoPdf ? "wait" : "pointer",
                        }}
                      >
                        <FileDown size={13} />
                        <span>PDF</span>
                      </button>

                      {panel.esAdminCxC && (
                        <button
                          type="button"
                          onClick={() => abrirModalCobro(d)}
                          title="Registrar pago o abono (Solo Administrador)"
                          aria-label="Registrar Cobro"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 11px",
                            borderRadius: "8px",
                            border: "none",
                            backgroundColor: "#2F4737",
                            color: "#FFFFFF",
                            fontSize: "0.75rem",
                            fontWeight: 800,
                            cursor: "pointer",
                            marginLeft: "auto",
                          }}
                        >
                          <DollarSign size={13} />
                          <span>Registrar Cobro</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DETALLE DE ÍTEMS PENDIENTES */}
      {pestana === "pendientes" && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <input
              type="text"
              value={busquedaPendiente}
              onChange={(e) => setBusquedaPendiente(e.target.value)}
              placeholder="Buscar por código, cliente, fallecido o quincena..."
              style={{ ...estiloInput, flex: "1 1 240px" }}
            />
            <div style={{ flex: "0 1 250px" }}>
              <SelectConBuscador
                value={filtroDeudorClave}
                onChange={(e) => setFiltroDeudorClave(e.target.value)}
                aria-label="Filtrar por deudor"
                style={estiloInput}
              >
                <option value="TODOS">Todos los clientes / convenios</option>
                {panel.resumenDeudores.map((d) => (
                  <option key={d.deudorClave} value={d.deudorClave}>
                    {d.nombre} ({formatearUsd(d.saldoPendienteTotal)})
                  </option>
                ))}
              </SelectConBuscador>
            </div>
            <div style={{ flex: "0 1 190px" }}>
              <SelectConBuscador
                value={filtroTipoDeudor}
                onChange={(e) => setFiltroTipoDeudor(e.target.value)}
                aria-label="Filtrar por tipo de cartera"
                style={estiloInput}
              >
                <option value="TODOS">Toda la cartera</option>
                <option value="CLIENTE_CREDITO">Clientes VIP / Crédito</option>
                <option value="CONVENIO_EXEQUIALES">Exequiales IESS</option>
              </SelectConBuscador>
            </div>
          </div>

          <DataGrid<ItemPendienteCxC>
            filas={itemsFiltrados}
            columnas={columnasPendientes}
            idFila={(r) => `${r.tipoOrigen}-${r.id}`}
            placeholderBusqueda="Filtrar en la tabla..."
            nombreExportacion={`cxc-pendientes-${negNorm}`}
          />
        </div>
      )}

      {/* TAB 3: CLIENTES CON CRÉDITO */}
      {pestana === "clientes" && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", gap: "8px", flex: "1 1 320px", flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ position: "relative", flex: "1 1 220px", display: "flex", alignItems: "center" }}>
                <input
                  type="text"
                  value={busquedaCliente}
                  onChange={(e) => setBusquedaCliente(e.target.value)}
                  placeholder="Buscar cliente por nombre, teléfono o correo..."
                  style={{ ...estiloInput, paddingRight: buscandoClientes ? "34px" : "11px" }}
                />
                {buscandoClientes && (
                  <Loader2
                    size={15}
                    className="eco-spin"
                    style={{
                      position: "absolute",
                      right: "11px",
                      color: "#57524C",
                      pointerEvents: "none",
                    }}
                  />
                )}
              </div>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "#57524C",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={filtroSoloCredito}
                  onChange={(e) => setFiltroSoloCredito(e.target.checked)}
                />
                <span>Solo con crédito activo</span>
              </label>
            </div>

            {panel.esAdminCxC ? (
              <button
                type="button"
                onClick={() => setModalNuevoCliAbierto(true)}
                title="Crear nuevo cliente con crédito habilitado"
                aria-label="Nuevo Cliente VIP"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 13px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.8rem",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                <Users size={14} />
                <span>Nuevo Cliente VIP</span>
              </button>
            ) : (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "5px 10px",
                  borderRadius: "999px",
                  backgroundColor: "#FAF8F5",
                  border: "1px solid #E6E2DA",
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  color: "#57524C",
                }}
              >
                <ShieldCheck size={14} />
                Solo un Administrador puede habilitar o revocar crédito
              </span>
            )}
          </div>

          {errorBusquedaClientes && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "10px",
                border: "1px solid #FECACA",
                backgroundColor: "#FEF2F2",
                color: "#991B1B",
                fontSize: "0.78rem",
                fontWeight: 600,
              }}
            >
              {errorBusquedaClientes}
            </div>
          )}

          <div style={{ display: "grid", gap: "8px" }}>
            {clientesFiltrados.slice(0, 80).map((cli) => {
              const cargando = procesandoClienteId === cli.id;
              const esSoloDirectorio = Boolean(cli.directorioId) || cli.id.startsWith("dir:");
              return (
                <div
                  key={cli.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                    padding: "10px 12px",
                    borderRadius: "10px",
                    border: cli.tieneCredito ? "1px solid #FDE047" : "1px solid #ECE8E1",
                    backgroundColor: cli.tieneCredito ? "#FEFCE8" : "#FAF8F5",
                  }}
                >
                  <div style={{ display: "grid", gap: "2px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "0.86rem", color: "#221E1B" }}>
                        {cli.nombre}
                      </strong>
                      {cli.tieneCredito && (
                        <span
                          style={{
                            padding: "1px 8px",
                            borderRadius: "999px",
                            backgroundColor: "#FDE047",
                            color: "#713F12",
                            fontSize: "0.68rem",
                            fontWeight: 800,
                          }}
                        >
                          ★ {cli.etiquetaCredito || "VIP"}
                        </span>
                      )}
                      {esSoloDirectorio && !cli.tieneCredito && (
                        <span
                          style={{
                            padding: "1px 8px",
                            borderRadius: "999px",
                            backgroundColor: "#E0F2FE",
                            color: "#0369A1",
                            fontSize: "0.68rem",
                            fontWeight: 700,
                          }}
                        >
                          Directorio
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: "0.74rem", color: "#57524C" }}>
                      {[cli.telefono, cli.correo].filter(Boolean).join(" · ") || "Sin contacto"} ·{" "}
                      {cli.totalCompras} compras ({formatearUsd(cli.montoAcumulado)})
                    </span>
                  </div>

                  {panel.esAdminCxC && (
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      {cli.tieneCredito ? (
                        <button
                          type="button"
                          disabled={cargando}
                          onClick={() => void handleToggleCredito(cli, false)}
                          title="Desactivar crédito para este cliente"
                          aria-label="Revocar Crédito"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 10px",
                            borderRadius: "8px",
                            border: "1px solid #FECACA",
                            backgroundColor: "#FEF2F2",
                            color: "#991B1B",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            cursor: cargando ? "wait" : "pointer",
                          }}
                        >
                          {cargando && <Loader2 size={13} className="eco-spin" />}
                          <span>Revocar Crédito</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={cargando}
                          onClick={() => void handleToggleCredito(cli, true, "VIP")}
                          title="Habilitar crédito VIP para este cliente"
                          aria-label="Habilitar Crédito"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "6px 10px",
                            borderRadius: "8px",
                            border: "none",
                            backgroundColor: "#2F4737",
                            color: "#FFFFFF",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            cursor: cargando ? "wait" : "pointer",
                          }}
                        >
                          {cargando && <Loader2 size={13} className="eco-spin" />}
                          <span>Habilitar VIP</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {!buscandoClientes && clientesFiltrados.length === 0 && (
              <div
                style={{
                  padding: "16px",
                  borderRadius: "10px",
                  border: "1px dashed #D5CFC4",
                  backgroundColor: "#FAF8F5",
                  color: "#57524C",
                  fontSize: "0.8rem",
                  textAlign: "center",
                }}
              >
                No se encontraron clientes que coincidan con la búsqueda. Puedes usar{" "}
                <strong>Nuevo Cliente VIP</strong> para registrarlo directamente.
              </div>
            )}
            {clientesFiltrados.length > 80 && (
              <div style={{ fontSize: "0.75rem", color: "#847D74", textAlign: "center" }}>
                Mostrando los primeros 80 resultados. Usa el buscador para filtrar por nombre o teléfono.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: HISTORIAL DE COBROS */}
      {pestana === "historial" && (
        <div
          style={{
            backgroundColor: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "16px",
            padding: "16px",
          }}
        >
          <DataGrid<AbonoCxCRegistro>
            filas={panel.abonos}
            columnas={columnasHistorial}
            idFila={(r) => r.id}
            placeholderBusqueda="Buscar cobro o banco..."
            nombreExportacion={`cxc-cobros-${negNorm}`}
          />
        </div>
      )}

      {/* MODAL: CARGO RETROACTIVO (OPERADOR / ADMIN) */}
      {modalRetroAbierto && (
        <div
          onClick={() => !guardandoRetro && setModalRetroAbierto(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9990,
            backgroundColor: "rgba(24, 24, 27, 0.52)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleGuardarRetro}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "480px",
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "1rem", color: "#221E1B" }}>
                Registrar Cargo Retroactivo (Crédito)
              </strong>
              <button
                type="button"
                onClick={() => setModalRetroAbierto(false)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: "0.78rem", color: "#57524C" }}>
              Registra entregas pasadas pendientes de cobro sin enviarlas a la cola activa de Taller.
            </p>

            <div>
              <label style={estiloLabel}>Cliente con Crédito *</label>
              <SelectConBuscador
                value={retroClienteId}
                onChange={(e) => setRetroClienteId(e.target.value)}
                style={estiloInput}
              >
                <option value="">-- Seleccionar cliente VIP --</option>
                {panel.clientesCredito.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} ({c.etiquetaCredito || "VIP"})
                  </option>
                ))}
              </SelectConBuscador>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={estiloLabel}>Fecha de Entrega *</label>
                <input
                  type="date"
                  required
                  value={retroFecha}
                  onChange={(e) => setRetroFecha(e.target.value)}
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Valor (USD) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={retroMonto}
                  onChange={(e) => setRetroMonto(e.target.value)}
                  placeholder="0.00"
                  style={estiloInput}
                />
              </div>
            </div>

            <div>
              <label style={estiloLabel}>Tipo de Servicio</label>
              <SelectConBuscador
                value={retroClasif}
                onChange={(e) => setRetroClasif(e.target.value)}
                style={estiloInput}
              >
                <option value="DOMICILIO">Floristería / Domicilio</option>
                <option value="LOCAL">Venta Directa / Local</option>
                <option value="CONDOLENCIAS">Condolencias</option>
                <option value="EVENTOS">Eventos y Decoración</option>
                <option value="MOBILIARIO">Mobiliario / Inmobiliaria</option>
              </SelectConBuscador>
            </div>

            <div>
              <label style={estiloLabel}>Detalle del Arreglo / Servicio *</label>
              <input
                type="text"
                required
                value={retroDetalle}
                onChange={(e) => setRetroDetalle(e.target.value)}
                placeholder="Ej. Arreglo 24 rosas amarillas entregado en oficina"
                style={estiloInput}
              />
            </div>

            <div>
              <label style={estiloLabel}>Observaciones (opcional)</label>
              <input
                type="text"
                value={retroNotas}
                onChange={(e) => setRetroNotas(e.target.value)}
                placeholder="Nota interna de respaldo"
                style={estiloInput}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              <button
                type="button"
                onClick={() => setModalRetroAbierto(false)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "10px",
                  border: "1px solid #D5CFC4",
                  backgroundColor: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoRetro}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 15px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 800,
                  cursor: guardandoRetro ? "wait" : "pointer",
                }}
              >
                {guardandoRetro && <Loader2 size={14} className="eco-spin" />}
                <span>Guardar Cargo</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: NUEVO CLIENTE VIP */}
      {modalNuevoCliAbierto && (
        <div
          onClick={() => !guardandoNuevoCli && setModalNuevoCliAbierto(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9990,
            backgroundColor: "rgba(24, 24, 27, 0.52)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleCrearClienteCredito}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "430px",
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "1rem", color: "#221E1B" }}>
                Nuevo Cliente con Crédito
              </strong>
              <button
                type="button"
                onClick={() => setModalNuevoCliAbierto(false)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <div>
              <label style={estiloLabel}>Nombre o Razón Social *</label>
              <input
                type="text"
                required
                value={nuevoCliNombre}
                onChange={(e) => setNuevoCliNombre(e.target.value)}
                placeholder="Ej. Constructora Andina / Sra. Lucía"
                style={estiloInput}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={estiloLabel}>WhatsApp / Teléfono</label>
                <input
                  type="text"
                  value={nuevoCliTel}
                  onChange={(e) => setNuevoCliTel(e.target.value)}
                  placeholder="+59399..."
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Correo</label>
                <input
                  type="email"
                  value={nuevoCliCorreo}
                  onChange={(e) => setNuevoCliCorreo(e.target.value)}
                  placeholder="opcional@..."
                  style={estiloInput}
                />
              </div>
            </div>

            <div>
              <label style={estiloLabel}>Etiqueta</label>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                {ETIQUETAS_CREDITO_SUGERIDAS.map((et) => (
                  <button
                    key={et}
                    type="button"
                    onClick={() => setNuevoCliEtiqueta(et)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      border: nuevoCliEtiqueta === et ? "1.5px solid #854D0E" : "1px solid #FDE047",
                      backgroundColor: nuevoCliEtiqueta === et ? "#854D0E" : "#FEFCE8",
                      color: nuevoCliEtiqueta === et ? "#FFFFFF" : "#854D0E",
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {et}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              <button
                type="button"
                onClick={() => setModalNuevoCliAbierto(false)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "10px",
                  border: "1px solid #D5CFC4",
                  backgroundColor: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoNuevoCli}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 15px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 800,
                  cursor: guardandoNuevoCli ? "wait" : "pointer",
                }}
              >
                {guardandoNuevoCli && <Loader2 size={14} className="eco-spin" />}
                <span>Crear Cliente</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: REGISTRAR COBRO / ABONO (SOLO ADMIN) */}
      {deudorCobro && (
        <div
          onClick={() => !guardandoCobro && setDeudorCobro(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9992,
            backgroundColor: "rgba(24, 24, 27, 0.56)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleGuardarCobro}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "620px",
              maxHeight: "90vh",
              overflowY: "auto",
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.24)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <strong style={{ fontSize: "1rem", color: "#221E1B" }}>
                  Registrar Cobro · {deudorCobro.nombre}
                </strong>
                <div style={{ fontSize: "0.75rem", color: "#57524C" }}>
                  Saldo pendiente total: {formatearUsd(deudorCobro.saldoPendienteTotal)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeudorCobro(null)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            {quincenasDelDeudor.length > 1 && (
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: "0.73rem", fontWeight: 700, color: "#57524C" }}>
                  Selección rápida:
                </span>
                <button
                  type="button"
                  onClick={() => seleccionarPorQuincena("TODAS")}
                  style={{
                    padding: "3px 9px",
                    borderRadius: "999px",
                    border: "1px solid #D5CFC4",
                    backgroundColor: "#FAF8F5",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Todos ({itemsDelDeudorCobro.length})
                </button>
                {quincenasDelDeudor.map((q) => (
                  <button
                    key={q.clave}
                    type="button"
                    onClick={() => seleccionarPorQuincena(q.clave)}
                    style={{
                      padding: "3px 9px",
                      borderRadius: "999px",
                      border: "1px solid #DDD6FE",
                      backgroundColor: "#F5F3FF",
                      color: "#6D28D9",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {q.etiqueta}
                  </button>
                ))}
              </div>
            )}

            {/* ABONO PARCIAL O TOTAL RÁPIDO */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                flexWrap: "wrap",
                padding: "9px 11px",
                borderRadius: "10px",
                backgroundColor: "#FAF8F5",
                border: "1px solid #E6E2DA",
              }}
            >
              <div style={{ flex: "1 1 170px" }}>
                <label style={{ ...estiloLabel, marginBottom: "3px" }}>
                  Monto a Abonar (USD) — Total o Parcial
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={deudorCobro.saldoPendienteTotal}
                  value={montoAbonarRapido}
                  onChange={(e) => aplicarMontoAbonoRapido(e.target.value)}
                  placeholder="Ej. 50.00"
                  style={{ ...estiloInput, fontWeight: 800, padding: "6px 9px" }}
                />
              </div>
              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() =>
                    aplicarMontoAbonoRapido((deudorCobro.saldoPendienteTotal * 0.5).toFixed(2))
                  }
                  style={{
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid #FDE047",
                    backgroundColor: "#FEFCE8",
                    color: "#854D0E",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Abono 50% ({formatearUsd(deudorCobro.saldoPendienteTotal * 0.5)})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    aplicarMontoAbonoRapido(deudorCobro.saldoPendienteTotal.toFixed(2))
                  }
                  style={{
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid #BBF7D0",
                    backgroundColor: "#DCFCE7",
                    color: "#166534",
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Pago Total ({formatearUsd(deudorCobro.saldoPendienteTotal)})
                </button>
              </div>
            </div>

            {/* LISTA DE ÍTEMS A APLICAR */}
            <div
              style={{
                maxHeight: "230px",
                overflowY: "auto",
                border: "1px solid #E6E2DA",
                borderRadius: "10px",
                padding: "8px",
                display: "grid",
                gap: "6px",
                backgroundColor: "#FAF8F5",
              }}
            >
              {itemsDelDeudorCobro.map((it) => {
                const sel = Boolean(seleccionItemsCobro[it.id]);
                return (
                  <div
                    key={it.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      padding: "6px 8px",
                      borderRadius: "8px",
                      backgroundColor: sel ? "#FFFFFF" : "transparent",
                      border: sel ? "1px solid #C6DEC9" : "1px solid transparent",
                    }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        flex: 1,
                        cursor: "pointer",
                        fontSize: "0.78rem",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={sel}
                        onChange={(e) => {
                          setSeleccionItemsCobro((prev) => ({
                            ...prev,
                            [it.id]: e.target.checked,
                          }));
                        }}
                      />
                      <div>
                        <strong>{it.fechaEntrega}</strong> · {it.codigo}
                        <div style={{ fontSize: "0.72rem", color: "#57524C" }}>
                          {it.descripcion}
                        </div>
                      </div>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={it.saldoPendiente}
                      disabled={!sel}
                      value={montosPorItem[it.id] ?? it.saldoPendiente.toFixed(2)}
                      onChange={(e) =>
                        setMontosPorItem((prev) => ({ ...prev, [it.id]: e.target.value }))
                      }
                      style={{ ...estiloInput, width: "92px", textAlign: "right", padding: "5px 7px" }}
                    />
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                padding: "9px 12px",
                borderRadius: "10px",
                backgroundColor: "#F0FDF4",
                border: "1px solid #BBF7D0",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#166534" }}>
                  Venta a registrar el {cobroFecha}:
                </span>
                <strong style={{ fontSize: "1.1rem", color: "#15803D" }}>
                  {formatearUsd(totalSeleccionadoCobro)}
                </strong>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: "0.74rem",
                  color: "#57524C",
                }}
              >
                <span>Saldo pendiente restante después de este abono:</span>
                <strong style={{ color: "#221E1B" }}>
                  {formatearUsd(Math.max(0, deudorCobro.saldoPendienteTotal - totalSeleccionadoCobro))}
                </strong>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={estiloLabel}>Fecha del Pago *</label>
                <input
                  type="date"
                  required
                  value={cobroFecha}
                  onChange={(e) => setCobroFecha(e.target.value)}
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Método de Pago</label>
                <SelectConBuscador
                  value={cobroMetodo}
                  onChange={(e) => setCobroMetodo(e.target.value)}
                  style={estiloInput}
                >
                  <option value="TRANSFERENCIA">Transferencia</option>
                  <option value="EFECTIVO">Efectivo</option>
                  <option value="DEUNA">Deuna</option>
                  <option value="TARJETA">Tarjeta / Plux</option>
                </SelectConBuscador>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={estiloLabel}>Banco / Entidad</label>
                <input
                  type="text"
                  value={cobroBanco}
                  onChange={(e) => setCobroBanco(e.target.value)}
                  placeholder="Ej. Banco Pichincha, Produbanco"
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Nro. Comprobante / Factura</label>
                <input
                  type="text"
                  value={cobroComprobante}
                  onChange={(e) => setCobroComprobante(e.target.value)}
                  placeholder="Ej. 128573014 / FAC-001"
                  style={estiloInput}
                />
              </div>
            </div>

            <div>
              <label style={estiloLabel}>Foto del Comprobante (opcional)</label>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "7px 12px",
                    borderRadius: "9px",
                    border: "1px solid #D5CFC4",
                    backgroundColor: "#FAF8F5",
                    fontSize: "0.78rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <Upload size={14} />
                  <span>{cobroFoto ? "Cambiar Imagen" : "Subir Comprobante"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const parsed = await leerArchivoComoBase64(f);
                      setCobroFoto(parsed);
                    }}
                  />
                </label>
                {cobroFoto && (
                  <span style={{ fontSize: "0.74rem", color: "#15803D", fontWeight: 700 }}>
                    ✓ Imagen lista para subir
                  </span>
                )}
              </div>
            </div>

            <div>
              <label style={estiloLabel}>Observaciones (opcional)</label>
              <input
                type="text"
                value={cobroNotas}
                onChange={(e) => setCobroNotas(e.target.value)}
                placeholder="Ej. Pago quincenal diciembre completo"
                style={estiloInput}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              <button
                type="button"
                onClick={() => setDeudorCobro(null)}
                style={{
                  padding: "9px 14px",
                  borderRadius: "10px",
                  border: "1px solid #D5CFC4",
                  backgroundColor: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoCobro || totalSeleccionadoCobro <= 0}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "9px 16px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 800,
                  cursor: guardandoCobro ? "wait" : "pointer",
                }}
              >
                {guardandoCobro ? (
                  <Loader2 size={14} className="eco-spin" />
                ) : (
                  <CreditCard size={14} />
                )}
                <span>Confirmar Cobro</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: EDITAR CUENTA POR COBRAR */}
      {itemEditando && (
        <div
          onClick={() => !guardandoEdicion && setItemEditando(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9993,
            backgroundColor: "rgba(24, 24, 27, 0.54)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleGuardarEdicion}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "470px",
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.24)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <strong style={{ fontSize: "1rem", color: "#221E1B" }}>
                  Editar Cuenta por Cobrar · {itemEditando.codigo}
                </strong>
                <div style={{ fontSize: "0.74rem", color: "#57524C" }}>
                  {itemEditando.deudorNombre}
                  {itemEditando.montoPagado > 0.005
                    ? ` · Abonado previo: ${formatearUsd(itemEditando.montoPagado)}`
                    : ""}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setItemEditando(null)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div>
                <label style={estiloLabel}>Fecha de Entrega *</label>
                <input
                  type="date"
                  required
                  value={editFechaEntrega}
                  onChange={(e) => setEditFechaEntrega(e.target.value)}
                  style={estiloInput}
                />
              </div>
              <div>
                <label style={estiloLabel}>Valor Total (USD) *</label>
                <input
                  type="number"
                  step="0.01"
                  min={Math.max(0.01, itemEditando.montoPagado)}
                  required
                  value={editMontoUsd}
                  onChange={(e) => setEditMontoUsd(e.target.value)}
                  style={estiloInput}
                />
              </div>
            </div>

            <div>
              <label style={estiloLabel}>Tipo de Servicio</label>
              <SelectConBuscador
                value={editClasif}
                onChange={(e) => setEditClasif(e.target.value)}
                style={estiloInput}
              >
                <option value="DOMICILIO">Floristería / Domicilio</option>
                <option value="LOCAL">Venta Directa / Local</option>
                <option value="CONDOLENCIAS">Condolencias</option>
                <option value="EVENTOS">Eventos y Decoración</option>
                <option value="MOBILIARIO">Mobiliario / Inmobiliaria</option>
              </SelectConBuscador>
            </div>

            <div>
              <label style={estiloLabel}>Detalle del Arreglo / Servicio *</label>
              <input
                type="text"
                required
                value={editDetalle}
                onChange={(e) => setEditDetalle(e.target.value)}
                style={estiloInput}
              />
            </div>

            <div>
              <label style={estiloLabel}>Observaciones (opcional)</label>
              <input
                type="text"
                value={editNotas}
                onChange={(e) => setEditNotas(e.target.value)}
                placeholder="Nota interna de respaldo"
                style={estiloInput}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
              <button
                type="button"
                onClick={() => setItemEditando(null)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "10px",
                  border: "1px solid #D5CFC4",
                  backgroundColor: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoEdicion}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 15px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 800,
                  cursor: guardandoEdicion ? "wait" : "pointer",
                }}
              >
                {guardandoEdicion && <Loader2 size={14} className="eco-spin" />}
                <span>Guardar Cambios</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: CONFIRMAR ELIMINACIÓN DE CUENTA POR COBRAR */}
      {itemEliminando && (
        <div
          onClick={() => !eliminandoItem && setItemEliminando(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9994,
            backgroundColor: "rgba(24, 24, 27, 0.56)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onSubmit={handleConfirmarEliminacion}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "430px",
              backgroundColor: "#FFFFFF",
              borderRadius: "16px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.24)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "1rem", color: "#991B1B" }}>
                Eliminar Cuenta por Cobrar
              </strong>
              <button
                type="button"
                onClick={() => setItemEliminando(null)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: "0.8rem", color: "#3A3530" }}>
              Vas a eliminar <strong>{itemEliminando.codigo}</strong> de{" "}
              <strong>{itemEliminando.deudorNombre}</strong> por{" "}
              <strong>{formatearUsd(itemEliminando.saldoPendiente)}</strong>.
            </p>

            <div>
              <label style={estiloLabel}>
                Escribe <strong>Eliminar</strong> o <strong>{itemEliminando.codigo}</strong> para confirmar *
              </label>
              <input
                type="text"
                required
                value={textoConfirmacionElim}
                onChange={(e) => setTextoConfirmacionElim(e.target.value)}
                placeholder={`Eliminar o ${itemEliminando.codigo}`}
                style={estiloInput}
              />
            </div>

            <div>
              <label style={estiloLabel}>Motivo (opcional)</label>
              <input
                type="text"
                value={motivoElim}
                onChange={(e) => setMotivoElim(e.target.value)}
                placeholder="Ej. Cargo duplicado o cancelado"
                style={estiloInput}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
              <button
                type="button"
                onClick={() => setItemEliminando(null)}
                style={{
                  padding: "8px 14px",
                  borderRadius: "10px",
                  border: "1px solid #D5CFC4",
                  backgroundColor: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  eliminandoItem ||
                  !validarTextoConfirmacionEliminacion(textoConfirmacionElim, itemEliminando.codigo)
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 15px",
                  borderRadius: "10px",
                  border: "none",
                  backgroundColor: "#B91C1C",
                  color: "#FFFFFF",
                  fontSize: "0.82rem",
                  fontWeight: 800,
                  opacity: validarTextoConfirmacionEliminacion(
                    textoConfirmacionElim,
                    itemEliminando.codigo
                  )
                    ? 1
                    : 0.5,
                  cursor: eliminandoItem ? "wait" : "pointer",
                }}
              >
                {eliminandoItem && <Loader2 size={14} className="eco-spin" />}
                <span>Confirmar Eliminación</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VISOR FOTO COMPROBANTE */}
      {fotoVisorUrl && (
        <div
          onClick={() => setFotoVisorUrl(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9995,
            backgroundColor: "rgba(0,0,0,0.75)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
        >
          <img
            src={fotoVisorUrl}
            alt="Comprobante de cobro"
            style={{ maxWidth: "95%", maxHeight: "90vh", borderRadius: "12px" }}
          />
        </div>
      )}

      <div style={{ display: "none" }}>
        <History size={1} />
      </div>
    </div>
  );
}
