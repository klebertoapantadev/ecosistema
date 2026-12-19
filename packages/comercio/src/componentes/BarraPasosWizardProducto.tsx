"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  LayoutList,
  Palette,
  Settings2,
  Share2,
  Sparkles,
  Tag,
  Truck,
} from "lucide-react";
import { obtenerImagenFallbackNegocio } from "../utils/negocio";

export type PasoWizardProducto =
  | "identidad_precio"
  | "colores_flores"
  | "categorias_extra"
  | "caracteristicas"
  | "imagenes"
  | "logistica"
  | "canales_ia";

export interface DefinicionPasoWizardProducto {
  id: PasoWizardProducto;
  numero: number;
  tituloCorto: string;
  subtitulo: string;
}

export const PASOS_WIZARD_PRODUCTO: DefinicionPasoWizardProducto[] = [
  {
    id: "identidad_precio",
    numero: 1,
    tituloCorto: "Nombre y Precio",
    subtitulo: "Categoría, oferta, IVA y PVP",
  },
  {
    id: "caracteristicas",
    numero: 2,
    tituloCorto: "Características",
    subtitulo: "Descripción, qué incluye y entrega",
  },
  {
    id: "imagenes",
    numero: 3,
    tituloCorto: "Imágenes y Galería",
    subtitulo: "Portada, fotos, encuadre y video",
  },
  {
    id: "logistica",
    numero: 4,
    tituloCorto: "Logística y Vigencia",
    subtitulo: "Envío, temporada y estado",
  },
  {
    id: "canales_ia",
    numero: 5,
    tituloCorto: "Canales y Búsqueda",
    subtitulo: "Web, WhatsApp IA, usos y tags",
  },
];

export function obtenerPasosWizardProducto(
  mostrarPasoColoresFlores = false,
  esExtra = false
): DefinicionPasoWizardProducto[] {
  if (esExtra) {
    return [
      {
        id: "identidad_precio",
        numero: 1,
        tituloCorto: "Nombre y Precio",
        subtitulo: "Categoría, oferta, IVA y PVP",
      },
      {
        id: "categorias_extra",
        numero: 2,
        tituloCorto: "Categorías",
        subtitulo: "Dónde presentar este extra",
      },
      {
        id: "caracteristicas",
        numero: 3,
        tituloCorto: "Características",
        subtitulo: "Descripción, qué incluye y entrega",
      },
      {
        id: "imagenes",
        numero: 4,
        tituloCorto: "Imágenes y Galería",
        subtitulo: "Portada, fotos, encuadre y video",
      },
      {
        id: "canales_ia",
        numero: 5,
        tituloCorto: "Canales y Búsqueda",
        subtitulo: "Web, WhatsApp IA, usos y tags",
      },
    ];
  }
  if (!mostrarPasoColoresFlores) return PASOS_WIZARD_PRODUCTO;
  return [
    {
      id: "identidad_precio",
      numero: 1,
      tituloCorto: "Nombre y Precio",
      subtitulo: "Categoría, oferta, IVA y PVP",
    },
    {
      id: "colores_flores",
      numero: 2,
      tituloCorto: "Colores y Flores",
      subtitulo: "Rosas 1..N, girasoles, orquídeas y papel",
    },
    {
      id: "caracteristicas",
      numero: 3,
      tituloCorto: "Características",
      subtitulo: "Descripción, qué incluye y entrega",
    },
    {
      id: "imagenes",
      numero: 4,
      tituloCorto: "Imágenes y Galería",
      subtitulo: "Portada, fotos, encuadre y video",
    },
    {
      id: "logistica",
      numero: 5,
      tituloCorto: "Logística y Vigencia",
      subtitulo: "Envío, temporada y estado",
    },
    {
      id: "canales_ia",
      numero: 6,
      tituloCorto: "Canales y Búsqueda",
      subtitulo: "Web, WhatsApp IA, usos y tags",
    },
  ];
}

function iconoPaso(id: PasoWizardProducto, size = 14) {
  switch (id) {
    case "identidad_precio":
      return <Tag size={size} />;
    case "colores_flores":
      return <Palette size={size} />;
    case "categorias_extra":
      return <FolderKanban size={size} />;
    case "caracteristicas":
      return <FileText size={size} />;
    case "imagenes":
      return <ImageIcon size={size} />;
    case "logistica":
      return <Truck size={size} />;
    case "canales_ia":
      return <Share2 size={size} />;
  }
}

