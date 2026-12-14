"use client";

import React, { useEffect, useState } from "react";
import { validarTextoConfirmacionEliminacion } from "@eco/primitivas";
import {
  X,
  Plus,
  Trash2,
  Pencil,
  Check,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Bookmark,
} from "lucide-react";
import {
  guardarCatalogoMensajesCintaAction,
  obtenerCatalogoMensajesCintaAction,
} from "../acciones-mensajes-cinta";
import {
  MAX_PALABRAS_CINTA_PERSONALIZADA,
  MENSAJES_CINTA_CONDOLENCIAS_DEFECTO,
  MENSAJES_CINTA_DEDICATORIA_DEFECTO,
  crearCatalogoMensajesCintaPorDefecto,
  normalizarListaMensajesCinta,
  type CatalogoMensajesCinta,
  type TipoCatalogoCinta,
} from "../utils/mensajesCinta";

interface ModalGestionMensajesCintaProps {
  abierto: boolean;
  onCerrar: () => void;
  negocio?: string;
  tabInicial?: TipoCatalogoCinta;
  onGuardado?: (catalogo: CatalogoMensajesCinta) => void;
}

export function ModalGestionMensajesCinta({
  abierto,
  onCerrar,
  negocio = "tinkay",
  tabInicial = "dedicatoria",
  onGuardado,
}: ModalGestionMensajesCintaProps) {
  const [tabActiva, setTabActiva] = useState<TipoCatalogoCinta>(tabInicial);
  const [catalogo, setCatalogo] = useState<CatalogoMensajesCinta>(() =>
    crearCatalogoMensajesCintaPorDefecto()
  );
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const [nuevaFrase, setNuevaFrase] = useState("");
  const [editandoIdx, setEditandoIdx] = useState<number | null>(null);
  const [editandoTexto, setEditandoTexto] = useState("");

  const [idxPendienteEliminar, setIdxPendienteEliminar] = useState<number | null>(null);
  const [textoConfirmarEliminar, setTextoConfirmarEliminar] = useState("");

  const [feedback, setFeedback] = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(null);

  useEffect(() => {
    setTextoConfirmarEliminar("");
  }, [idxPendienteEliminar]);

  useEffect(() => {
    if (!abierto) return;
    setTabActiva(tabInicial);
    setNuevaFrase("");
    setEditandoIdx(null);
    setEditandoTexto("");
    setIdxPendienteEliminar(null);
    setFeedback(null);

    let activo = true;
    setCargando(true);
    obtenerCatalogoMensajesCintaAction(negocio)
      .then((res) => {
        if (activo && res) {
          setCatalogo(res);
        }
      })
      .catch(() => {
        // Mantener catálogo por defecto
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [abierto, negocio, tabInicial]);

  if (!abierto) return null;

  const listaActiva =
    tabActiva === "condolencias" ? catalogo.condolencias : catalogo.dedicatoria;
  const listaDefectoTab =
    tabActiva === "condolencias"
      ? MENSAJES_CINTA_CONDOLENCIAS_DEFECTO
      : MENSAJES_CINTA_DEDICATORIA_DEFECTO;

  const persistirCatalogo = async (
    nuevoCat: CatalogoMensajesCinta,
    mensajeOk: string
  ) => {
    setGuardando(true);
    setFeedback(null);
    try {
      const res = await guardarCatalogoMensajesCintaAction(negocio, nuevoCat);
      if (!res.ok) {
        setFeedback({ tipo: "error", texto: res.error });
        return false;
      }
      setCatalogo(res.data);
      onGuardado?.(res.data);
      setFeedback({ tipo: "ok", texto: mensajeOk });
      return true;
    } catch (err: any) {
      setFeedback({
        tipo: "error",
        texto: err?.message || "No se pudo guardar el catálogo.",
      });
      return false;
    } finally {
      setGuardando(false);
    }
  };

  const reemplazarListaTab = async (nuevaLista: string[], mensajeOk: string) => {
    const listaLimpia = normalizarListaMensajesCinta(nuevaLista, listaDefectoTab);
    const actualizado: CatalogoMensajesCinta = {
      ...catalogo,
      ...(tabActiva === "condolencias"
        ? { condolencias: listaLimpia }
        : { dedicatoria: listaLimpia }),
    };
    return persistirCatalogo(actualizado, mensajeOk);
  };

  const handleAgregar = async (e: React.FormEvent) => {
    e.preventDefault();
    const limpia = nuevaFrase.trim().replace(/\s+/g, " ");
    if (!limpia) {
      setFeedback({ tipo: "error", texto: "Escribe la frase que deseas agregar." });
      return;
    }
    const normNuevo = limpia
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    const yaExiste = listaActiva.some(
      (f) =>
        f
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase() === normNuevo
    );
    if (yaExiste) {
      setFeedback({ tipo: "error", texto: "Esa frase ya existe en esta lista." });
      return;
    }
    const ok = await reemplazarListaTab(
      [...listaActiva, limpia.slice(0, 80)],
      `Frase "${limpia}" agregada.`
    );
    if (ok) {
      setNuevaFrase("");
    }
  };

  const handleGuardarEdicion = async (idx: number) => {
    const limpia = editandoTexto.trim().replace(/\s+/g, " ");
    if (!limpia) {
      setFeedback({ tipo: "error", texto: "La frase no puede quedar vacía." });
      return;
    }
    const copia = [...listaActiva];
    copia[idx] = limpia.slice(0, 80);
    const ok = await reemplazarListaTab(copia, `Frase actualizada.`);
    if (ok) {
      setEditandoIdx(null);
      setEditandoTexto("");
    }
  };

  const handleMover = async (idx: number, delta: -1 | 1) => {
    const destino = idx + delta;
    if (destino < 0 || destino >= listaActiva.length) return;
    const copia = [...listaActiva];
    const tmp = copia[idx]!;
    copia[idx] = copia[destino]!;
    copia[destino] = tmp;
    await reemplazarListaTab(copia, "Orden actualizado.");
  };

  const handleConfirmarEliminar = async () => {
    if (idxPendienteEliminar === null) return;
    if (listaActiva.length <= 1) {
      setFeedback({
        tipo: "error",
        texto: "Debe existir al menos 1 frase predeterminada en la categoría.",
      });
      setIdxPendienteEliminar(null);
      return;
    }
    const eliminada = listaActiva[idxPendienteEliminar] || "";
    const copia = listaActiva.filter((_, i) => i !== idxPendienteEliminar);
    const ok = await reemplazarListaTab(copia, `Frase "${eliminada}" eliminada.`);
    if (ok) {
      setIdxPendienteEliminar(null);
    }
  };

  const handleRestaurarDefecto = async () => {
    await reemplazarListaTab(
      [...listaDefectoTab],
      "Frases predeterminadas restauradas."
    );
  };

  return (
    <div
      onClick={onCerrar}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15, 23, 42, 0.58)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        zIndex: 1050,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Catálogo de mensajes para la cinta"
        style={{
          width: "min(620px, 100%)",
          maxHeight: "90vh",
          overflowY: "auto",
          background: "var(--cf-ffffff, #FFFFFF)",
          borderRadius: "16px",
          border: "1px solid var(--cb-e5e0d8, #E5E0D8)",
          boxShadow: "0 24px 64px rgba(0, 0, 0, 0.24)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {/* Cabecera */}
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--cb-ece7df, #ECE7DF)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            background: "var(--cf-faf8f5, #FAF8F5)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                background: "#221E1B",
                color: "#FFFFFF",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Bookmark size={17} />
            </span>
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: "0.98rem",
                  fontWeight: 800,
                  color: "var(--ct-1f1c19, #1F1C19)",
                }}
              >
                Catálogo de Mensajes para Cinta
              </h3>
              <p
                style={{
                  margin: "2px 0 0",
                  fontSize: "0.73rem",
                  color: "var(--ct-6e675f, #6E675F)",
                }}
              >
                Configura las frases rápidas visibles en la tienda floral
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCerrar}
            title="Cerrar ventana"
            aria-label="Cerrar"
            style={{
              width: "30px",
              height: "30px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-221e1b, #221E1B)",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Pestañas */}
        <div
          style={{
            display: "flex",
            gap: "8px",
            padding: "12px 20px 0",
            borderBottom: "1px solid var(--cb-ece7df, #ECE7DF)",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setTabActiva("dedicatoria");
              setEditandoIdx(null);
              setIdxPendienteEliminar(null);
              setFeedback(null);
            }}
            style={{
              padding: "8px 14px",
              borderRadius: "10px 10px 0 0",
              border:
                tabActiva === "dedicatoria"
                  ? "1px solid var(--cb-e5e0d8, #E5E0D8)"
                  : "1px solid transparent",
              borderBottom:
                tabActiva === "dedicatoria"
                  ? "2px solid #9D174D"
                  : "2px solid transparent",
              background:
                tabActiva === "dedicatoria"
                  ? "var(--cf-ffffff, #FFFFFF)"
                  : "transparent",
              color:
                tabActiva === "dedicatoria"
                  ? "#9D174D"
                  : "var(--ct-57524c, #57524C)",
              fontSize: "0.8rem",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            🎀 Cinta Dedicatoria ({catalogo.dedicatoria.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setTabActiva("condolencias");
              setEditandoIdx(null);
              setIdxPendienteEliminar(null);
              setFeedback(null);
            }}
            style={{
              padding: "8px 14px",
              borderRadius: "10px 10px 0 0",
              border:
                tabActiva === "condolencias"
                  ? "1px solid var(--cb-e5e0d8, #E5E0D8)"
                  : "1px solid transparent",
              borderBottom:
                tabActiva === "condolencias"
                  ? "2px solid #2F4737"
                  : "2px solid transparent",
              background:
                tabActiva === "condolencias"
                  ? "var(--cf-ffffff, #FFFFFF)"
                  : "transparent",
              color:
                tabActiva === "condolencias"
                  ? "#2F4737"
                  : "var(--ct-57524c, #57524C)",
              fontSize: "0.8rem",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            🕊️ Cinta Condolencias ({catalogo.condolencias.length})
          </button>
        </div>

        {/* Contenido */}
        <div
          style={{
            padding: "16px 20px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          {/* Regla de opción personalizada */}
          <div
            style={{
              padding: "9px 12px",
              borderRadius: "10px",
              background: "var(--cf-faf8f5, #FAF8F5)",
              border: "1px solid var(--cb-e5e0d8, #E5E0D8)",
              fontSize: "0.75rem",
              color: "var(--ct-57524c, #57524C)",
              lineHeight: 1.45,
            }}
          >
            Además de estas frases rápidas, el cliente siempre contará con la opción{" "}
            <strong>Personalizada (máximo {MAX_PALABRAS_CINTA_PERSONALIZADA} palabras)</strong>.
          </div>

          {feedback && (
            <div
              role={feedback.tipo === "error" ? "alert" : "status"}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "9px 12px",
                borderRadius: "9px",
                background: feedback.tipo === "ok" ? "#ECFDF5" : "#FEF2F2",
                border:
                  feedback.tipo === "ok"
                    ? "1px solid #A7F3D0"
                    : "1px solid #FECACA",
                color: feedback.tipo === "ok" ? "#065F46" : "#B91C1C",
                fontSize: "0.77rem",
                fontWeight: 700,
              }}
            >
              {feedback.tipo === "ok" ? (
                <CheckCircle2 size={15} />
              ) : (
                <AlertCircle size={15} />
              )}
              <span>{feedback.texto}</span>
            </div>
          )}

          {/* Formulario agregar frase */}
          <form
            onSubmit={handleAgregar}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <input
              type="text"
              value={nuevaFrase}
              maxLength={80}
              onChange={(e) => setNuevaFrase(e.target.value)}
              placeholder={
                tabActiva === "condolencias"
                  ? "Nueva frase (ej. SIEMPRE EN NUESTROS CORAZONES)"
                  : "Nueva frase (ej. Feliz Día Mamá)"
              }
              style={{
                flex: "1 1 240px",
                padding: "8px 11px",
                borderRadius: "9px",
                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                fontSize: "0.82rem",
                background: "var(--cf-ffffff, #FFFFFF)",
                color: "var(--ct-1f1c19, #1F1C19)",
              }}
            />
            <button
              type="submit"
              disabled={guardando || cargando}
              title="Agregar nueva frase al catálogo"
              aria-label="Agregar frase"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "8px 14px",
                borderRadius: "9px",
                border: "none",
                background: "#221E1B",
                color: "#FFFFFF",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: guardando ? "wait" : "pointer",
              }}
            >
              {guardando ? (
                <RefreshCw size={14} className="eco-icono-girando" />
              ) : (
                <Plus size={14} />
              )}
              <span>Agregar</span>
            </button>
          </form>

          {/* Lista de frases */}
          {cargando ? (
            <div
              style={{
                padding: "20px",
                textAlign: "center",
                fontSize: "0.8rem",
                color: "var(--ct-6e675f, #6E675F)",
              }}
            >
              Cargando catálogo de mensajes...
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
              {listaActiva.map((frase, idx) => {
                const enEdicion = editandoIdx === idx;
                const enConfirmarEliminar = idxPendienteEliminar === idx;
                return (
                  <div
                    key={`${tabActiva}-${idx}-${frase}`}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      padding: "9px 11px",
                      borderRadius: "10px",
                      border: enConfirmarEliminar
                        ? "1.5px solid #DC2626"
                        : "1px solid var(--cb-e5e0d8, #E5E0D8)",
                      background: enConfirmarEliminar
                        ? "#FEF2F2"
                        : "var(--cf-ffffff, #FFFFFF)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      {enEdicion ? (
                        <input
                          type="text"
                          value={editandoTexto}
                          maxLength={80}
                          onChange={(e) => setEditandoTexto(e.target.value)}
                          autoFocus
                          style={{
                            flex: 1,
                            padding: "5px 9px",
                            borderRadius: "7px",
                            border: "1.5px solid #2F4737",
                            fontSize: "0.82rem",
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: "0.84rem",
                            fontWeight: 700,
                            color: "var(--ct-1f1c19, #1F1C19)",
                            flex: 1,
                            wordBreak: "break-word",
                          }}
                        >
                          {idx + 1}. {frase}
                        </span>
                      )}

                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          flexShrink: 0,
                        }}
                      >
                        {enEdicion ? (
                          <>
                            <button
                              type="button"
                              disabled={guardando}
                              onClick={() => handleGuardarEdicion(idx)}
                              title="Guardar cambios en la frase"
                              aria-label="Guardar frase"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "5px 9px",
                                borderRadius: "7px",
                                border: "none",
                                background: "#2F4737",
                                color: "#FFFFFF",
                                fontSize: "0.74rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              <Check size={13} />
                              <span>Guardar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditandoIdx(null);
                                setEditandoTexto("");
                              }}
                              title="Cancelar edición"
                              aria-label="Cancelar"
                              style={{
                                padding: "5px 9px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "var(--ct-57524c, #57524C)",
                                fontSize: "0.74rem",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={guardando || idx === 0}
                              onClick={() => handleMover(idx, -1)}
                              title="Subir frase"
                              aria-label="Subir"
                              style={{
                                width: "26px",
                                height: "26px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-e5e0d8, #E5E0D8)",
                                background: "var(--cf-faf8f5, #FAF8F5)",
                                color: "var(--ct-57524c, #57524C)",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: idx === 0 ? "not-allowed" : "pointer",
                                opacity: idx === 0 ? 0.4 : 1,
                              }}
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={guardando || idx === listaActiva.length - 1}
                              onClick={() => handleMover(idx, 1)}
                              title="Bajar frase"
                              aria-label="Bajar"
                              style={{
                                width: "26px",
                                height: "26px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-e5e0d8, #E5E0D8)",
                                background: "var(--cf-faf8f5, #FAF8F5)",
                                color: "var(--ct-57524c, #57524C)",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor:
                                  idx === listaActiva.length - 1
                                    ? "not-allowed"
                                    : "pointer",
                                opacity: idx === listaActiva.length - 1 ? 0.4 : 1,
                              }}
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={guardando}
                              onClick={() => {
                                setIdxPendienteEliminar(null);
                                setEditandoIdx(idx);
                                setEditandoTexto(frase);
                              }}
                              title="Editar frase"
                              aria-label={`Editar ${frase}`}
                              style={{
                                width: "26px",
                                height: "26px",
                                borderRadius: "7px",
                                border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                                background: "var(--cf-ffffff, #FFFFFF)",
                                color: "#8F6A2E",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                              }}
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={guardando || listaActiva.length <= 1}
                              onClick={() => {
                                setEditandoIdx(null);
                                setIdxPendienteEliminar(
                                  enConfirmarEliminar ? null : idx
                                );
                              }}
                              title={
                                listaActiva.length <= 1
                                  ? "Debe quedar al menos 1 frase"
                                  : "Eliminar frase"
                              }
                              aria-label={`Eliminar ${frase}`}
                              style={{
                                width: "26px",
                                height: "26px",
                                borderRadius: "7px",
                                border: "1px solid #FECACA",
                                background: "#FEF2F2",
                                color: "#B91C1C",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor:
                                  listaActiva.length <= 1
                                    ? "not-allowed"
                                    : "pointer",
                                opacity: listaActiva.length <= 1 ? 0.4 : 1,
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {enConfirmarEliminar && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "7px",
                          paddingTop: "7px",
                          borderTop: "1px solid #FECACA",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            color: "#991B1B",
                          }}
                        >
                          <AlertTriangle size={14} />
                          <span>
                            Para eliminar &quot;{frase}&quot;, escribe <strong>Eliminar</strong>:
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "7px",
                            flexWrap: "wrap",
                          }}
                        >
                          <input
                            type="text"
                            value={textoConfirmarEliminar}
                            onChange={(e) =>
                              setTextoConfirmarEliminar(e.target.value)
                            }
                            placeholder='Escribe "Eliminar"'
                            style={{
                              flex: "1 1 160px",
                              padding: "5px 9px",
                              borderRadius: "7px",
                              border: "1px solid #FCA5A5",
                              fontSize: "0.78rem",
                              background: "#FFFFFF",
                            }}
                          />
                          <button
                            type="button"
                            disabled={
                              guardando ||
                              !validarTextoConfirmacionEliminacion(
                                textoConfirmarEliminar,
                                "Eliminar"
                              )
                            }
                            onClick={handleConfirmarEliminar}
                            style={{
                              padding: "5px 11px",
                              borderRadius: "7px",
                              border: "none",
                              background: "#B91C1C",
                              color: "#FFFFFF",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              cursor: validarTextoConfirmacionEliminacion(
                                textoConfirmarEliminar,
                                "Eliminar"
                              )
                                ? "pointer"
                                : "not-allowed",
                              opacity: validarTextoConfirmacionEliminacion(
                                textoConfirmarEliminar,
                                "Eliminar"
                              )
                                ? 1
                                : 0.5,
                            }}
                          >
                            Confirmar baja
                          </button>
                          <button
                            type="button"
                            onClick={() => setIdxPendienteEliminar(null)}
                            style={{
                              padding: "5px 10px",
                              borderRadius: "7px",
                              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
                              background: "#FFFFFF",
                              color: "var(--ct-57524c, #57524C)",
                              fontSize: "0.74rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Pie */}
        <div
          style={{
            padding: "12px 20px",
            borderTop: "1px solid var(--cb-ece7df, #ECE7DF)",
            background: "var(--cf-faf8f5, #FAF8F5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            disabled={guardando || cargando}
            onClick={handleRestaurarDefecto}
            title="Restaurar frases predeterminadas de esta categoría"
            aria-label="Restaurar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 12px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-57524c, #57524C)",
              fontSize: "0.76rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={13} />
            <span>Restaurar</span>
          </button>

          <button
            type="button"
            onClick={onCerrar}
            title="Cerrar ventana"
            aria-label="Cerrar"
            style={{
              padding: "7px 16px",
              borderRadius: "8px",
              border: "none",
              background: "#221E1B",
              color: "#FFFFFF",
              fontSize: "0.78rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
