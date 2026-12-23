"use client";

import React, { useTransition } from "react";
import { usePathname } from "next/navigation";
import { Eye, Loader2, RotateCcw } from "lucide-react";
import { cambiarRolVistaPreviaTinkayAction } from "./acciones-vista-rol";
import type { OpcionRolVistaPreviaTinkay, RolTinkayPortal } from "./acceso-tinkay";

export interface PropsSelectorVistaRolAdmin {
  rolReal: RolTinkayPortal;
  etiquetaRolReal: string;
  rolSimulado: RolTinkayPortal | null;
  etiquetaRolActivo: string;
  opcionesRoles: readonly OpcionRolVistaPreviaTinkay[];
}

/**
 * Selector compacto dentro de la tarjeta del usuario en el menú lateral
 * (solo visible para Administradores / SuperAdmins reales).
 */
export function SelectorVistaRolSidebar({
  rolReal,
  etiquetaRolReal,
  rolSimulado,
  opcionesRoles,
}: PropsSelectorVistaRolAdmin) {
  const [cambiando, startTransition] = useTransition();

  const valorActual = rolSimulado ?? "REAL";
  const opcionesFiltradas = opcionesRoles.filter((op) => op.rol !== rolReal);

  const handleCambiar = (nuevo: string) => {
    startTransition(async () => {
      const res = await cambiarRolVistaPreviaTinkayAction(nuevo as RolTinkayPortal | "REAL");
      if (res.ok) {
        window.location.assign(res.rutaDestino);
      }
    });
  };

  return (
    <div
      className="panel-usuario-acciones"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "4px",
        marginTop: "6px",
        paddingTop: "7px",
        borderTop: "1px dashed #E2DDD3",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "6px",
        }}
      >
        <label
          htmlFor="selector-vista-rol-admin"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            fontSize: "0.68rem",
            fontWeight: 700,
            color: rolSimulado ? "#92400E" : "#6E675F",
          }}
        >
          {cambiando ? (
            <Loader2 size={11} style={{ animation: "spin 1s linear infinite" }} />
          ) : (
            <Eye size={11} />
          )}
          <span>Ver menú como</span>
        </label>
        {rolSimulado && (
          <button
            type="button"
            disabled={cambiando}
            onClick={() => handleCambiar("REAL")}
            title="Volver a mi rol de Administrador"
            aria-label="Volver a mi rol"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "3px",
              padding: "1px 6px",
              borderRadius: "999px",
              border: "1px solid #F59E0B",
              background: "#FFFBEB",
              color: "#92400E",
              fontSize: "0.64rem",
              fontWeight: 700,
              cursor: cambiando ? "wait" : "pointer",
            }}
          >
            <RotateCcw size={10} />
            <span>Mi rol</span>
          </button>
        )}
      </div>

      <select
        id="selector-vista-rol-admin"
        value={valorActual}
        disabled={cambiando}
        onChange={(e) => handleCambiar(e.target.value)}
        aria-label="Cambiar vista de menú por rol"
        style={{
          width: "100%",
          padding: "5px 7px",
          borderRadius: "7px",
          border: rolSimulado ? "1px solid #F59E0B" : "1px solid #D5CFC4",
          background: rolSimulado ? "#FFFBEB" : "#FFFFFF",
          color: rolSimulado ? "#78350F" : "#1F1C19",
          fontSize: "0.73rem",
          fontWeight: 600,
          fontFamily: "inherit",
          cursor: cambiando ? "wait" : "pointer",
        }}
      >
        <option value="REAL">Mi rol ({etiquetaRolReal})</option>
        {opcionesFiltradas.map((op) => (
          <option key={op.rol} value={op.rol}>
            {op.etiqueta} ({op.cantidadModulos})
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Barra superior compacta que aparece cuando un Admin está viendo el panel con otro rol.
 * Permite cambiar rápidamente entre roles o volver al rol real incluso en la vista Cliente
 * (donde no existe menú lateral).
 */
export function BannerVistaRolActiva({
  rolReal,
  etiquetaRolReal,
  rolSimulado,
  etiquetaRolActivo,
  opcionesRoles,
}: PropsSelectorVistaRolAdmin) {
  const pathname = usePathname();
  const [cambiando, startTransition] = useTransition();

  // Solo visible en el menú Inicio (/panel); en el resto de pantallas se oculta para no restar espacio.
  if (!rolSimulado || pathname !== "/panel") return null;

  const opcionesFiltradas = opcionesRoles.filter((op) => op.rol !== rolReal);

  const handleCambiar = (nuevo: string) => {
    startTransition(async () => {
      const res = await cambiarRolVistaPreviaTinkayAction(nuevo as RolTinkayPortal | "REAL");
      if (res.ok) {
        window.location.assign(res.rutaDestino);
      }
    });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        background: "#FFFBEB",
        border: "1px solid #FCD34D",
        borderRadius: "10px",
        color: "#78350F",
        padding: "8px 14px",
        marginBottom: "12px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "10px",
        flexWrap: "wrap",
        fontSize: "0.78rem",
      }}
    >
      <div style={{ display: "inline-flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
        <Eye size={15} color="#B45309" />
        <span>
          Vista previa de rol: <strong>{etiquetaRolActivo}</strong>
        </span>
      </div>

      <div style={{ display: "inline-flex", alignItems: "center", gap: "7px", flexWrap: "wrap" }}>
        <select
          value={rolSimulado}
          disabled={cambiando}
          onChange={(e) => handleCambiar(e.target.value)}
          aria-label="Cambiar rol de vista previa"
          style={{
            padding: "4px 8px",
            borderRadius: "7px",
            border: "1px solid #F59E0B",
            background: "#FFFFFF",
            color: "#78350F",
            fontSize: "0.75rem",
            fontWeight: 700,
            fontFamily: "inherit",
            cursor: cambiando ? "wait" : "pointer",
          }}
        >
          {opcionesFiltradas.map((op) => (
            <option key={op.rol} value={op.rol}>
              {op.etiqueta} ({op.cantidadModulos})
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={cambiando}
          onClick={() => handleCambiar("REAL")}
          title={`Volver a ${etiquetaRolReal}`}
          aria-label="Volver a mi rol"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "5px 10px",
            borderRadius: "7px",
            border: "none",
            background: "#92400E",
            color: "#FFFFFF",
            fontSize: "0.75rem",
            fontWeight: 700,
            cursor: cambiando ? "wait" : "pointer",
          }}
        >
          {cambiando ? (
            <Loader2 size={13} style={{ animation: "spin 1s linear infinite" }} />
          ) : (
            <RotateCcw size={13} />
          )}
          <span>Volver a Admin</span>
        </button>
      </div>
    </div>
  );
}
