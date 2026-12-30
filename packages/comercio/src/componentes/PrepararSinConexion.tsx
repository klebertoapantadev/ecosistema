"use client";

// Va en el panel (con internet): deja lista la pantalla «Sin conexión» en este celular
// (sesión local + página guardada por el service worker) y sube solos los registros que se
// hicieron sin internet. Avisa:
//  - «✅ Listo para usar sin conexión» la primera vez que el celular queda preparado.
//  - Una franja «📴 Sin conexión» si se cae internet con el panel abierto.
//  - «N registros sin subir» mientras haya pendientes.

import React, { useEffect, useState } from "react";
import { sincronizarPendientesSinConexion } from "./PanelSinConexion";
import {
  EVENTO_CAMBIO_SIN_CONEXION,
  guardarSesionSinConexion,
  listarRegistrosSinConexion,
} from "../sin-conexion";

const CLAVE_LISTO = "eco_sin_conexion_listo";

type EstadoSw = { tipo?: string; listo?: boolean; archivos?: number };

function pedirPreparacionAlServiceWorker(): Promise<EstadoSw | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return Promise.resolve(null);
  }
  return navigator.serviceWorker.ready
    .then(
      (reg) =>
        new Promise<EstadoSw | null>((resolver) => {
          const activo = reg.active;
          if (!activo) return resolver(null);
          const canal = new MessageChannel();
          const limite = setTimeout(() => resolver(null), 60000);
          canal.port1.onmessage = (ev) => {
            clearTimeout(limite);
            resolver((ev.data as EstadoSw) || null);
          };
          activo.postMessage({ tipo: "PREPARAR_SIN_CONEXION" }, [canal.port2]);
        })
    )
    .catch(() => null);
}

export function PrepararSinConexion({
  negocio,
  usuarioId,
  nombre,
  puedeGastos,
  puedeVentas,
  puedeEntregas,
}: {
  negocio: string;
  usuarioId: string;
  nombre: string;
  puedeGastos: boolean;
  puedeVentas: boolean;
  puedeEntregas: boolean;
}) {
  const habilitado = puedeGastos || puedeVentas || puedeEntregas;
  const [pendientes, setPendientes] = useState(0);
  const [sinInternet, setSinInternet] = useState(false);
  const [avisoListo, setAvisoListo] = useState(false);

  useEffect(() => {
    if (!habilitado) return;
    guardarSesionSinConexion({ usuarioId, nombre, negocio, puedeGastos, puedeVentas, puedeEntregas });

    let vigente = true;
    setSinInternet(!navigator.onLine);

    // Guardar la pantalla «Sin conexión» y avisar una sola vez cuando quede lista
    void pedirPreparacionAlServiceWorker().then((estado) => {
      if (!vigente || !estado?.listo) return;
      try {
        if (!localStorage.getItem(CLAVE_LISTO)) {
          localStorage.setItem(CLAVE_LISTO, new Date().toISOString());
          setAvisoListo(true);
          setTimeout(() => vigente && setAvisoListo(false), 7000);
        }
      } catch {
        // Sin almacenamiento local: no se muestra el aviso
      }
    });

    const contar = async () => {
      const lista = await listarRegistrosSinConexion(negocio);
      if (vigente) setPendientes(lista.length);
    };
    const subir = async () => {
      if (!navigator.onLine) return;
      const res = await sincronizarPendientesSinConexion(negocio);
      if (vigente) setPendientes(res.pendientes);
    };
    void contar().then(subir);
    const alConectar = () => {
      setSinInternet(false);
      void subir();
    };
    const alDesconectar = () => setSinInternet(true);
    const alCambiar = () => void contar();
    window.addEventListener("online", alConectar);
    window.addEventListener("offline", alDesconectar);
    window.addEventListener(EVENTO_CAMBIO_SIN_CONEXION, alCambiar);
    return () => {
      vigente = false;
      window.removeEventListener("online", alConectar);
      window.removeEventListener("offline", alDesconectar);
      window.removeEventListener(EVENTO_CAMBIO_SIN_CONEXION, alCambiar);
    };
  }, [habilitado, negocio, usuarioId, nombre, puedeGastos, puedeVentas, puedeEntregas]);

  if (!habilitado) return null;

  return (
    <>
      {sinInternet && (
        <div
          role="status"
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            top: 0,
            zIndex: 70,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "10px",
            flexWrap: "wrap",
            padding: "10px 14px",
            background: "#FFF4E5",
            borderBottom: "1px solid #F0D9B5",
            color: "#5C3A00",
            fontSize: "0.88rem",
            fontWeight: 600,
          }}
        >
          <span>📴 Sin conexión a internet.</span>
          {(puedeGastos || puedeVentas) && (
            <a href="/sin-conexion" style={{ color: "#1B2E22", fontWeight: 800 }}>
              Registrar gasto o venta sin conexión →
            </a>
          )}
        </div>
      )}

      {avisoListo && (
        <div
          role="status"
          style={{
            position: "fixed",
            left: "50%",
            transform: "translateX(-50%)",
            bottom: "18px",
            zIndex: 70,
            padding: "10px 16px",
            borderRadius: "999px",
            background: "#1B2E22",
            color: "#FFFFFF",
            fontSize: "0.85rem",
            fontWeight: 600,
            boxShadow: "0 6px 18px rgba(0,0,0,0.18)",
            maxWidth: "92vw",
            textAlign: "center",
          }}
        >
          ✅ Listo para usar sin conexión en este celular
        </div>
      )}

      {pendientes > 0 && (
        <a
          href="/sin-conexion"
          style={{
            position: "fixed",
            right: "14px",
            bottom: avisoListo ? "64px" : "14px",
            zIndex: 60,
            padding: "10px 14px",
            borderRadius: "999px",
            background: "#8A4B00",
            color: "#FFFFFF",
            fontSize: "0.85rem",
            fontWeight: 700,
            textDecoration: "none",
            boxShadow: "0 6px 18px rgba(0,0,0,0.18)",
          }}
        >
          📴 {pendientes} registro{pendientes === 1 ? "" : "s"} sin subir
        </a>
      )}
    </>
  );
}
