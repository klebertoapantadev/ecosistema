"use client";

// Texto bajo el esqueleto de carga del panel: dice qué se está haciendo y, si no hay
// internet, lo advierte y ofrece el modo sin conexión (registrar gastos y ventas).

import React, { useEffect, useState } from "react";

export function AvisoCargaPanel() {
  const [sinInternet, setSinInternet] = useState(false);
  const [tardando, setTardando] = useState(false);

  useEffect(() => {
    setSinInternet(!navigator.onLine);
    const alConectar = () => setSinInternet(false);
    const alDesconectar = () => setSinInternet(true);
    window.addEventListener("online", alConectar);
    window.addEventListener("offline", alDesconectar);
    const temporizador = setTimeout(() => setTardando(true), 6000);
    return () => {
      clearTimeout(temporizador);
      window.removeEventListener("online", alConectar);
      window.removeEventListener("offline", alDesconectar);
    };
  }, []);

  if (sinInternet) {
    return (
      <div
        style={{
          padding: "12px 14px",
          borderRadius: "12px",
          background: "#FFF4E5",
          color: "#5C3A00",
          fontSize: "0.9rem",
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          alignItems: "center",
        }}
      >
        <strong>📴 Sin conexión a internet.</strong>
        <span>Este módulo no puede cargarse ahora.</span>
        <a href="/sin-conexion" style={{ color: "#1B2E22", fontWeight: 800 }}>
          Registrar gasto o venta sin conexión →
        </a>
      </div>
    );
  }

  return (
    <p style={{ margin: 0, color: "#57524C", fontSize: "0.85rem" }}>
      {tardando
        ? "La conexión está lenta, seguimos cargando…"
        : "Cargando módulo…"}
    </p>
  );
}
