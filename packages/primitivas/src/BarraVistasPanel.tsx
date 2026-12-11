"use client";

import React, { useCallback, useEffect, useState } from "react";

/**
 * Sincroniza una pestaña o sub-vista individual con el parámetro `?vista=` (u otro)
 * de la URL del navegador sin depender de `useSearchParams()` ni provocar recargas completas.
 */
export function useVistaPanelQuery<T extends string>(
  validas: readonly T[],
  defecto: T,
  vistaInicial?: string,
  paramName: string = "vista"
): [T, (nuevaVista: T) => void] {
  const resolver = useCallback(
    (cruda?: string | null): T => {
      if (!cruda) return defecto;
      const limpia = cruda.trim();
      return (validas as readonly string[]).includes(limpia) ? (limpia as T) : defecto;
    },
    [validas, defecto]
  );

  const [vista, setVista] = useState<T>(() => resolver(vistaInicial));

  useEffect(() => {
    setVista(resolver(vistaInicial));
  }, [vistaInicial, resolver]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sincronizarDesdeUrl = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const paramVal = params.get(paramName);
        if (paramVal) {
          setVista(resolver(paramVal));
        } else if (!vistaInicial) {
          setVista(defecto);
        }
      } catch {
        // Ignorar errores de URL en entornos restringidos
      }
    };
    sincronizarDesdeUrl();
    window.addEventListener("popstate", sincronizarDesdeUrl);
    window.addEventListener("eco:cambiar-vista-panel", sincronizarDesdeUrl);
    return () => {
      window.removeEventListener("popstate", sincronizarDesdeUrl);
      window.removeEventListener("eco:cambiar-vista-panel", sincronizarDesdeUrl);
    };
  }, [paramName, resolver, vistaInicial, defecto]);

  const cambiarVista = useCallback(
    (nuevaVista: T) => {
      setVista(nuevaVista);
      if (typeof window === "undefined") return;
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.get(paramName) !== nuevaVista) {
          url.searchParams.set(paramName, nuevaVista);
          window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
        }
        window.dispatchEvent(new CustomEvent("eco:cambiar-vista-panel"));
      } catch {
        // Ignorar
      }
    },
    [paramName]
  );

  return [vista, cambiarVista];
}

export interface OpcionVistaPanel<T extends string = string> {
  id: T;
  etiqueta: string;
  descripcion?: string;
  badge?: string | number;
  icono?: React.ReactNode;
}

export interface PropsBarraVistasPanel<T extends string = string> {
  opciones: OpcionVistaPanel<T>[];
  activa: T;
  onChange: (vista: T) => void;
  ariaLabel?: string;
}

/**
 * Barra segmentada sobria y editorial para dividir módulos complejos en vistas
 * individuales enfocadas, pensada para operadores y decoradores florales.
 */
export function BarraVistasPanel<T extends string>({
  opciones,
  activa,
  onChange,
  ariaLabel = "Vistas del módulo",
}: PropsBarraVistasPanel<T>) {
  const opcionActiva = opciones.find((o) => o.id === activa);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      <nav
        aria-label={ariaLabel}
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px",
          padding: "5px",
          background: "var(--cf-f8f7f4, #F8F7F4)",
          border: "1px solid var(--cb-e6e2da, #E6E2DA)",
          borderRadius: "12px",
        }}
      >
        {opciones.map((op) => {
          const esActiva = op.id === activa;
          return (
            <button
              key={op.id}
              type="button"
              onClick={() => onChange(op.id)}
              aria-current={esActiva ? "page" : undefined}
              title={op.descripcion || op.etiqueta}
              aria-label={op.etiqueta}
              style={{
                flex: "1 1 auto",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "7px",
                padding: "9px 14px",
                borderRadius: "8px",
                border: esActiva
                  ? "1px solid var(--cb-221e1b, #221E1B)"
                  : "1px solid transparent",
                background: esActiva ? "var(--cf-221e1b, #221E1B)" : "transparent",
                color: esActiva ? "#FAF8F5" : "var(--ct-57524c, #57524C)",
                fontFamily: "inherit",
                fontSize: "0.82rem",
                fontWeight: esActiva ? 600 : 500,
                cursor: "pointer",
                transition: "background 0.15s ease, color 0.15s ease",
              }}
            >
              {op.icono && <span style={{ display: "inline-flex", flexShrink: 0 }}>{op.icono}</span>}
              <span>{op.etiqueta}</span>
              {op.badge !== undefined && op.badge !== null && op.badge !== "" && (
                <span
                  style={{
                    padding: "1px 7px",
                    borderRadius: "999px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    background: esActiva
                      ? "rgba(255, 255, 255, 0.16)"
                      : "var(--cf-ffffff, #FFFFFF)",
                    border: esActiva
                      ? "1px solid rgba(255, 255, 255, 0.2)"
                      : "1px solid var(--cb-ddd8ce, #DDD8CE)",
                    color: esActiva ? "#FAF8F5" : "var(--ct-3a3530, #3A3530)",
                  }}
                >
                  {op.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
      {opcionActiva?.descripcion && (
        <p
          style={{
            margin: 0,
            paddingLeft: "4px",
            fontSize: "0.77rem",
            color: "var(--ct-6e6861, #6E6861)",
            lineHeight: 1.45,
          }}
        >
          {opcionActiva.descripcion}
        </p>
      )}
    </div>
  );
}
