"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Loader2, SpellCheck, X } from "lucide-react";
import { revisarOrtografiaTextoAction } from "../acciones-ortografia";
import {
  aplicarSugerenciaOrtografia,
  aplicarTodasLasSugerenciasOrtografia,
  esTextoElegibleParaOrtografia,
  type SugerenciaOrtografia,
} from "../ortografia";

type CampoEditable = HTMLInputElement | HTMLTextAreaElement;

const PATRON_CAMPO_TECNICO =
  /(?:token|secret|clave|password|contrase[ñn]a|api[\s_-]?key|webhook|https?:\/\/|\burl\b|enlace|correo|e-?mail|tel[eé]fono|celular|whatsapp|ruc|c[eé]dula|\bsku\b|\bslug\b|c[oó]digo|buscar|search|filtr|atajo|latitud|longitud|coordenada|smtp|puerto|host|dominio|pixel|cuenta\s+publicitaria)/i;

function esCampoEditableElegible(el: Element | null): el is CampoEditable {
  if (!el) return false;
  if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) return false;
  if (el.disabled || el.readOnly) return false;
  if (el.getAttribute("data-no-spellcheck") === "true") return false;
  if (el.getAttribute("spellcheck") === "false" && el.getAttribute("data-eco-spellcheck") !== "1") {
    return false;
  }

  if (el instanceof HTMLInputElement) {
    const tipo = (el.type || "text").toLowerCase();
    if (tipo !== "text") return false;
  }

  // Excluir campos claramente técnicos por metadatos
  const metaTexto = [
    el.name,
    el.id,
    el.placeholder,
    el.getAttribute("aria-label") || "",
    el.getAttribute("autocomplete") || "",
  ].join(" ");

  if (PATRON_CAMPO_TECNICO.test(metaTexto)) {
    return false;
  }

  // Evitar activarlo en campos de texto demasiado estrechos (< 110px, ej. cantidades o siglas)
  const rect = el.getBoundingClientRect();
  if (rect.width > 0 && rect.width < 110 && el instanceof HTMLInputElement) {
    return false;
  }

  return true;
}

function activarSpellcheckNativoEnElemento(el: CampoEditable) {
  if (el.getAttribute("data-eco-spellcheck") === "1") return;
  el.spellcheck = true;
  el.setAttribute("spellcheck", "true");
  if (!el.getAttribute("lang")) {
    el.setAttribute("lang", "es");
  }
  el.setAttribute("data-eco-spellcheck", "1");
}

function aplicarValorEnElementoReact(el: CampoEditable, nuevoValor: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor?.set) {
    descriptor.set.call(el, nuevoValor);
  } else {
    el.value = nuevoValor;
  }
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

interface PosicionAncla {
  top: number;
  left: number;
  anchoCampo: number;
  abrirArriba: boolean;
}