export interface PropsBarraPasosWizardProducto {
  pasoActivo: PasoWizardProducto;
  onCambiarPaso: (paso: PasoWizardProducto) => void;
  completados?: Partial<Record<PasoWizardProducto, boolean>>;
  colorPrimario?: string;
  permitirModoTodo?: boolean;
  verTodo?: boolean;
  onAlternarVerTodo?: () => void;
  mostrarPasoColoresFlores?: boolean;
  esExtra?: boolean;
}

export function BarraPasosWizardProducto({
  pasoActivo,
  onCambiarPaso,
  completados = {},
  colorPrimario = "#0284C7",
  permitirModoTodo = false,
  verTodo = false,
  onAlternarVerTodo,
  mostrarPasoColoresFlores = false,
  esExtra = false,
}: PropsBarraPasosWizardProducto) {
  const pasosVisibles = obtenerPasosWizardProducto(mostrarPasoColoresFlores, esExtra);
  const indiceActivo = Math.max(
    0,
    pasosVisibles.findIndex((p) => p.id === pasoActivo)
  );
  const railRef = useRef<HTMLDivElement | null>(null);
  const botonesPasoRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const dragStateRef = useRef<{
    activo: boolean;
    startX: number;
    startScrollLeft: number;
    arrastro: boolean;
  }>({ activo: false, startX: 0, startScrollLeft: 0, arrastro: false });

  const [puedeDesplazarIzq, setPuedeDesplazarIzq] = useState(false);
  const [puedeDesplazarDer, setPuedeDesplazarDer] = useState(false);

  const actualizarFlechasScroll = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setPuedeDesplazarIzq(el.scrollLeft > 4);
    setPuedeDesplazarDer(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    actualizarFlechasScroll();
    const el = railRef.current;
    if (!el || typeof window === "undefined") return;
    const onResize = () => actualizarFlechasScroll();
    window.addEventListener("resize", onResize);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => actualizarFlechasScroll());
      ro.observe(el);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [actualizarFlechasScroll, pasosVisibles.length, verTodo]);

  // Al cambiar el paso activo (p. ej. desde "Siguiente →"), centrar ese botón automáticamente
  useEffect(() => {
    if (verTodo) return;
    const btn = botonesPasoRef.current[pasoActivo];
    if (btn && typeof btn.scrollIntoView === "function") {
      btn.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
    }
    const t = setTimeout(actualizarFlechasScroll, 220);
    return () => clearTimeout(t);
  }, [pasoActivo, verTodo, actualizarFlechasScroll]);

  const desplazarRail = useCallback((deltaX: number) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: deltaX, behavior: "smooth" });
  }, []);

  // En móvil (<= 640px) siempre operamos por pasos (sin vista "Ver Todo")
  useEffect(() => {
    if (!verTodo || !onAlternarVerTodo || typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 640px)");
    const aplicar = () => {
      if (mq.matches && verTodo) onAlternarVerTodo();
    };
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, [verTodo, onAlternarVerTodo]);

  const porcentajeProgreso = verTodo
    ? 100
    : Math.round(((indiceActivo + 1) / pasosVisibles.length) * 100);

  return (
    <div
      style={{
        background: "var(--cf-f8f7f4, #F8F7F4)",
        borderBottom: "1px solid var(--cb-e6e2da, #E6E2DA)",
        padding: "10px 14px 8px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        flexShrink: 0,
      }}
    >
      <style>{`
        .barra-pasos-wizard-rail {
          display: flex;
          gap: 6px;
          flex: 1;
          min-width: 0;
          overflow-x: auto;
          overflow-y: hidden;
          scrollbar-width: thin;
          scrollbar-color: rgba(87, 82, 76, 0.35) transparent;
          -webkit-overflow-scrolling: touch;
          padding-bottom: 4px;
          cursor: grab;
        }
        .barra-pasos-wizard-rail:active {
          cursor: grabbing;
        }
        .barra-pasos-wizard-rail::-webkit-scrollbar {
          height: 5px;
        }
        .barra-pasos-wizard-rail::-webkit-scrollbar-track {
          background: transparent;
        }
        .barra-pasos-wizard-rail::-webkit-scrollbar-thumb {
          background: rgba(87, 82, 76, 0.3);
          border-radius: 999px;
        }
        .barra-pasos-wizard-rail::-webkit-scrollbar-thumb:hover {
          background: rgba(87, 82, 76, 0.55);
        }
        .btn-paso-wizard-item {
          flex: 0 0 auto;
        }
        @media (max-width: 640px) {
          .barra-pasos-wizard-rail {
            scrollbar-width: none;
            padding-bottom: 2px;
          }
          .barra-pasos-wizard-rail::-webkit-scrollbar {
            display: none;
          }
          .subtitulo-paso-wizard {
            display: none !important;
          }
          .wizard-btn-ver-todo {
            display: none !important;
          }
        }
      `}</style>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "6px",
        }}
      >
        {puedeDesplazarIzq && (
          <button
            type="button"
            onClick={() => desplazarRail(-240)}
            title="Ver pasos anteriores"
            aria-label="Desplazar pasos a la izquierda"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "28px",
              height: "36px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-1f1c19, #1F1C19)",
              cursor: "pointer",
              flexShrink: 0,
              boxShadow: "0 1px 3px rgba(0, 0, 0, 0.06)",
            }}
          >
            <ChevronLeft size={16} />
          </button>
        )}

        <div
          ref={railRef}
          className="barra-pasos-wizard-rail"
          onScroll={actualizarFlechasScroll}
          onWheel={(e) => {
            const el = railRef.current;
            if (!el) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
              el.scrollLeft += e.deltaY;
              actualizarFlechasScroll();
            }
          }}
          onMouseDown={(e) => {
            const el = railRef.current;
            if (!el || e.button !== 0) return;
            dragStateRef.current = {
              activo: true,
              startX: e.clientX,
              startScrollLeft: el.scrollLeft,
              arrastro: false,
            };
          }}
          onMouseMove={(e) => {
            const st = dragStateRef.current;
            const el = railRef.current;
            if (!st.activo || !el) return;
            const dx = e.clientX - st.startX;
            if (Math.abs(dx) > 6) {
              st.arrastro = true;
              el.scrollLeft = st.startScrollLeft - dx;
              actualizarFlechasScroll();
            }
          }}
          onMouseUp={() => {
            dragStateRef.current.activo = false;
            setTimeout(() => {
              dragStateRef.current.arrastro = false;
            }, 0);
          }}
          onMouseLeave={() => {
            dragStateRef.current.activo = false;
          }}
        >
          {pasosVisibles.map((paso) => {
            const esActivo = !verTodo && pasoActivo === paso.id;
            const listo = Boolean(completados[paso.id]);

            return (
              <button
                key={paso.id}
                ref={(node) => {
                  botonesPasoRef.current[paso.id] = node;
                }}
                type="button"
                className="btn-paso-wizard-item"
                onClick={(e) => {
                  if (dragStateRef.current.arrastro) {
                    e.preventDefault();
                    return;
                  }
                  if (verTodo && onAlternarVerTodo) onAlternarVerTodo();
                  onCambiarPaso(paso.id);
                  e.currentTarget.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
                }}
                title={`${paso.numero}. ${paso.tituloCorto} — ${paso.subtitulo}`}
                aria-label={`Paso ${paso.numero}: ${paso.tituloCorto}`}
                aria-current={esActivo ? "step" : undefined}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "7px",
                  padding: "7px 11px",
                  minHeight: "40px",
                  borderRadius: "10px",
                  border: esActivo
                    ? `2px solid ${colorPrimario}`
                    : listo
                      ? "1px solid #86EFAC"
                      : "1px solid var(--cb-d5cfc4, #D5CFC4)",
                  background: esActivo
                    ? "var(--cf-ffffff, #FFFFFF)"
                    : listo
                      ? "var(--cf-f0fdf4, #F0FDF4)"
                      : "var(--cf-ffffff, #FFFFFF)",
                  color: esActivo ? "var(--ct-1f1c19, #1F1C19)" : "var(--ct-3f3b36, #3F3B36)",
                  cursor: "pointer",
                  textAlign: "left",
                  boxShadow: esActivo ? `0 2px 8px ${colorPrimario}22` : "none",
                  whiteSpace: "nowrap",
                }}
              >
                <span
                  style={{
                    width: "22px",
                    height: "22px",
                    borderRadius: "999px",
                    background: esActivo
                      ? colorPrimario
                      : listo
                        ? "#10B981"
                        : "var(--cf-e6e2da, #E6E2DA)",
                    color: esActivo || listo ? "#FFFFFF" : "var(--ct-57524c, #57524C)",
                    fontSize: "0.72rem",
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {listo && !esActivo ? <Check size={12} /> : paso.numero}
                </span>

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      fontSize: "0.75rem",
                      fontWeight: esActivo ? 800 : 700,
                      color: esActivo ? colorPrimario : "var(--ct-1f1c19, #1F1C19)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {iconoPaso(paso.id, 12)}
                    <span>{paso.tituloCorto}</span>
                  </div>
                  <div
                    className="subtitulo-paso-wizard"
                    style={{
                      fontSize: "0.65rem",
                      color: "var(--ct-6b655e, #6B655E)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {paso.subtitulo}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {puedeDesplazarDer && (
          <button
            type="button"
            onClick={() => desplazarRail(240)}
            title="Ver más pasos hacia la derecha"
            aria-label="Desplazar pasos a la derecha"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "28px",
              height: "36px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-1f1c19, #1F1C19)",
              cursor: "pointer",
              flexShrink: 0,
              boxShadow: "0 1px 3px rgba(0, 0, 0, 0.06)",
            }}
          >
            <ChevronRight size={16} />
          </button>
        )}

        {permitirModoTodo && onAlternarVerTodo && (
          <button
            type="button"
            className="wizard-btn-ver-todo"
            onClick={onAlternarVerTodo}
            title="Alternar entre asistente paso a paso o vista completa en una sola hoja"
            aria-label="Alternar vista completa"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "8px 10px",
              minHeight: "40px",
              borderRadius: "8px",
              border: verTodo ? `1.5px solid ${colorPrimario}` : "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: verTodo ? `${colorPrimario}14` : "var(--cf-ffffff, #FFFFFF)",
              color: verTodo ? colorPrimario : "var(--ct-57524c, #57524C)",
              fontSize: "0.72rem",
              fontWeight: 700,
              cursor: "pointer",
              flexShrink: 0,
              whiteSpace: "nowrap",
            }}
          >
            <LayoutList size={13} />
            <span>{verTodo ? "Pasos" : "Ver Todo"}</span>
          </button>
        )}
      </div>

      {/* Barra de progreso del asistente */}
      <div
        aria-hidden="true"
        style={{
          height: "3px",
          width: "100%",
          borderRadius: "999px",
          background: "var(--cf-e6e2da, #E6E2DA)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${porcentajeProgreso}%`,
            background: colorPrimario,
            borderRadius: "999px",
            transition: "width 0.2s ease",
          }}
        />
      </div>
    </div>
  );
}

