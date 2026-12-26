"use client";

import { useEffect, useState } from "react";
import {
  marcarCoordinadorExequialesAction,
  obtenerEstadoCoordinadorExequialesAction,
  type EstadoCoordinadorExequialesChat,
} from "../acciones-omnicanal";

/** Estado por chat en memoria (2 min) para no consultarlo en cada cambio de chat. */
const cacheEstadoCoordinador = new Map<string, { en: number; estado: EstadoCoordinadorExequialesChat }>();
const VIGENCIA_CACHE_MS = 2 * 60 * 1000;

function primerNombre(nombre: string): string {
  const p = String(nombre || "").trim().split(/\s+/)[0] || "";
  return /^[A-Za-zÁÉÍÓÚÑáéíóúñ]{2,15}$/.test(p) ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : "";
}

/**
 * Coordinadores de Exequiales (convenio IESS): sus mensajes de WhatsApp crean los pedidos directo a
 * Taller con confirmación automática, y Carolina no les responde. Muestra el aviso en el chat y
 * permite a un administrador marcar o quitar el contacto.
 */
export function TarjetaCoordinadorExequialesChat({
  negocio,
  conversacionId,
  remitenteNombre,
  mostrarOpcionMarcar,
  onNotificar,
}: {
  negocio: string;
  conversacionId: string;
  remitenteNombre: string;
  /** Mostrar «marcar como coordinador» (p. ej. en chats de condolencias o exequiales) */
  mostrarOpcionMarcar: boolean;
  onNotificar?: (mensaje: string) => void;
}) {
  const [estado, setEstado] = useState<EstadoCoordinadorExequialesChat | null>(
    () => cacheEstadoCoordinador.get(conversacionId)?.estado ?? null
  );
  const [formAbierto, setFormAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [saludo, setSaludo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    setFormAbierto(false);
    setError(null);
    const enCache = cacheEstadoCoordinador.get(conversacionId);
    setEstado(enCache?.estado ?? null);
    if (enCache && Date.now() - enCache.en < VIGENCIA_CACHE_MS) return;
    void obtenerEstadoCoordinadorExequialesAction(negocio, conversacionId).then((res) => {
      if (!vigente || !res.ok) return;
      cacheEstadoCoordinador.set(conversacionId, { en: Date.now(), estado: res.estado });
      setEstado(res.estado);
    });
    return () => {
      vigente = false;
    };
  }, [negocio, conversacionId]);

  if (!estado) return null;

  const guardar = async (activo: boolean) => {
    setGuardando(true);
    setError(null);
    const res = await marcarCoordinadorExequialesAction({
      negocio,
      conversacionId,
      activo,
      nombre: activo ? nombre : null,
      saludo: activo ? saludo : null,
    });
    setGuardando(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const nuevo: EstadoCoordinadorExequialesChat = {
      ...estado,
      esCoordinador: res.esCoordinador,
      nombre: activo ? nombre.trim() || null : null,
      saludo: activo ? saludo.trim() || null : null,
    };
    cacheEstadoCoordinador.set(conversacionId, { en: Date.now(), estado: nuevo });
    setEstado(nuevo);
    setFormAbierto(false);
    onNotificar?.(
      activo
        ? estado.esCoordinador
          ? "🕯️ Datos del coordinador de Exequiales actualizados."
          : "🕯️ Contacto marcado como coordinador de Exequiales: sus mensajes crearán los pedidos directo a Taller."
        : "Contacto quitado de coordinadores de Exequiales."
    );
  };

  if (estado.esCoordinador && !formAbierto) {
    return (
      <div
        style={{
          border: "1px solid #C4B5FD",
          background: "#F5F3FF",
          borderRadius: "10px",
          padding: "9px 10px",
          fontSize: "12px",
          color: "#3B0764",
          display: "flex",
          flexDirection: "column",
          gap: "4px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", justifyContent: "space-between" }}>
          <strong style={{ fontSize: "12.5px" }}>
            🕯️ Coordinador de Exequiales{estado.nombre ? ` · ${estado.nombre}` : ""}
          </strong>
          {estado.puedeEditar && (
            <span style={{ display: "inline-flex", gap: "4px" }}>
            <button
              type="button"
              disabled={guardando}
              onClick={() => {
                setNombre(estado.nombre || remitenteNombre.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñÜü\s.'-]/g, "").trim());
                setSaludo(estado.saludo || primerNombre(remitenteNombre));
                setFormAbierto(true);
              }}
              style={{
                border: "1px solid #C4B5FD",
                background: "#FFFFFF",
                color: "#5B21B6",
                borderRadius: "999px",
                padding: "2px 9px",
                fontSize: "11px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Editar
            </button>
            <button
              type="button"
              disabled={guardando}
              onClick={() => {
                if (window.confirm("¿Quitar este contacto de coordinadores de Exequiales? Sus mensajes ya no crearán pedidos.")) {
                  void guardar(false);
                }
              }}
              style={{
                border: "1px solid #C4B5FD",
                background: "#FFFFFF",
                color: "#5B21B6",
                borderRadius: "999px",
                padding: "2px 9px",
                fontSize: "11px",
                fontWeight: 600,
                cursor: guardando ? "wait" : "pointer",
              }}
            >
              Quitar
            </button>
            </span>
          )}
        </div>
        {estado.saludo && (
          <span style={{ lineHeight: 1.35 }}>
            Se le saluda como <strong>«Hola {estado.saludo}»</strong> en la confirmación automática.
          </span>
        )}
        <span style={{ lineHeight: 1.35 }}>
          Sus mensajes crean los pedidos directo a Taller
          {estado.confirmacionAutomatica ? " y reciben una confirmación automática" : ""}. Carolina no le responde.
          Cancelaciones, consultas y facturas quedan como alerta en este chat.
        </span>
        {error && <span style={{ color: "#B91C1C" }}>{error}</span>}
      </div>
    );
  }

  if (!estado.esCoordinador && (!estado.puedeEditar || !estado.esWhatsapp || !mostrarOpcionMarcar)) return null;

  if (!formAbierto && !estado.esCoordinador) {
    return (
      <button
        type="button"
        onClick={() => {
          setNombre(remitenteNombre.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñÜü\s.'-]/g, "").trim());
          setSaludo(primerNombre(remitenteNombre));
          setFormAbierto(true);
        }}
        style={{
          alignSelf: "flex-start",
          border: "1px dashed #C4B5FD",
          background: "transparent",
          color: "#5B21B6",
          borderRadius: "999px",
          padding: "4px 10px",
          fontSize: "11.5px",
          fontWeight: 600,
          cursor: "pointer",
        }}
        title="Sus mensajes crearán los pedidos de Exequiales directo a Taller, con confirmación automática"
      >
        🕯️ Es coordinador de Exequiales (pedidos automáticos)
      </button>
    );
  }

  const estiloInput = {
    border: "1px solid #DDD6FE",
    borderRadius: "8px",
    padding: "5px 8px",
    fontSize: "12px",
    width: "100%",
    boxSizing: "border-box" as const,
  };

  return (
    <div
      style={{
        border: "1px solid #C4B5FD",
        background: "#F5F3FF",
        borderRadius: "10px",
        padding: "9px 10px",
        fontSize: "12px",
        color: "#3B0764",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
      }}
    >
      <strong>🕯️ Coordinador de Exequiales</strong>
      <span style={{ lineHeight: 1.35 }}>
        {estado.esCoordinador
          ? "Cambia cómo se registra y cómo se le saluda en la confirmación automática."
          : "Sus mensajes crearán los pedidos directo a Taller con confirmación automática, y Carolina dejará de responderle."}
      </span>
      <label style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        Quién solicita (en el pedido y el informe IESS)
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} style={estiloInput} placeholder="Ej. Cristian Montaluisa" />
      </label>
      <label style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        Nombre para saludar («Hola Cris, buenas noches.»)
        <input value={saludo} onChange={(e) => setSaludo(e.target.value)} style={estiloInput} placeholder="Ej. Cris" />
      </label>
      {error && <span style={{ color: "#B91C1C" }}>{error}</span>}
      <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
        <button
          type="button"
          onClick={() => setFormAbierto(false)}
          disabled={guardando}
          style={{
            border: "1px solid #DDD6FE",
            background: "#FFFFFF",
            color: "#5B21B6",
            borderRadius: "8px",
            padding: "4px 10px",
            fontSize: "12px",
            cursor: "pointer",
          }}
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => void guardar(true)}
          disabled={guardando}
          style={{
            border: "none",
            background: "#6D28D9",
            color: "#FFFFFF",
            borderRadius: "8px",
            padding: "4px 12px",
            fontSize: "12px",
            fontWeight: 700,
            cursor: guardando ? "wait" : "pointer",
          }}
        >
          {guardando ? "Guardando…" : estado.esCoordinador ? "Guardar" : "Activar"}
        </button>
      </div>
    </div>
  );
}