export function CorrectorOrtograficoPanel() {
  const [campoActivo, setCampoActivo] = useState<CampoEditable | null>(null);
  const [posicion, setPosicion] = useState<PosicionAncla | null>(null);
  const [revisando, setRevisando] = useState(false);
  const [revisadoOk, setRevisadoOk] = useState(false);
  const [sugerencias, setSugerencias] = useState<SugerenciaOrtografia[]>([]);
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [errorServicio, setErrorServicio] = useState<string | null>(null);
  const [ocultoTemporalmente, setOcultoTemporalmente] = useState(false);

  const campoRef = useRef<CampoEditable | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reqIdRef = useRef(0);
  const ultimoTextoRevisadoRef = useRef<string>("");
  const palabrasIgnoradasRef = useRef<Set<string>>(new Set());

  const calcularPosicion = useCallback((el: CampoEditable | null) => {
    if (!el || !document.body.contains(el)) {
      setPosicion(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setPosicion(null);
      return;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Ícono pequeño DENTRO del campo (esquina inferior derecha en textareas, centrado a la derecha en
    // inputs), corrido a la izquierda del padding derecho para no tapar botones del propio campo
    // (ej. "??") ni los botones que estén debajo del campo.
    const TAM_ICONO = 22;
    const estilos = window.getComputedStyle(el);
    const paddingDerecho = Number.parseFloat(estilos.paddingRight || "0") || 0;
    const reservaDerecha = paddingDerecho > 16 ? paddingDerecho + 2 : 6;
    const esArea = el instanceof HTMLTextAreaElement;
    const topBase = esArea
      ? rect.bottom - TAM_ICONO - 6
      : rect.top + Math.max(0, (rect.height - TAM_ICONO) / 2);
    const leftBase = Math.max(
      8,
      Math.min(vw - TAM_ICONO - 8, rect.right - reservaDerecha - TAM_ICONO - (esArea ? 12 : 0))
    );
    const abrirArriba = rect.bottom + 240 > vh && rect.top > 240;

    setPosicion({
      top: topBase,
      left: leftBase,
      anchoCampo: rect.width,
      abrirArriba,
    });
  }, []);

  const ejecutarRevision = useCallback(async (el: CampoEditable, forzar = false) => {
    const texto = String(el.value || "");
    if (!esTextoElegibleParaOrtografia(texto)) {
      setSugerencias([]);
      setRevisadoOk(false);
      setRevisando(false);
      setErrorServicio(null);
      ultimoTextoRevisadoRef.current = "";
      return;
    }

    if (!forzar && texto === ultimoTextoRevisadoRef.current) {
      return;
    }

    const reqId = ++reqIdRef.current;
    setRevisando(true);
    setErrorServicio(null);

    const res = await revisarOrtografiaTextoAction(texto);
    if (reqId !== reqIdRef.current || campoRef.current !== el) return;

    setRevisando(false);
    if (!res.ok) {
      setErrorServicio(res.error || "No disponible");
      return;
    }

    ultimoTextoRevisadoRef.current = texto;
    const filtradas = res.sugerencias.filter(
      (s) => !palabrasIgnoradasRef.current.has(s.original.toLowerCase())
    );
    setSugerencias(filtradas);
    setRevisadoOk(filtradas.length === 0);
  }, []);

  const programarRevision = useCallback(
    (el: CampoEditable, esperaMs = 1100) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      const texto = String(el.value || "");
      if (!esTextoElegibleParaOrtografia(texto)) {
        setSugerencias([]);
        setRevisadoOk(false);
        setRevisando(false);
        setPanelAbierto(false);
        return;
      }
      debounceRef.current = setTimeout(() => {
        void ejecutarRevision(el, false);
      }, esperaMs);
    },
    [ejecutarRevision]
  );

  // Activar `spellcheck="true"` y `lang="es"` nativo en todos los campos elegibles del panel
  useEffect(() => {
    if (typeof document === "undefined") return;

    const escanear = (raiz: ParentNode) => {
      const nodos = raiz.querySelectorAll("textarea, input[type='text'], input:not([type])");
      nodos.forEach((n) => {
        if (esCampoEditableElegible(n)) {
          activarSpellcheckNativoEnElemento(n);
        }
      });
    };

    escanear(document);

    const observer = new MutationObserver((mutaciones) => {
      for (const mut of mutaciones) {
        mut.addedNodes.forEach((nodo) => {
          if (!(nodo instanceof HTMLElement)) return;
          if (esCampoEditableElegible(nodo)) {
            activarSpellcheckNativoEnElemento(nodo);
          } else {
            escanear(nodo);
          }
        });
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  // Escuchar foco, escritura y scroll sobre campos editables en todo el panel (incluye modales)
  useEffect(() => {
    if (typeof document === "undefined") return;

    const alEnfocar = (ev: FocusEvent) => {
      const objetivo = ev.target as Element | null;
      if (objetivo?.closest?.("[data-eco-corrector-ui='1']")) return;

      if (esCampoEditableElegible(objetivo)) {
        activarSpellcheckNativoEnElemento(objetivo);
        const cambioCampo = campoRef.current !== objetivo;
        campoRef.current = objetivo;
        setCampoActivo(objetivo);
        setOcultoTemporalmente(false);
        calcularPosicion(objetivo);
        if (cambioCampo) {
          setSugerencias([]);
          setRevisadoOk(false);
          setPanelAbierto(false);
          setErrorServicio(null);
          ultimoTextoRevisadoRef.current = "";
        }
        if (esTextoElegibleParaOrtografia(objetivo.value)) {
          programarRevision(objetivo, 650);
        }
      } else {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        campoRef.current = null;
        setCampoActivo(null);
        setPosicion(null);
        setPanelAbierto(false);
      }
    };

    const alEscribir = (ev: Event) => {
      const objetivo = ev.target as Element | null;
      if (!objetivo || objetivo !== campoRef.current) return;
      setRevisadoOk(false);
      calcularPosicion(campoRef.current);
      programarRevision(campoRef.current, 1100);
    };

    const alReposicionar = () => {
      if (campoRef.current) {
        calcularPosicion(campoRef.current);
      }
    };

    const alClicFuera = (ev: MouseEvent) => {
      const target = ev.target as Element | null;
      if (!target) return;
      if (target.closest("[data-eco-corrector-ui='1']")) return;
      if (campoRef.current && target === campoRef.current) return;
      setPanelAbierto(false);
    };

    document.addEventListener("focusin", alEnfocar, true);
    document.addEventListener("input", alEscribir, true);
    window.addEventListener("scroll", alReposicionar, true);
    window.addEventListener("resize", alReposicionar);
    document.addEventListener("mousedown", alClicFuera, true);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      document.removeEventListener("focusin", alEnfocar, true);
      document.removeEventListener("input", alEscribir, true);
      window.removeEventListener("scroll", alReposicionar, true);
      window.removeEventListener("resize", alReposicionar);
      document.removeEventListener("mousedown", alClicFuera, true);
    };
  }, [calcularPosicion, programarRevision]);

  const aplicarUnaCorreccion = useCallback(
    (sug: SugerenciaOrtografia, reemplazo: string) => {
      const el = campoRef.current;
      if (!el) return;
      const actualizado = aplicarSugerenciaOrtografia(el.value, sug, reemplazo);
      aplicarValorEnElementoReact(el, actualizado);
      el.focus();
      ultimoTextoRevisadoRef.current = "";
      setSugerencias((prev) => prev.filter((item) => item.id !== sug.id));
      programarRevision(el, 450);
    },
    [programarRevision]
  );

  const aplicarTodas = useCallback(() => {
    const el = campoRef.current;
    if (!el || sugerencias.length === 0) return;
    const actualizado = aplicarTodasLasSugerenciasOrtografia(el.value, sugerencias);
    aplicarValorEnElementoReact(el, actualizado);
    el.focus();
    ultimoTextoRevisadoRef.current = actualizado;
    setSugerencias([]);
    setRevisadoOk(true);
    setPanelAbierto(false);
  }, [sugerencias]);

  const ignorarPalabra = useCallback((sug: SugerenciaOrtografia) => {
    palabrasIgnoradasRef.current.add(sug.original.toLowerCase());
    setSugerencias((prev) => {
      const resto = prev.filter((item) => item.id !== sug.id);
      if (resto.length === 0) {
        setRevisadoOk(true);
        setPanelAbierto(false);
      }
      return resto;
    });
  }, []);

  if (!campoActivo || !posicion || ocultoTemporalmente) {
    return null;
  }

  const valorActual = String(campoActivo.value || "");
  if (!esTextoElegibleParaOrtografia(valorActual) && !revisando && sugerencias.length === 0) {
    return null;
  }

  const hayErrores = sugerencias.length > 0;
  const anchoPopover = Math.min(340, Math.max(250, window.innerWidth - 20));
  const leftPopover = Math.max(
    10,
    Math.min(window.innerWidth - anchoPopover - 10, posicion.left + 22 - anchoPopover)
  );

  return (
    <div
      data-eco-corrector-ui="1"
      style={{
        position: "fixed",
        top: `${posicion.top}px`,
        left: `${posicion.left}px`,
        zIndex: 99990,
        display: "flex",
        alignItems: "center",
        gap: "4px",
        fontFamily: "var(--font-inter), system-ui, -apple-system, sans-serif",
      }}
    >
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          if (hayErrores) {
            setPanelAbierto((v) => !v);
          } else {
            void ejecutarRevision(campoActivo, true);
          }
        }}
        title={
          hayErrores
            ? `${sugerencias.length} sugerencia(s) de ortografía en español — clic para corregir`
            : errorServicio
              ? `Corrector no disponible: ${errorServicio}`
              : revisadoOk
                ? "Ortografía OK"
                : "Revisar ortografía en español"
        }
        aria-label="Corrector ortográfico en español"
        className="eco-corrector-icono"
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "2px",
          minWidth: "22px",
          height: "22px",
          padding: hayErrores ? "0 6px" : "0",
          borderRadius: "999px",
          border: hayErrores ? "1px solid #FCA5A5" : "none",
          background: hayErrores ? "rgba(254, 242, 242, 0.92)" : "transparent",
          color: hayErrores ? "#B91C1C" : revisadoOk ? "#15803D" : "#57524C",
          opacity: hayErrores ? 0.95 : 0.4,
          fontSize: "0.66rem",
          fontWeight: 700,
          cursor: "pointer",
          lineHeight: 1,
          whiteSpace: "nowrap",
          transition: "opacity 120ms ease",
        }}
      >
        <style>{`.eco-corrector-icono:hover,.eco-corrector-icono:focus-visible{opacity:1 !important}`}</style>
        {revisando ? (
          <Loader2 size={13} className="eco-spin" />
        ) : hayErrores ? (
          <>
            <SpellCheck size={13} />
            <span>{sugerencias.length}</span>
          </>
        ) : revisadoOk ? (
          <CheckCheck size={14} />
        ) : (
          <SpellCheck size={13} />
        )}
      </button>

      {panelAbierto && hayErrores && (
        <div
          data-eco-corrector-ui="1"
          onMouseDown={(e) => e.preventDefault()}
          style={{
            position: "fixed",
            left: `${leftPopover}px`,
            ...(posicion.abrirArriba
              ? { bottom: `${Math.max(12, window.innerHeight - posicion.top + 8)}px` }
              : { top: `${Math.min(window.innerHeight - 230, posicion.top + 32)}px` }),
            width: `${anchoPopover}px`,
            maxHeight: "260px",
            overflowY: "auto",
            background: "#FFFFFF",
            border: "1px solid #E5DED2",
            borderRadius: "12px",
            boxShadow: "0 14px 36px rgba(20, 16, 12, 0.22)",
            padding: "10px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            zIndex: 99995,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              borderBottom: "1px solid #EFEAE0",
              paddingBottom: "6px",
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "0.75rem",
                fontWeight: 800,
                color: "#1F1C19",
              }}
            >
              <SpellCheck size={14} color="#B91C1C" />
              Ortografía ({sugerencias.length})
            </span>

            <div style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <button
                type="button"
                onClick={aplicarTodas}
                title="Aplicar la mejor sugerencia a todos los errores"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "3px 8px",
                  borderRadius: "999px",
                  border: "1px solid #166534",
                  background: "#166534",
                  color: "#FFFFFF",
                  fontSize: "0.69rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                <CheckCheck size={12} />
                <span>Corregir todo</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanelAbierto(false);
                  setOcultoTemporalmente(true);
                }}
                title="Ocultar corrector en este campo"
                aria-label="Cerrar corrector"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "22px",
                  height: "22px",
                  borderRadius: "999px",
                  border: "1px solid #E5DED2",
                  background: "#FAF8F4",
                  color: "#57524C",
                  cursor: "pointer",
                }}
              >
                <X size={12} />
              </button>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
            {sugerencias.map((sug) => (
              <div
                key={sug.id}
                style={{
                  background: "#FAF8F5",
                  border: "1px solid #ECE6DA",
                  borderRadius: "9px",
                  padding: "7px 9px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "5px",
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
                  <span style={{ fontSize: "0.76rem", color: "#57524C" }}>
                    <span
                      style={{
                        color: "#B91C1C",
                        fontWeight: 800,
                        textDecoration: "line-through",
                        marginRight: "5px",
                      }}
                    >
                      {sug.original}
                    </span>
                    <span style={{ fontSize: "0.69rem", color: "#78716C" }}>{sug.mensaje}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => ignorarPalabra(sug)}
                    title="Omitir esta palabra en esta sesión"
                    style={{
                      background: "none",
                      border: "none",
                      color: "#78716C",
                      fontSize: "0.68rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      padding: "1px 4px",
                      flexShrink: 0,
                    }}
                  >
                    Omitir
                  </button>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "5px" }}>
                  {sug.reemplazos.map((rep) => (
                    <button
                      key={rep}
                      type="button"
                      onClick={() => aplicarUnaCorreccion(sug, rep)}
                      style={{
                        padding: "3px 9px",
                        borderRadius: "999px",
                        border: "1px solid #86EFAC",
                        background: "#DCFCE7",
                        color: "#166534",
                        fontSize: "0.73rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {rep}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