/**
 * Selector interactivo compartido de encuadre, posición y ajuste de imagen 1:1
 */
export function SelectorEncuadreFoto({
  imagenUrl,
  posicion = "center center",
  ajuste = "cover",
  zoom = 100,
  onCambiarPosicion,
  onCambiarAjuste,
  onCambiarZoom,
  titulo = "Encuadre & Posición en Catálogo (Cuadrado 1:1)",
  colorTema = "#0284C7",
}: {
  imagenUrl: string;
  posicion?: string;
  ajuste?: "cover" | "contain";
  zoom?: number;
  onCambiarPosicion: (pos: string) => void;
  onCambiarAjuste: (ajuste: "cover" | "contain") => void;
  onCambiarZoom: (zoom: number) => void;
  titulo?: string;
  colorTema?: string;
}) {
  const [abiertoAvanzado, setAbiertoAvanzado] = useState(false);
  const [esMovil, setEsMovil] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(max-width: 640px)");
    const actualizar = () => setEsMovil(mq.matches);
    actualizar();
    mq.addEventListener("change", actualizar);
    return () => mq.removeEventListener("change", actualizar);
  }, []);

  if (!imagenUrl || esMovil) return null;

  const tieneAjusteCustom =
    posicion !== "center center" || ajuste !== "cover" || (Number(zoom) || 100) !== 100;
  const scaleVal = zoom && zoom !== 100 ? zoom / 100 : 1;

  const presetsPosicion = [
    { label: "⬆️ Superior (Rostros / Flores Altas)", val: "center 15%" },
    { label: "⏹️ Centro Equilibrado", val: "center center" },
    { label: "⬇️ Inferior (Base / Florero)", val: "center 85%" },
  ];

  return (
    <div className="ocultar-en-movil catalogo-solo-pantalla-grande" style={{ marginTop: "8px" }}>
      {!abiertoAvanzado ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
            padding: "6px 10px",
            borderRadius: "8px",
            border: "1px dashed var(--cb-d5cfc4, #D5CFC4)",
            background: "var(--cf-f8f7f4, #F8F7F4)",
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
            <Settings2 size={13} color="#57524C" />
            <span style={{ fontSize: "0.73rem", fontWeight: 600, color: "var(--ct-57524c, #57524C)" }}>
              Encuadre de portada (1:1)
            </span>
            {tieneAjusteCustom && (
              <span
                style={{
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  padding: "1px 6px",
                  borderRadius: "999px",
                  background: "var(--cf-faf6ee, #FAF6EE)",
                  border: "1px solid var(--cb-e5d7bc, #E5D7BC)",
                  color: "var(--ct-745622, #745622)",
                }}
              >
                Personalizado
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAbiertoAvanzado(true)}
            aria-expanded={false}
            aria-label="Avanzado"
            title="Mostrar opciones avanzadas de encuadre y posición"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              padding: "4px 9px",
              borderRadius: "6px",
              border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
              background: "var(--cf-ffffff, #FFFFFF)",
              color: "var(--ct-221e1b, #221E1B)",
              fontSize: "0.72rem",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <span>Avanzado</span>
            <ChevronDown size={13} />
          </button>
        </div>
      ) : (
    <div
      style={{
        background: "var(--cf-f8f7f4, #F8F7F4)",
        border: "1.5px dashed var(--cb-d5cfc4, #D5CFC4)",
        borderRadius: "10px",
        padding: "12px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "8px",
          marginBottom: "8px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <Sparkles size={14} color={colorTema} />
          <span style={{ fontSize: "0.74rem", fontWeight: 800, color: "var(--ct-1f1c19, #1F1C19)" }}>
            {titulo}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setAbiertoAvanzado(false)}
          aria-expanded={true}
          aria-label="Ocultar avanzado"
          title="Ocultar opciones avanzadas de encuadre"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            padding: "3px 8px",
            borderRadius: "6px",
            border: "1px solid var(--cb-d5cfc4, #D5CFC4)",
            background: "var(--cf-ffffff, #FFFFFF)",
            color: "var(--ct-57524c, #57524C)",
            fontSize: "0.7rem",
            fontWeight: 700,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <span>Ocultar</span>
          <ChevronUp size={12} />
        </button>
      </div>

      <div style={{ display: "flex", gap: "14px", alignItems: "center", flexWrap: "wrap" }}>
        <div
          style={{
            position: "relative",
            width: "105px",
            height: "105px",
            borderRadius: "10px",
            overflow: "hidden",
            background: "#0F172A",
            border: `2px solid ${colorTema}`,
            flexShrink: 0,
            boxShadow: "0 3px 8px rgba(0,0,0,0.15)",
          }}
        >
          {ajuste === "contain" && (
            <img
              src={imagenUrl}
              alt=""
              aria-hidden="true"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                filter: "blur(12px) brightness(0.6)",
                transform: "scale(1.2)",
                pointerEvents: "none",
              }}
            />
          )}
          <img
            src={imagenUrl}
            alt="Vista previa encuadre"
            onError={(e) => {
              (e.target as HTMLImageElement).src = obtenerImagenFallbackNegocio();
            }}
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              objectFit: ajuste,
              objectPosition: posicion,
              transform: scaleVal !== 1 ? `scale(${scaleVal})` : undefined,
              transformOrigin: posicion,
              transition: "all 0.2s ease",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: "4px",
              left: "4px",
              background: "rgba(0,0,0,0.7)",
              color: "#FFF",
              fontSize: "0.58rem",
              fontWeight: 700,
              padding: "1px 5px",
              borderRadius: "4px",
            }}
          >
            Vista Carrusel
          </div>
        </div>

        <div
          style={{
            flex: 1,
            minWidth: "220px",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "0.7rem",
                fontWeight: 700,
                color: "var(--ct-475569, #475569)",
                marginBottom: "4px",
              }}
            >
              Enfoque Vertical:
            </div>
            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
              {presetsPosicion.map((pr) => {
                const activo = posicion === pr.val;
                return (
                  <button
                    key={pr.val}
                    type="button"
                    onClick={() => onCambiarPosicion(pr.val)}
                    style={{
                      padding: "4px 8px",
                      borderRadius: "6px",
                      fontSize: "0.68rem",
                      fontWeight: activo ? 800 : 600,
                      border: activo ? `1.5px solid ${colorTema}` : "1px solid var(--cb-cbd5e1, #CBD5E1)",
                      background: activo ? "var(--cf-ffffff, #FFFFFF)" : "var(--cf-f1f5f9, #F1F5F9)",
                      color: activo ? colorTema : "var(--ct-475569, #475569)",
                      cursor: "pointer",
                    }}
                  >
                    {pr.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
            <div>
              <div
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  color: "var(--ct-475569, #475569)",
                  marginBottom: "4px",
                }}
              >
                Ajuste:
              </div>
              <div style={{ display: "flex", gap: "4px" }}>
                <button
                  type="button"
                  onClick={() => onCambiarAjuste("cover")}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "6px",
                    fontSize: "0.68rem",
                    fontWeight: ajuste === "cover" ? 800 : 600,
                    border:
                      ajuste === "cover" ? `1.5px solid ${colorTema}` : "1px solid var(--cb-cbd5e1, #CBD5E1)",
                    background: ajuste === "cover" ? "var(--cf-ffffff, #FFFFFF)" : "var(--cf-f1f5f9, #F1F5F9)",
                    color: ajuste === "cover" ? colorTema : "var(--ct-475569, #475569)",
                    cursor: "pointer",
                  }}
                >
                  🔲 Llenar (Cover)
                </button>
                <button
                  type="button"
                  onClick={() => onCambiarAjuste("contain")}
                  style={{
                    padding: "4px 8px",
                    borderRadius: "6px",
                    fontSize: "0.68rem",
                    fontWeight: ajuste === "contain" ? 800 : 600,
                    border:
                      ajuste === "contain"
                        ? `1.5px solid ${colorTema}`
                        : "1px solid var(--cb-cbd5e1, #CBD5E1)",
                    background: ajuste === "contain" ? "var(--cf-ffffff, #FFFFFF)" : "var(--cf-f1f5f9, #F1F5F9)",
                    color: ajuste === "contain" ? colorTema : "var(--ct-475569, #475569)",
                    cursor: "pointer",
                  }}
                >
                  🖼️ Completa (Contain)
                </button>
              </div>
            </div>

            {ajuste === "cover" && (
              <div>
                <div
                  style={{
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    color: "var(--ct-475569, #475569)",
                    marginBottom: "4px",
                  }}
                >
                  Escala: {zoom}%
                </div>
                <div style={{ display: "flex", gap: "3px" }}>
                  {[100, 115, 130].map((z) => (
                    <button
                      key={z}
                      type="button"
                      onClick={() => onCambiarZoom(z)}
                      style={{
                        padding: "3px 6px",
                        borderRadius: "4px",
                        fontSize: "0.65rem",
                        fontWeight: zoom === z ? 800 : 600,
                        border:
                          zoom === z ? `1.5px solid ${colorTema}` : "1px solid var(--cb-cbd5e1, #CBD5E1)",
                        background: zoom === z ? "var(--cf-ffffff, #FFFFFF)" : "var(--cf-f1f5f9, #F1F5F9)",
                        color: zoom === z ? colorTema : "var(--ct-475569, #475569)",
                        cursor: "pointer",
                      }}
                    >
                      {z === 100 ? "1x" : `${z}%`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
      )}
    </div>
  );
}
