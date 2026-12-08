"use client";

import React, { useState, useEffect } from "react";
import { ModalConfirmarEliminacion } from "@eco/primitivas";
import {
  Users, UserPlus, Search, Building2, User,
  Eye, CheckCircle2,
  RefreshCw, Share2, Pencil, Power, Trash2, AlertCircle, MessageSquare
} from "lucide-react";
import {
  obtenerClientesCRM,
  sincronizarUsuariosAProspectosCRMAction,
  alternarEstadoClienteCRMAction,
  eliminarClienteCRMAction,
} from "../acciones";
import { ModalAltaClienteAsistida } from "./ModalAltaClienteAsistida";
import { FichaClienteDetalleModal } from "./FichaClienteDetalleModal";
import { BandejaProspectosChat } from "./BandejaProspectosChat";

type ClienteCRMFila = Awaited<ReturnType<typeof obtenerClientesCRM>>[number] & {
  clp_telefono?: string | null;
  clp_usuario_id?: string | null;
  clp_direccion?: string | null;
  clp_casillero_electronico?: string | null;
  clp_detalle_cliente?: {
    estado_crm?: string;
    [key: string]: unknown;
  } | null;
};

interface Props {
  negocio?: string;
  tipoPersoneriaPorDefecto?: "todas" | "natural" | "juridica";
}

