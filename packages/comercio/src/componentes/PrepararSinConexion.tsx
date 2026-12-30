"use client";

// Va en el panel (con internet): deja lista la pantalla «Sin conexión» en este celular
// (sesión local + página guardada por el service worker) y sube solos los registros que se
// hicieron sin internet. Si quedan pendientes, muestra un aviso pequeño.

import React, { useEffect, useState } from "react";
import { sincronizarPendientesSinConexion } from "./PanelSinConexion";
import {
  EVENTO_CAMBIO_SIN_CONEXION,
  guardarSesionSinConexion,
  listarRegistrosSinConexion,
} from "../sin-conexion";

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
  const [pendientes, setPendientes] = useState(0);

  useEffect(() => {
    if (!puedeGastos && !puedeVentas && !puedeEntregas) return;
    guardarSesionSinConexion({ usuarioId, nombre, negocio, puedeGastos, puedeVentas, puedeEntregas });

    // Pedir al service worker que guarde la pantalla «Sin conexión» y sus archivos
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then((reg) => reg.active?.postMessage({ tipo: "PREPARAR_SIN_CONEXION" }))
        .catch(() => {});
    }

    let vigente = true;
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
    const alConectar = () => void subir();
    const alCambiar = () => void contar();
    window.addEventListener("online", alConectar);
    window.addEventListener(EVENTO_CAMBIO_SIN_CONEXION, alCambiar);
    return () => {
      vigente = false;
      window.removeEventListener("online", alConectar);
      window.removeEventListener(EVENTO_CAMBIO_SIN_CONEXION, alCambiar);
    };
  }, [negocio, usuarioId, nombre, puedeGastos, puedeVentas, puedeEntregas]);

  if (pendientes === 0) return null;
  return (
    <a
      href="/sin-conexion"
      style={{
        position: "fixed",
        right: "14px",
        bottom: "14px",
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
  );
}
