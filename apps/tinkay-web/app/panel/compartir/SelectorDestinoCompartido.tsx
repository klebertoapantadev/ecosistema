"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  ChevronRight,
  ImagePlus,
  Loader2,
  Receipt,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  guardarArchivoCompartidoPwa,
  leerArchivoCompartidoPwa,
  limpiarArchivoCompartidoPwa,
  type MetaArchivoCompartidoPwa,
} from "@eco/comercio";

interface Props {
  puedeGastos: boolean;
  puedeVentas: boolean;
  estadoRecibido: string | null;
}

interface DestinoCompartir {
  clave: "gasto" | "venta";
  titulo: string;
  descripcion: string;
  habilitado: boolean;
  proximamente: boolean;
  rutaDestino: string;
  colorFondo: string;
  colorAcento: string;
  etiquetaEstado: string;
}

function formatearTamanoArchivo(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Pantalla extensible de destino al compartir una foto hacia la PWA de Tinkay
 * desde la cámara o galería del teléfono (Registrar Gasto o Registrar Venta).
 */
export function SelectorDestinoCompartido({
  puedeGastos,
  puedeVentas,
  estadoRecibido,
}: Props) {
  const router = useRouter();
  const inputManualRef = useRef<HTMLInputElement | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [meta, setMeta] = useState<MetaArchivoCompartidoPwa | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [procesandoFotoLocal, setProcesandoFotoLocal] = useState(false);
  const [destinoNavegando, setDestinoNavegando] = useState<"gasto" | "venta" | null>(null);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw-operaciones.js", { scope: "/" }).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const res = await leerArchivoCompartidoPwa();
        if (cancelado) return;
        setArchivo(res.archivo);
        setMeta(res.meta);
      } catch {
        if (!cancelado) {
          setErrorLocal("No se pudo leer la imagen compartida del navegador.");
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    })();

    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    if (!archivo) {
      setPreviewUrl(null);
      return;
    }
    const urlObjeto = URL.createObjectURL(archivo);
    setPreviewUrl(urlObjeto);
    return () => {
      URL.revokeObjectURL(urlObjeto);
    };
  }, [archivo]);

  const destinos: DestinoCompartir[] = [
    {
      clave: "gasto",
      titulo: "Registrar Gasto",
      descripcion: puedeGastos
        ? "Abre Nuevo Gasto con la foto cargada y ARIA lee el comprobante automáticamente."
        : "Tu rol actual no tiene acceso al módulo de Gastos.",
      habilitado: puedeGastos,
      proximamente: false,
      rutaDestino: "/panel/gastos?nuevo=1&compartido=1",
      colorFondo: "#F8ECF0",
      colorAcento: "#8C2D4F",
      etiquetaEstado: puedeGastos ? "Activo · Lectura IA" : "Sin permiso",
    },
    {
      clave: "venta",
      titulo: "Registrar Venta",
      descripcion: puedeVentas
        ? "Abre Nueva Venta con la foto cargada y ARIA lee la transferencia automáticamente."
        : "Tu rol actual no tiene acceso al módulo de Ventas.",
      habilitado: puedeVentas,
      proximamente: false,
      rutaDestino: "/panel/ventas?nuevo=1&compartido=1",
      colorFondo: "#EBF7F0",
      colorAcento: "#1D6F42",
      etiquetaEstado: puedeVentas ? "Activo · Lectura IA" : "Sin permiso",
    },
  ];

  async function manejarSeleccionManual(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErrorLocal(null);
    setProcesando(true);
    setProcesandoFotoLocal(true);
    try {
      const nuevaMeta = await guardarArchivoCompartidoPwa(file);
      setArchivo(file);
      setMeta(nuevaMeta);
    } catch {
      setErrorLocal("No se pudo guardar la foto seleccionada.");
    } finally {
      setProcesando(false);
      setProcesandoFotoLocal(false);
    }
  }

  function manejarElegirDestino(destino: DestinoCompartir) {
    if (!destino.habilitado || destino.proximamente) return;
    if (!archivo) {
      setErrorLocal("Primero selecciona o comparte una foto antes de continuar.");
      return;
    }
    setProcesando(true);
    setDestinoNavegando(destino.clave);
    router.push(destino.rutaDestino);
  }

  async function manejarDescartar() {
    setProcesando(true);
    setDestinoNavegando(null);
    try {
      await limpiarArchivoCompartidoPwa();
    } finally {
      router.push("/panel");
    }
  }

  const textoAdicional = [meta?.titulo, meta?.texto]
    .map((v) => String(v || "").trim())
    .filter(Boolean)
    .join(" · ");

  const avisoPendiente =
    !cargando &&
    !archivo &&
    (estadoRecibido === "sw_pendiente" || estadoRecibido === "error");

  return (
    <div
      style={{
        maxWidth: "620px",
        width: "100%",
        margin: "0 auto",
        padding: "8px 0 32px 0",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        color: "#1F1C19",
      }}
    >
      <div
        style={{
          backgroundColor: "#FFFFFF",
          border: "1px solid #E6DFD5",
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
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "38px",
                height: "38px",
                borderRadius: "10px",
                backgroundColor: "#F8ECF0",
                color: "#8C2D4F",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Camera size={20} />
            </div>
            <div>
              <h1 style={{ fontSize: "1.08rem", fontWeight: 700, margin: 0, color: "#1F1C19" }}>
                Compartido a Tinkay
              </h1>
              <p style={{ fontSize: "0.82rem", color: "#6B6259", margin: "2px 0 0 0" }}>
                Elige a qué módulo enviar esta foto.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={procesando}
            onClick={manejarDescartar}
            title="Descartar archivo compartido"
            aria-label="Descartar archivo compartido"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 12px",
              borderRadius: "10px",
              border: "1px solid #E6DFD5",
              backgroundColor: "#FBF9F6",
              color: "#6B6259",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: procesando ? "not-allowed" : "pointer",
            }}
          >
            {procesando && !destinoNavegando && !procesandoFotoLocal ? (
              <>
                <Loader2 size={15} className="eco-spin" />
                <span>Descartando...</span>
              </>
            ) : (
              <>
                <Trash2 size={15} />
                <span>Descartar</span>
              </>
            )}
          </button>
        </div>

        <input
          ref={inputManualRef}
          type="file"
          accept="image/*"
          onChange={manejarSeleccionManual}
          style={{ display: "none" }}
        />

        {errorLocal && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: "10px",
              backgroundColor: "#FEE2E2",
              border: "1px solid #FCA5A5",
              color: "#991B1B",
              fontSize: "0.83rem",
              fontWeight: 500,
            }}
          >
            {errorLocal}
          </div>
        )}

        {avisoPendiente && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: "10px",
              backgroundColor: "#FEF3C7",
              border: "1px solid #FCD34D",
              color: "#92400E",
              fontSize: "0.83rem",
              lineHeight: 1.45,
            }}
          >
            {estadoRecibido === "sw_pendiente"
              ? "El Service Worker terminó de actualizarse. Selecciona la foto manualmente aquí o vuelve a compartir desde tu galería."
              : "Hubo un problema al recibir la foto compartida. Selecciónala manualmente para continuar."}
          </div>
        )}

        {cargando ? (
          <div
            style={{
              padding: "28px 16px",
              borderRadius: "12px",
              backgroundColor: "#FBF9F6",
              border: "1px dashed #E6DFD5",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "8px",
              textAlign: "center",
              fontSize: "0.86rem",
              color: "#6B6259",
            }}
          >
            <Loader2 size={22} className="eco-spin" color="#8C2D4F" />
            <span>Cargando foto compartida...</span>
          </div>
        ) : archivo && previewUrl ? (
          <div
            style={{
              borderRadius: "12px",
              border: "1px solid #E6DFD5",
              backgroundColor: "#FBF9F6",
              padding: "12px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                borderRadius: "10px",
                overflow: "hidden",
                backgroundColor: "#FFFFFF",
                border: "1px solid #E6DFD5",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Vista previa de imagen compartida"
                style={{
                  maxWidth: "100%",
                  maxHeight: "280px",
                  objectFit: "contain",
                  display: "block",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ minWidth: 0, flex: "1 1 180px" }}>
                <div
                  style={{
                    fontSize: "0.84rem",
                    fontWeight: 600,
                    color: "#1F1C19",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {archivo.name || meta?.nombre || "comprobante.jpg"}
                </div>
                <div style={{ fontSize: "0.76rem", color: "#6B6259", marginTop: "2px" }}>
                  {formatearTamanoArchivo(archivo.size)}
                  {textoAdicional ? ` · ${textoAdicional}` : ""}
                </div>
              </div>

              <button
                type="button"
                disabled={procesando}
                onClick={() => inputManualRef.current?.click()}
                title="Cambiar foto compartida"
                aria-label="Cambiar foto compartida"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "8px 12px",
                  borderRadius: "10px",
                  border: "1px solid #E6DFD5",
                  backgroundColor: "#FFFFFF",
                  color: "#1F1C19",
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: procesando ? "not-allowed" : "pointer",
                }}
              >
                {procesandoFotoLocal ? (
                  <Loader2 size={15} className="eco-spin" />
                ) : (
                  <ImagePlus size={15} />
                )}
                <span>{procesandoFotoLocal ? "Cargando foto..." : "Cambiar Foto"}</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              padding: "24px 16px",
              borderRadius: "12px",
              backgroundColor: "#FBF9F6",
              border: "1px dashed #D6CEC2",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px",
              textAlign: "center",
            }}
          >
            <ImagePlus size={28} color="#8C2D4F" />
            <div style={{ fontSize: "0.88rem", fontWeight: 600, color: "#1F1C19" }}>
              No hay una foto compartida en espera
            </div>
            <p style={{ fontSize: "0.8rem", color: "#6B6259", margin: 0, maxWidth: "360px" }}>
              Comparte una foto desde la cámara o galería eligiendo Tinkay, o selecciona una
              imagen aquí mismo.
            </p>
            <button
              type="button"
              disabled={procesando}
              onClick={() => inputManualRef.current?.click()}
              title="Elegir foto del dispositivo"
              aria-label="Elegir foto del dispositivo"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "#8C2D4F",
                color: "#FFFFFF",
                fontSize: "0.86rem",
                fontWeight: 600,
                cursor: procesando ? "not-allowed" : "pointer",
                marginTop: "4px",
              }}
            >
              {procesandoFotoLocal ? (
                <Loader2 size={16} className="eco-spin" />
              ) : (
                <Camera size={16} />
              )}
              <span>{procesandoFotoLocal ? "Cargando foto..." : "Elegir Foto"}</span>
            </button>
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
        <div
          style={{
            fontSize: "0.78rem",
            fontWeight: 700,
            color: "#6B6259",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
            paddingLeft: "4px",
          }}
        >
          Destino en Tinkay
        </div>

        {destinos.map((destino) => {
          const bloqueado =
            procesando || !destino.habilitado || destino.proximamente || !archivo;
          return (
            <button
              key={destino.clave}
              type="button"
              disabled={bloqueado}
              onClick={() => manejarElegirDestino(destino)}
              title={destino.titulo}
              aria-label={destino.titulo}
              style={{
                width: "100%",
                textAlign: "left",
                padding: "16px",
                borderRadius: "16px",
                border: `1px solid ${
                  destino.habilitado && !destino.proximamente ? "#DFC4CF" : "#E6DFD5"
                }`,
                backgroundColor: destino.proximamente ? "#FBF9F6" : "#FFFFFF",
                opacity: destino.proximamente || !destino.habilitado ? 0.72 : 1,
                display: "flex",
                alignItems: "center",
                gap: "14px",
                cursor: bloqueado ? "not-allowed" : "pointer",
                boxShadow:
                  !bloqueado && archivo
                    ? "0 2px 10px rgba(31, 28, 25, 0.05)"
                    : "none",
              }}
            >
              <div
                style={{
                  width: "46px",
                  height: "46px",
                  borderRadius: "12px",
                  backgroundColor: destino.colorFondo,
                  color: destino.colorAcento,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {destino.clave === "gasto" ? <Receipt size={22} /> : <ShoppingBag size={22} />}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontSize: "0.96rem", fontWeight: 700, color: "#1F1C19" }}>
                    {destino.titulo}
                  </span>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      padding: "2px 8px",
                      borderRadius: "999px",
                      backgroundColor: destino.colorFondo,
                      color: destino.colorAcento,
                    }}
                  >
                    {destino.clave === "gasto" && !destino.proximamente && (
                      <Sparkles size={11} />
                    )}
                    {destino.etiquetaEstado}
                  </span>
                </div>
                <p
                  style={{
                    fontSize: "0.82rem",
                    color: "#6B6259",
                    margin: "4px 0 0 0",
                    lineHeight: 1.4,
                  }}
                >
                  {destino.descripcion}
                </p>
              </div>

              {!destino.proximamente &&
                destino.habilitado &&
                (destinoNavegando === destino.clave ? (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: destino.colorAcento,
                      flexShrink: 0,
                    }}
                  >
                    <Loader2 size={18} className="eco-spin" />
                    <span>Abriendo...</span>
                  </div>
                ) : (
                  <ChevronRight size={20} color="#8C2D4F" style={{ flexShrink: 0 }} />
                ))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