export function BandejaClientesCRM({ negocio: _negocio = "TRANQ", tipoPersoneriaPorDefecto }: Props) {
  const [pestanaActiva, setPestanaActiva] = useState<"clientes" | "prospectos_chat">("clientes");
  const [clientes, setClientes] = useState<ClienteCRMFila[]>([]);
  const [cargando, setCargando] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [clientePendienteEliminar, setClientePendienteEliminar] = useState<ClienteCRMFila | null>(null);
  const [eliminandoCliente, setEliminandoCliente] = useState(false);

  const resolverTipoInicial = (): "todas" | "natural" | "juridica" => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlTipo = params.get("tipo") as "todas" | "natural" | "juridica" | null;
      if (urlTipo && ["todas", "natural", "juridica"].includes(urlTipo)) {
        return urlTipo;
      }
      const pathname = window.location.pathname.toLowerCase();
      if (pathname.includes("/clientes")) return "natural";
      if (pathname.includes("/empresas")) return "juridica";
    }
    return tipoPersoneriaPorDefecto || "todas";
  };

  const [filtroTipo, setFiltroTipo] = useState<"todas" | "natural" | "juridica">(resolverTipoInicial);
  const [copiadoConsulta, setCopiadoConsulta] = useState(false);

  // Modales
  const [modalAltaAbierto, setModalAltaAbierto] = useState(false);
  const [clienteAEditar, setClienteAEditar] = useState<ClienteCRMFila | null>(null);
  const [clienteSeleccionadoId, setClienteSeleccionadoId] = useState<string | null>(null);

  // Mensaje de éxito o error temporal
  const [toastExito, setToastExito] = useState<string | null>(null);
  const [toastError, setToastError] = useState<string | null>(null);

  // 1. Inicializar parámetros desde URL (Deep Linking & Compartir) o por contexto de navegación
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const urlQ = params.get("q") || params.get("busqueda");
      const urlTipo = params.get("tipo") as "todas" | "natural" | "juridica" | null;

      if (urlQ) {
        setBusqueda(urlQ);
      }
      if (urlTipo && ["todas", "natural", "juridica"].includes(urlTipo)) {
        setFiltroTipo(urlTipo);
      } else if (tipoPersoneriaPorDefecto) {
        setFiltroTipo(tipoPersoneriaPorDefecto);
      } else {
        const pathname = window.location.pathname.toLowerCase();
        if (pathname.includes("/clientes")) {
          setFiltroTipo("natural");
        } else if (pathname.includes("/empresas")) {
          setFiltroTipo("juridica");
        }
      }
    }
  }, [tipoPersoneriaPorDefecto]);

  const cargarClientes = () => {
    setCargando(true);
    obtenerClientesCRM({ busqueda, tipoPersoneria: filtroTipo })
      .then((data) => setClientes(data))
      .catch((err) => console.error("Error al cargar clientes:", err))
      .finally(() => setCargando(false));
  };

  useEffect(() => {
    cargarClientes();
  }, [filtroTipo]);

  // Compartir parámetros de consulta mediante URL
  const handleCompartirConsulta = () => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (busqueda.trim()) {
      url.searchParams.set("q", busqueda.trim());
    } else {
      url.searchParams.delete("q");
      url.searchParams.delete("busqueda");
    }
    if (filtroTipo && filtroTipo !== "todas") {
      url.searchParams.set("tipo", filtroTipo);
    } else {
      url.searchParams.delete("tipo");
    }

    // Actualizar historial del navegador sin recargar
    window.history.replaceState({}, "", url.toString());

    // Copiar al portapapeles
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url.toString()).then(() => {
        setCopiadoConsulta(true);
        setTimeout(() => setCopiadoConsulta(false), 2500);
      }).catch(() => {
        prompt("Copia este enlace para compartir la consulta de clientes:", url.toString());
      });
    } else {
      prompt("Copia este enlace para compartir la consulta de clientes:", url.toString());
    }
  };

  const manejarBusquedaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    cargarClientes();
  };

  const manejarSincronizarLeads = async () => {
    setSincronizando(true);
    try {
      const res = await sincronizarUsuariosAProspectosCRMAction();
      if (res.ok) {
        setToastExito(`Sincronización exitosa: ${res.count} usuario(s) registrados incorporados como prospectos.`);
        setTimeout(() => setToastExito(null), 5000);
        cargarClientes();
      } else {
        setToastError("Error al sincronizar: " + (res.mensaje || "Desconocido"));
        setTimeout(() => setToastError(null), 5000);
      }
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : String(err);
      setToastError("Error al sincronizar: " + mensaje);
      setTimeout(() => setToastError(null), 5000);
    } finally {
      setSincronizando(false);
    }
  };

  const manejarAbrirEditar = (c: ClienteCRMFila) => {
    setClienteAEditar(c);
    setModalAltaAbierto(true);
  };

  const manejarAlternarEstado = async (c: ClienteCRMFila) => {
    const nuevoEstado = !c.clp_activo;
    const accionTexto = nuevoEstado ? "activar" : "inactivar";
    const nombre = c.clp_razon_social || `${c.clp_nombres || ""} ${c.clp_apellidos || ""}`.trim();
    if (!confirm(`¿Estás seguro de que deseas ${accionTexto} al cliente "${nombre}"?`)) {
      return;
    }

    try {
      const res = await alternarEstadoClienteCRMAction(c.clp_id, nuevoEstado);
      if (res.ok) {
        setToastExito(`✅ Cliente ${nombre} ahora está ${nuevoEstado ? "ACTIVO" : "INACTIVO"}.`);
        setTimeout(() => setToastExito(null), 4000);
        cargarClientes();
      } else {
        setToastError(res.error || "No se pudo cambiar el estado del cliente.");
        setTimeout(() => setToastError(null), 6000);
      }
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      setToastError("Error: " + mensaje);
      setTimeout(() => setToastError(null), 6000);
    }
  };

  const manejarEliminar = (c: ClienteCRMFila) => {
    setClientePendienteEliminar(c);
  };

  const ejecutarEliminarCliente = async () => {
    if (!clientePendienteEliminar) return;
    const c = clientePendienteEliminar;
    const nombre = c.clp_razon_social || `${c.clp_nombres || ""} ${c.clp_apellidos || ""}`.trim();
    setEliminandoCliente(true);
    try {
      const res = await eliminarClienteCRMAction(c.clp_id);
      if (res.ok) {
        setToastExito(`✅ Prospecto ${nombre} eliminado.`);
        setTimeout(() => setToastExito(null), 4000);
        setClientePendienteEliminar(null);
        cargarClientes();
      } else {
        setToastError(res.error || "No se pudo eliminar el cliente.");
        setTimeout(() => setToastError(null), 7000);
      }
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      setToastError("Error: " + mensaje);
      setTimeout(() => setToastError(null), 7000);
    } finally {
      setEliminandoCliente(false);
    }
  };

  const manejarAltaExito = (res: {
    clienteId: string;
    nombreCompleto: string;
    identificacion: string;
    accionContinuidad: "solo_guardar" | "radicar_expediente" | "agendar_cita";
  }) => {
    setModalAltaAbierto(false);
    setClienteAEditar(null);
    cargarClientes();

    if (res.accionContinuidad === "solo_guardar") {
      setToastExito(`Cliente ${res.nombreCompleto} guardado exitosamente.`);
      setTimeout(() => setToastExito(null), 4000);
    } else if (res.accionContinuidad === "radicar_expediente") {
      setClienteSeleccionadoId(res.clienteId);
      setToastExito(`Cliente guardado. Abriendo expediente...`);
      setTimeout(() => setToastExito(null), 4000);
    } else if (res.accionContinuidad === "agendar_cita") {
      setClienteSeleccionadoId(res.clienteId);
      setToastExito(`Cliente guardado. Apertura de agenda...`);
      setTimeout(() => setToastExito(null), 4000);
    }
  };

  return (
    <div style={{ width: "100%", maxWidth: "1280px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* Toast Notificación */}
      {toastExito && (
        <div
          style={{
            background: "#0E6648",
            color: "#FFFFFF",
            padding: "12px 20px",
            borderRadius: "10px",
            fontSize: "0.88rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "8px",
            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
          }}
        >
          <CheckCircle2 size={18} />
          {toastExito}
        </div>
      )}

      {toastError && (
        <div
          style={{
            background: "var(--error)",
            color: "#FFFFFF",
            padding: "12px 20px",
            borderRadius: "10px",
            fontSize: "0.88rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "8px",
            boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
          }}
        >
          <AlertCircle size={18} />
          {toastError}
        </div>
      )}

      {/* Cabecera y KPIs Rápidos */}
      <div
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--linea)",
          borderRadius: "16px",
          padding: "20px 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.35rem", fontWeight: 800, color: "var(--texto)", display: "flex", alignItems: "center", gap: "10px" }}>
            <Users size={26} color="var(--acento)" />
            Clientes
          </h1>
          <p style={{ margin: "4px 0 0", fontSize: "0.85rem", color: "var(--texto-suave)" }}>
            Personas y empresas que atiende el despacho.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          {/* Botón Compartir Parámetros de Consulta (URL) */}
          <button
            type="button"
            onClick={handleCompartirConsulta}
            className="btn-responsive-accion"
            style={{
              background: copiadoConsulta ? "var(--exito-diluido)" : "var(--fondo-suave)",
              color: copiadoConsulta ? "var(--exito-texto)" : "var(--texto-2)",
              border: copiadoConsulta ? "1px solid var(--exito)" : "1px solid var(--linea-fuerte)",
              padding: "10px 16px",
              borderRadius: "10px",
              fontSize: "0.85rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              transition: "all 0.15s ease",
            }}
            title="Copiar enlace con los parámetros de búsqueda y filtros actuales"
            aria-label="Compartir parámetros de consulta"
          >
            {copiadoConsulta ? <CheckCircle2 size={16} color="var(--exito)" /> : <Share2 size={16} color="var(--acento)" />}
            <span className="btn-texto-responsive">{copiadoConsulta ? "¡Copiado!" : "Compartir"}</span>
          </button>

          <button
            type="button"
            onClick={manejarSincronizarLeads}
            disabled={sincronizando}
            style={{
              background: "var(--fondo-suave)",
              color: "var(--texto-2)",
              border: "1px solid var(--linea-fuerte)",
              padding: "10px 16px",
              borderRadius: "10px",
              fontSize: "0.85rem",
              fontWeight: 700,
              cursor: sincronizando ? "wait" : "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              transition: "all 0.15s ease",
            }}
            title="Importa todos los usuarios registrados en la web y los incorpora como prospectos en el CRM"
          >
            <RefreshCw size={16} className={sincronizando ? "animate-spin" : ""} />
            {sincronizando ? "Sincronizando..." : "Importar registros de la web"}
          </button>

          <button
            type="button"
            onClick={() => setModalAltaAbierto(true)}
            style={{
              background: "var(--acento)",
              color: "#FFFFFF",
              border: "none",
              padding: "10px 20px",
              borderRadius: "10px",
              fontSize: "0.9rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              boxShadow: "0 4px 6px -1px color-mix(in srgb, var(--acento) 25%, transparent)",
              transition: "all 0.15s ease",
            }}
          >
            <UserPlus size={18} />
            Nuevo cliente
          </button>
        </div>
      </div>

      {/* Selector de Pestañas */}
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid var(--linea)", paddingBottom: "8px" }}>
        <button
          type="button"
          onClick={() => setPestanaActiva("clientes")}
          style={{
            padding: "8px 16px",
            borderRadius: "8px",
            border: "none",
            background: pestanaActiva === "clientes" ? "var(--acento)" : "var(--fondo-hundido)",
            color: pestanaActiva === "clientes" ? "#FFFFFF" : "var(--texto-suave)",
            fontWeight: 700,
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            transition: "all 0.15s ease",
          }}
        >
          <Users size={16} />
          Clientes
        </button>
        <button
          type="button"
          onClick={() => setPestanaActiva("prospectos_chat")}
          style={{
            padding: "8px 16px",
            borderRadius: "8px",
            border: "none",
            background: pestanaActiva === "prospectos_chat" ? "var(--acento)" : "var(--fondo-hundido)",
            color: pestanaActiva === "prospectos_chat" ? "#FFFFFF" : "var(--texto-suave)",
            fontWeight: 700,
            fontSize: "0.88rem",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            transition: "all 0.15s ease",
          }}
        >
          <MessageSquare size={16} />
          Contactos del chat
        </button>
      </div>

      {pestanaActiva === "prospectos_chat" ? (
        <BandejaProspectosChat />
      ) : (
        <>
          {/* Barra de Búsqueda y Filtros */}
          <div
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--linea)",
          borderRadius: "12px",
          padding: "14px 18px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "14px",
        }}
      >
        {/* Filtros por Píldoras */}
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            onClick={() => setFiltroTipo("todas")}
            style={{
              padding: "6px 14px",
              borderRadius: "20px",
              border: filtroTipo === "todas" ? "1px solid var(--acento)" : "1px solid var(--linea)",
              background: filtroTipo === "todas" ? "var(--acento-diluido)" : "var(--cf-ffffff, #FFFFFF)",
              color: filtroTipo === "todas" ? "var(--acento)" : "var(--texto-suave)",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Todos ({clientes.length})
          </button>
          <button
            type="button"
            onClick={() => setFiltroTipo("natural")}
            style={{
              padding: "6px 14px",
              borderRadius: "20px",
              border: filtroTipo === "natural" ? "1px solid var(--acento)" : "1px solid var(--linea)",
              background: filtroTipo === "natural" ? "var(--acento-diluido)" : "var(--cf-ffffff, #FFFFFF)",
              color: filtroTipo === "natural" ? "var(--acento)" : "var(--texto-suave)",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <User size={14} />
            Personas naturales
          </button>
          <button
            type="button"
            onClick={() => setFiltroTipo("juridica")}
            style={{
              padding: "6px 14px",
              borderRadius: "20px",
              border: filtroTipo === "juridica" ? "1px solid var(--acento)" : "1px solid var(--linea)",
              background: filtroTipo === "juridica" ? "var(--acento-diluido)" : "var(--cf-ffffff, #FFFFFF)",
              color: filtroTipo === "juridica" ? "var(--acento)" : "var(--texto-suave)",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <Building2 size={14} />
            Empresas
          </button>
        </div>

        {/* Buscador */}
        <form onSubmit={manejarBusquedaSubmit} style={{ display: "flex", gap: "8px", flex: 1, maxWidth: "380px" }}>
          <div style={{ position: "relative", width: "100%" }}>
            <Search size={16} color="var(--texto-tenue)" style={{ position: "absolute", left: "10px", top: "10px" }} />
            <input
              type="text"
              placeholder="Buscar por cédula, RUC o nombre"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              style={{
                width: "100%",
                padding: "8px 12px 8px 34px",
                borderRadius: "8px",
                border: "1px solid var(--linea-fuerte)",
                fontSize: "0.85rem",
              }}
            />
          </div>
          <button
            type="submit"
            style={{
              background: "var(--fondo-hundido)",
              border: "1px solid var(--linea-fuerte)",
              borderRadius: "8px",
              padding: "0 14px",
              fontSize: "0.82rem",
              fontWeight: 600,
              color: "var(--texto-2)",
              cursor: "pointer",
            }}
          >
            Buscar
          </button>
        </form>
      </div>

      {/* Lista / DataGrid de Clientes */}
      <div
        style={{
          background: "var(--cf-ffffff, #FFFFFF)",
          border: "1px solid var(--linea)",
          borderRadius: "16px",
          overflow: "hidden",
          boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
        }}
      >
        {cargando ? (
          <div style={{ padding: "40px", textAlign: "center", color: "var(--texto-suave)" }}>
            Cargando clientes…
          </div>
        ) : clientes.length === 0 ? (
          <div style={{ padding: "50px 20px", textAlign: "center" }}>
            <Users size={40} color="var(--texto-tenue)" style={{ margin: "0 auto 12px" }} />
            <h3 style={{ margin: "0 0 6px", fontSize: "1rem", color: "var(--texto)" }}>
              No se encontraron clientes registrados
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "0.85rem", color: "var(--texto-suave)" }}>
              Usa «Nuevo cliente» para dar de alta el primero.
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={manejarSincronizarLeads}
                disabled={sincronizando}
                style={{
                  background: "var(--fondo-hundido)",
                  color: "var(--texto-2)",
                  border: "1px solid var(--linea-fuerte)",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: sincronizando ? "not-allowed" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <RefreshCw size={14} className={sincronizando ? "animate-spin" : ""} />
                {sincronizando ? "Sincronizando..." : "Importar registros de la web"}
              </button>
              <button
                type="button"
                onClick={() => setModalAltaAbierto(true)}
                style={{
                  background: "var(--acento)",
                  color: "#FFFFFF",
                  border: "none",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                + Registrar Primer Cliente
              </button>
            </div>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "0.85rem" }}>
              <thead>
                <tr style={{ background: "var(--fondo-suave)", borderBottom: "1px solid var(--linea)", color: "var(--texto-2)" }}>
                  <th style={{ padding: "12px 16px", fontWeight: 700 }}>Identificación</th>
                  <th style={{ padding: "12px 16px", fontWeight: 700 }}>Cliente / Razón Social</th>
                  <th style={{ padding: "12px 16px", fontWeight: 700 }}>Personería</th>
                  <th style={{ padding: "12px 16px", fontWeight: 700 }}>Contacto</th>
                  <th style={{ padding: "12px 16px", fontWeight: 700 }}>Estado CRM</th>
                  <th style={{ padding: "12px 16px", fontWeight: 700 }}>Origen</th>
                  <th style={{ padding: "12px 16px", fontWeight: 700, textAlign: "right" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clientes.map((c) => {
                  const nombre = c.clp_razon_social || `${c.clp_nombres || ""} ${c.clp_apellidos || ""}`.trim();
                  return (
                    <tr
                      key={c.clp_id}
                      style={{ borderBottom: "1px solid var(--fondo-hundido)", transition: "background 0.1s ease" }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--fondo-suave)")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
                    >
                      <td style={{ padding: "14px 16px", fontWeight: 700, color: "var(--texto)" }}>
                        <span style={{ background: "var(--fondo-hundido)", padding: "3px 8px", borderRadius: "6px", fontSize: "0.8rem" }}>
                          {c.clp_identificacion}
                        </span>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <div style={{ fontWeight: 700, color: "var(--texto)" }}>{nombre}</div>
                        {c.clp_casillero_judicial && (
                          <div style={{ fontSize: "0.75rem", color: "var(--texto-suave)" }}>
                            Casillero: {c.clp_casillero_judicial}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <span
                          style={{
                            padding: "3px 10px",
                            borderRadius: "12px",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            background: c.clp_tipo_personeria === "juridica" ? "var(--acento-diluido)" : "var(--acento-diluido)",
                            color: c.clp_tipo_personeria === "juridica" ? "var(--acento)" : "var(--ct-7e22ce, #7E22CE)",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          {c.clp_tipo_personeria === "juridica" ? <Building2 size={12} /> : <User size={12} />}
                          {c.clp_tipo_personeria === "juridica" ? "Jurídica" : "Natural"}
                        </span>
                      </td>
                      <td style={{ padding: "14px 16px", color: "var(--texto-2)" }}>
                        <div>{c.clp_correo || "—"}</div>
                        <div style={{ fontSize: "0.75rem", color: "var(--texto-suave)" }}>{c.clp_celular || c.clp_telefono || "—"}</div>
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        {!c.clp_activo && (c.clp_detalle_cliente?.estado_crm === "PENDIENTE_PAGO" || !c.clp_detalle_cliente?.estado_crm) ? (
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: "12px",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "var(--aviso-diluido)",
                              color: "var(--aviso-texto)",
                              border: "1px solid var(--aviso-linea)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            title="Cliente registrado pendiente de confirmación de pago"
                          >
                            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--aviso)" }} />
                            Inactivo (Pendiente Pago)
                          </span>
                        ) : !c.clp_activo ? (
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: "12px",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "var(--fondo-hundido)",
                              color: "var(--texto-suave)",
                              border: "1px solid var(--linea-fuerte)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--texto-tenue)" }} />
                            Inactivo
                          </span>
                        ) : c.clp_detalle_cliente?.estado_crm === "PROSPECTO" ? (
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: "12px",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "var(--acento-diluido)",
                              color: "var(--acento-hondo)",
                              border: "1px solid var(--acento-linea)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--acento)" }} />
                            Prospecto
                          </span>
                        ) : (
                          <span
                            style={{
                              padding: "3px 10px",
                              borderRadius: "12px",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              background: "var(--exito-diluido)",
                              color: "var(--exito-texto)",
                              border: "1px solid var(--exito-linea)",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                          >
                            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--exito)" }} />
                            Activo
                          </span>
                        )}
                      </td>
                      <td style={{ padding: "14px 16px" }}>
                        <span style={{ fontSize: "0.75rem", color: "var(--texto-suave)", textTransform: "capitalize" }}>
                          {c.clp_origen_registro?.replace("_", " ")}
                        </span>
                      </td>
                      <td style={{ padding: "14px 16px", textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: "6px", alignItems: "center", justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            onClick={() => setClienteSeleccionadoId(c.clp_id)}
                            style={{
                              background: "var(--acento-diluido)",
                              border: "1px solid var(--acento-linea)",
                              color: "var(--acento)",
                              padding: "6px 10px",
                              borderRadius: "8px",
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            title="Ficha con expedientes, billetera y citas"
                          >
                            <Eye size={13} />
                            Ver ficha
                          </button>

                          <button
                            type="button"
                            onClick={() => manejarAbrirEditar(c)}
                            style={{
                              background: "var(--fondo-suave)",
                              border: "1px solid var(--linea-fuerte)",
                              color: "var(--texto-2)",
                              padding: "6px 10px",
                              borderRadius: "8px",
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            title="Editar datos de filiación, contacto, representante legal o casilleros"
                          >
                            <Pencil size={13} />
                            Editar
                          </button>

                          <button
                            type="button"
                            onClick={() => manejarAlternarEstado(c)}
                            style={{
                              background: c.clp_activo ? "var(--error-diluido)" : "var(--exito-diluido)",
                              border: c.clp_activo ? "1px solid var(--error-linea)" : "1px solid var(--exito-linea)",
                              color: c.clp_activo ? "var(--error)" : "var(--exito)",
                              padding: "6px 8px",
                              borderRadius: "8px",
                              fontSize: "0.78rem",
                              fontWeight: 600,
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            title={c.clp_activo ? "Inactivar cliente en el CRM" : "Activar cliente en el CRM"}
                          >
                            <Power size={13} />
                            {c.clp_activo ? "Inactivar" : "Activar"}
                          </button>

                          {!c.clp_activo && (
                            <button
                              type="button"
                              onClick={() => manejarEliminar(c)}
                              style={{
                                background: "var(--cf-ffffff, #FFFFFF)",
                                border: "1px solid var(--error-linea)",
                                color: "var(--error)",
                                padding: "6px 8px",
                                borderRadius: "8px",
                                fontSize: "0.78rem",
                                fontWeight: 600,
                                cursor: "pointer",
                                display: "inline-flex",
                                alignItems: "center",
                              }}
                              title="Remover prospecto (Bloqueado si posee causas judiciales o pagos)"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </>
      )}

      {/* Modales de Alta y Detalle 360 */}
      <ModalAltaClienteAsistida
        abierto={modalAltaAbierto}
        clienteAEditar={clienteAEditar}
        alCerrar={() => {
          setModalAltaAbierto(false);
          setClienteAEditar(null);
        }}
        alGuardarExitoso={manejarAltaExito}
      />

      <FichaClienteDetalleModal
        clienteId={clienteSeleccionadoId}
        alCerrar={() => setClienteSeleccionadoId(null)}
        alEditarCliente={() => {
          const cliente = clientes.find((x) => x.clp_id === clienteSeleccionadoId);
          if (cliente) {
            setClienteSeleccionadoId(null);
            manejarAbrirEditar(cliente);
          }
        }}
      />
      <ModalConfirmarEliminacion
        abierto={Boolean(clientePendienteEliminar)}
        titulo="Eliminar prospecto / cliente"
        descripcion="Nota: Si posee causas o pagos registrados, el sistema solo permitirá inactivarlo."
        codigoRegistro={clientePendienteEliminar?.clp_id}
        etiquetaRegistro={
          clientePendienteEliminar
            ? (clientePendienteEliminar.clp_razon_social ||
              `${clientePendienteEliminar.clp_nombres || ""} ${clientePendienteEliminar.clp_apellidos || ""}`.trim() ||
              clientePendienteEliminar.clp_id)
            : undefined
        }
        ejecutando={eliminandoCliente}
        onCancelar={() => setClientePendienteEliminar(null)}
        onConfirmar={() => void ejecutarEliminarCliente()}
      />
    </div>
  );
}
