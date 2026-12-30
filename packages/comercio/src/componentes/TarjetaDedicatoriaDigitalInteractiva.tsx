"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { DisenoVisualTarjeta } from "../operaciones-taller";
import { tieneImagenTarjetaCliente } from "../operaciones-taller";
import {
  ajustarTextoParaDoblezDiptico,
  asegurarFuentesGoogleTarjetaCargadas,
  esFirmaVisibleValida,
  normalizarDisenoTarjeta,
  resolverFontFamilyCss,
  type DisenoVisualNormalizado,
} from "./LienzoDisenadorTarjeta";

export interface PropsTarjetaDedicatoriaDigitalInteractiva {
  datosIniciales: {
    ordenId: string;
    codigo: string;
    negocio: string;
    destinatario: string;
    remitente: string;
    dedicatoria: string;
    tipo: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL";
    confidencial?: boolean;
    diseno?: DisenoVisualTarjeta;
    musicaUrl?: string | null;
    musicaTitulo?: string | null;
    lyrics?: Array<{ tiempo?: number; texto: string }>;
    fechaEntrega?: string;
    estadoTaller?: string;
    bloqueadoEdicion?: boolean;
    vistas?: number;
  };
  token: string;
  /** Modo embebido dentro de wizard o vista previa */
  modoEmbebido?: boolean;
  /** Fuerza mostrar u ocultar "Para:" en portada (ej. oculto en Impresa y visible en Digital) */
  mostrarParaEnPortada?: boolean;
  /** Muestra <Tu mensaje aquí> y <Att: firma> cuando aún no se ingresan datos (modo edición/vista previa) */
  mostrarPlaceholdersEdicion?: boolean;
  /** Abre automáticamente el díptico tras completar el giro 3D de entrada */
  abrirTrasEntrada?: boolean;
  /** Contenido de acción opcional debajo de la tarjeta (ej. botón "Editar tarjeta" en /tarjeta-editar) */
  accionesInferiores?: React.ReactNode;
}

// Textura sutil de fibra de cartulina reciclada/kraft similar a la tarjeta física real de Tinkay
const TEXTURA_PAPEL_KRAFT_SVG = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='0.095'/%3E%3C/svg%3E")`;

function extraerYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/i
  );
  return match && match[1] ? match[1] : null;
}

function esDestinatarioVisibleValido(valor?: string | null): boolean {
  const limpio = (valor || "").trim();
  if (!limpio) return false;
  const low = limpio.toLowerCase();
  return (
    low !== "pendiente" &&
    low !== "para ti" &&
    low !== "cliente" &&
    low !== "destinatario" &&
    low !== "cliente en tienda" &&
    low !== "consumidor final"
  );
}

function esMensajeVisibleValido(valor?: string | null): boolean {
  const limpio = (valor || "").trim();
  if (!limpio) return false;
  const low = limpio.toLowerCase();
  return low !== "pendiente" && low !== "por definir" && low !== "sin dedicatoria";
}

function ContenidoInteriorTarjeta({
  esCondolencias,
  disenoNorm,
  dedicatoria,
  remitente,
  escalaFuente,
  mostrarPlaceholdersEdicion = false,
}: {
  esCondolencias: boolean;
  disenoNorm: DisenoVisualNormalizado;
  dedicatoria: string;
  remitente: string;
  escalaFuente: number;
  mostrarPlaceholdersEdicion?: boolean;
}) {
  const wMm = esCondolencias ? 168 : 113;
  const tieneMensajeReal = esMensajeVisibleValido(dedicatoria);
  const tieneFirmaReal = esFirmaVisibleValida(remitente);
  const firmaVisible =
    disenoNorm.mostrarFirma && (tieneFirmaReal || mostrarPlaceholdersEdicion);
  const textoDedicatoriaNorm = (dedicatoria || "").trim().toLowerCase();
  const yaIncluyeSentidasCondolencias = textoDedicatoriaNorm.startsWith(
    "nuestras sentidas condolencias"
  );

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        backgroundColor: esCondolencias ? "#F3EFE6" : "var(--cf-e8e3d9, #E8E3D9)",
        backgroundImage: esCondolencias
          ? `${TEXTURA_PAPEL_KRAFT_SVG}, radial-gradient(ellipse at center, rgba(255,255,255,0.42) 0%, rgba(223,216,202,0.28) 100%)`
          : `${TEXTURA_PAPEL_KRAFT_SVG}, radial-gradient(ellipse at center, rgba(255,255,255,0.34), var(--cf-b4aa9a-a140, rgba(180,170,154,0.14)) 100%)`,
        overflow: "hidden",
        boxSizing: "border-box",
      }}
    >
      {/* Diseño fiel a la cartulina real preimpresa de Condolencias Tinkay: hojas de olivo/eucalipto arriba derecha y abajo izquierda + "Nuestras sentidas condolencias" */}
      {esCondolencias && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: "3.5%",
              border: "1px solid rgba(92, 88, 78, 0.14)",
              pointerEvents: "none",
              zIndex: 3,
            }}
          />
          {/* Ramo botánico superior derecho */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            fill="none"
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: "22%",
              height: "auto",
              opacity: 0.42,
              pointerEvents: "none",
              zIndex: 4,
            }}
          >
            <path
              d="M116 4 C92 14, 72 28, 42 52"
              stroke="#6B705C"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path d="M118 22 C96 28, 78 36, 56 44" stroke="#6B705C" strokeWidth="1.1" />
            <ellipse cx="78" cy="18" rx="14" ry="5.5" transform="rotate(-22 78 18)" fill="#9AA08B" fillOpacity="0.52" />
            <ellipse cx="95" cy="30" rx="13" ry="5" transform="rotate(14 95 30)" fill="#8B917B" fillOpacity="0.48" />
            <ellipse cx="62" cy="34" rx="12" ry="4.8" transform="rotate(-35 62 34)" fill="#A5AB96" fillOpacity="0.55" />
            <circle cx="84" cy="42" r="4.5" fill="#7D826E" fillOpacity="0.46" />
            <circle cx="71" cy="48" r="3.4" fill="#9AA08B" fillOpacity="0.46" />
          </svg>
          {/* Ramo botánico inferior izquierdo */}
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            fill="none"
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              width: "22%",
              height: "auto",
              opacity: 0.42,
              transform: "rotate(180deg)",
              pointerEvents: "none",
              zIndex: 4,
            }}
          >
            <path
              d="M116 4 C92 14, 72 28, 42 52"
              stroke="#6B705C"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path d="M118 22 C96 28, 78 36, 56 44" stroke="#6B705C" strokeWidth="1.1" />
            <ellipse cx="78" cy="18" rx="14" ry="5.5" transform="rotate(-22 78 18)" fill="#9AA08B" fillOpacity="0.52" />
            <ellipse cx="95" cy="30" rx="13" ry="5" transform="rotate(14 95 30)" fill="#8B917B" fillOpacity="0.48" />
            <ellipse cx="62" cy="34" rx="12" ry="4.8" transform="rotate(-35 62 34)" fill="#A5AB96" fillOpacity="0.55" />
            <circle cx="84" cy="42" r="4.5" fill="#7D826E" fillOpacity="0.46" />
            <circle cx="71" cy="48" r="3.4" fill="#9AA08B" fillOpacity="0.46" />
          </svg>
          {!yaIncluyeSentidasCondolencias && (
            <div
              style={{
                position: "absolute",
                top: "11%",
                left: "8%",
                right: "8%",
                textAlign: "center",
                fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
                fontSize: `${Math.max(11, Math.min(18, 14.5 * escalaFuente))}px`,
                lineHeight: 1.15,
                whiteSpace: "nowrap",
                fontWeight: 600,
                letterSpacing: "0.02em",
                color: "#4B4742",
                pointerEvents: "none",
                zIndex: 6,
              }}
            >
              Nuestras sentidas condolencias
            </div>
          )}
        </>
      )}

      {/* IMÁGENES DISEÑADAS (HASTA 3, CON SOPORTE FONDO 100%, ROTACIÓN Y TRANSPARENCIA) */}
      {disenoNorm.imagenes.map((im) =>
        im.cubrirTarjeta ? (
          <img
            key={im.id}
            src={im.url}
            alt="Fondo de la tarjeta"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: im.opacidad ?? 1,
              transform: im.rotacionDeg ? `rotate(${im.rotacionDeg}deg)` : undefined,
              filter: im.escalaGrises ? "grayscale(100%)" : "none",
              pointerEvents: "none",
              zIndex: 1,
            }}
          />
        ) : (
          <img
            key={im.id}
            src={im.url}
            alt="Imagen de la tarjeta"
            style={{
              position: "absolute",
              left: `${im.xPct}%`,
              top: `${im.yPct}%`,
              transform: `translate(-50%, -50%) rotate(${im.rotacionDeg || 0}deg)`,
              width: `${Math.max(8, Math.min(100, (im.anchoMm / wMm) * 100))}%`,
              height: "auto",
              objectFit: "contain",
              opacity: im.opacidad ?? 1,
              filter: im.escalaGrises ? "grayscale(100%)" : "none",
              pointerEvents: "none",
              zIndex: 2,
            }}
          />
        )
      )}

      {/* BLOQUES DE TEXTO DISEÑADOS (MENSAJE + FIRMA + EXTRAS EN SUS COORDENADAS EXACTAS) */}
      {(tieneImagenTarjetaCliente(disenoNorm.imagenes) ? [] : disenoNorm.bloquesTexto).map((blk) => {
        if (blk.rol === "firma" && !firmaVisible) return null;
        let esPlaceholder = false;
        let contenidoBase = "";
        if (blk.rol === "mensaje") {
          if (tieneMensajeReal) {
            contenidoBase = dedicatoria.trim();
          } else if (mostrarPlaceholdersEdicion) {
            contenidoBase = "<Tu mensaje aquí>";
            esPlaceholder = true;
          } else {
            contenidoBase = esCondolencias
              ? "Expresamos nuestras más sentidas condolencias."
              : "Con todo mi cariño.";
          }
        } else if (blk.rol === "firma") {
          if (tieneFirmaReal) {
            contenidoBase = remitente.trim();
          } else {
            contenidoBase = "<Att: firma>";
            esPlaceholder = true;
          }
        } else {
          contenidoBase = (blk.texto || "").trim();
        }
        const contenido =
          blk.rol === "mensaje" && !esPlaceholder
            ? ajustarTextoParaDoblezDiptico(
                contenidoBase,
                esCondolencias,
                blk.yPct,
                blk.tamanoPt || 18,
                blk.anchoPct || 84
              )
            : contenidoBase;
        if (!contenido) return null;

        const topAjustadoPct =
          esCondolencias && !yaIncluyeSentidasCondolencias && blk.rol === "mensaje"
            ? Math.max(blk.yPct, 54)
            : esCondolencias && blk.rol === "firma"
              ? Math.max(blk.yPct, 84)
              : blk.yPct;
        const factorTamanoCondolencias = esCondolencias ? 0.88 : 1;
        const fontSizePx = Math.max(
          9.5,
          (blk.tamanoPt || 18) * escalaFuente * factorTamanoCondolencias
        );

        return (
          <div
            key={blk.id}
            style={{
              position: "absolute",
              left: `${blk.xPct}%`,
              top: `${topAjustadoPct}%`,
              transform: "translate(-50%, -50%)",
              width: `${esCondolencias ? Math.min(blk.anchoPct, 82) : blk.anchoPct}%`,
              fontFamily: resolverFontFamilyCss(blk.fuente, esCondolencias),
              fontSize: `${fontSizePx.toFixed(1)}px`,
              fontWeight: blk.negrita ? 700 : 400,
              fontStyle: esPlaceholder || blk.italica ? "italic" : "normal",
              opacity: esPlaceholder ? 0.56 : 1,
              textAlign: blk.alineacion || "center",
              lineHeight: esCondolencias ? 1.3 : 1.36,
              color: blk.colorHex || "var(--ct-18181b, #18181B)",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              zIndex: 6,
            }}
          >
            {contenido}
          </div>
        );
      })}
    </div>
  );
}

export function TarjetaDedicatoriaDigitalInteractiva({
  datosIniciales,
  modoEmbebido = false,
  mostrarParaEnPortada,
  mostrarPlaceholdersEdicion = false,
  abrirTrasEntrada = false,
  accionesInferiores,
}: PropsTarjetaDedicatoriaDigitalInteractiva) {
  useEffect(() => {
    asegurarFuentesGoogleTarjetaCargadas();
  }, []);

  const esCondolencias = datosIniciales.tipo === "CONDOLENCIAS_PLANA";
  const disenoNorm = useMemo(
    () =>
      normalizarDisenoTarjeta(
        datosIniciales.diseno,
        esCondolencias,
        datosIniciales.dedicatoria || ""
      ),
    [datosIniciales.diseno, esCondolencias, datosIniciales.dedicatoria]
  );
  const musicaActivaUrl = esCondolencias ? null : datosIniciales.musicaUrl || null;
  const youtubeId = useMemo(() => extraerYouTubeId(musicaActivaUrl), [musicaActivaUrl]);
  const esAudioDirecto = Boolean(musicaActivaUrl && !youtubeId);
  const tieneCancion = Boolean(!esCondolencias && (youtubeId || esAudioDirecto));

  // En Dedicatoria (díptico real), inicia doblada con giro ceremonial (-360° -> 0°) antes de abrir.
  // En Condolencias (tarjeta plana sin doblez), inicia con giro suave (-24° -> 0°) y permite girar 360° / voltear al reverso.
  const [abierta, setAbierta] = useState<boolean>(false);
  const [anguloY, setAnguloY] = useState<number>(esCondolencias ? -24 : -360);
  const [entradaGirando, setEntradaGirando] = useState<boolean>(true);
  const [entradaCompleta, setEntradaCompleta] = useState<boolean>(false);
  const [arrastrando360, setArrastrando360] = useState<boolean>(false);
  const [reproduciendo, setReproduciendo] = useState<boolean>(false);
  const [silenciado, setSilenciado] = useState<boolean>(false);
  const [tiempoActual, setTiempoActual] = useState<number>(0);

  const rawYtId = useId();
  const ytContainerId = `yt-tarjeta-${rawYtId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const contenedorLyricsRef = useRef<HTMLDivElement>(null);
  const escenarioTarjetaRef = useRef<HTMLDivElement | null>(null);
  const [anchoTarjetaPx, setAnchoTarjetaPx] = useState<number>(esCondolencias ? 340 : 320);

  useEffect(() => {
    const el = escenarioTarjetaRef.current;
    if (!el) return;
    const actualizarAncho = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setAnchoTarjetaPx(w);
    };
    actualizarAncho();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(actualizarAncho);
    ro.observe(el);
    return () => ro.disconnect();
  }, [esCondolencias]);

  const escalaCondolencias = Math.min(1.06, Math.max(0.55, anchoTarjetaPx / 485));
  const escalaDiptico = Math.min(1.06, Math.max(0.62, anchoTarjetaPx / 350));
  const playerRef = useRef<any>(null);
  const playerListoRef = useRef<boolean>(false);
  const pendienteReproducirRef = useRef<boolean>(false);
  const audioHtmlRef = useRef<HTMLAudioElement | null>(null);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartAngleRef = useRef<number>(0);
  const arrastroRecienteRef = useRef<boolean>(false);
  const interaccionManualRef = useRef<boolean>(false);

  const negNorm = datosIniciales.negocio.trim().toLowerCase();
  const esMargaritas = negNorm.includes("margarita");
  const nombreMarca = esMargaritas ? "Margaritas Floristería" : "Tinkay Flores y Eventos";
  const anguloNorm = ((anguloY % 360) + 360) % 360;
  const mostrandoReverso = (!abierta || esCondolencias) && anguloNorm > 90 && anguloNorm < 270;

  // Efecto de entrada girando automáticamente al abrir el enlace
  useEffect(() => {
    const tInicio = setTimeout(() => {
      setAnguloY(0);
    }, 120);
    const tFin = setTimeout(
      () => {
        setEntradaGirando(false);
        setEntradaCompleta(true);
      },
      esCondolencias ? 1350 : 3150
    );
    const tAutoAbrir =
      !esCondolencias && abrirTrasEntrada
        ? setTimeout(() => {
            if (!interaccionManualRef.current) {
              setAnguloY((prev) => Math.round(prev / 360) * 360);
              setAbierta(true);
            }
          }, 3500)
        : null;
    return () => {
      clearTimeout(tInicio);
      clearTimeout(tFin);
      if (tAutoAbrir) clearTimeout(tAutoAbrir);
    };
  }, [esCondolencias, abrirTrasEntrada]);

  useEffect(() => {
    if (!youtubeId || esCondolencias || typeof window === "undefined") return;
    playerListoRef.current = false;

    const inicializarPlayer = () => {
      if (!(window as any).YT || !(window as any).YT.Player) return;
      const el = document.getElementById(ytContainerId);
      if (!el) return;
      try {
        playerRef.current = new (window as any).YT.Player(ytContainerId, {
          videoId: youtubeId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            loop: 1,
            playlist: youtubeId,
            playsinline: 1,
          },
          events: {
            onReady: (event: any) => {
              playerListoRef.current = true;
              event.target.setVolume(15);
              if (pendienteReproducirRef.current) {
                try {
                  event.target.unMute();
                  event.target.setVolume(15);
                  event.target.playVideo();
                  setReproduciendo(true);
                } catch {}
              }
            },
            onStateChange: (event: any) => {
              if (event.data === (window as any).YT.PlayerState.PLAYING) {
                setReproduciendo(true);
                try {
                  event.target.setVolume(15);
                } catch {}
              } else if (
                event.data === (window as any).YT.PlayerState.PAUSED ||
                event.data === (window as any).YT.PlayerState.ENDED
              ) {
                setReproduciendo(false);
              }
            },
          },
        });
      } catch {}
    };

    if (!(window as any).YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag?.parentNode?.insertBefore(tag, firstScriptTag);
      (window as any).onYouTubeIframeAPIReady = inicializarPlayer;
    } else {
      inicializarPlayer();
    }

    return () => {
      playerListoRef.current = false;
      if (playerRef.current?.destroy) {
        playerRef.current.destroy();
      }
    };
  }, [youtubeId, esCondolencias, ytContainerId]);

  useEffect(() => {
    if (!reproduciendo) return;
    const interval = setInterval(() => {
      if (esAudioDirecto && audioHtmlRef.current) {
        setTiempoActual(audioHtmlRef.current.currentTime);
      } else if (playerRef.current?.getCurrentTime) {
        try {
          setTiempoActual(playerRef.current.getCurrentTime());
        } catch {}
      } else {
        setTiempoActual((prev) => prev + 0.45);
      }
    }, 450);
    return () => clearInterval(interval);
  }, [reproduciendo, esAudioDirecto]);

  const lyricsList = useMemo(
    () => (!esCondolencias && Array.isArray(datosIniciales.lyrics) ? datosIniciales.lyrics : []),
    [esCondolencias, datosIniciales.lyrics]
  );

  const lineaActivaIndex = useMemo(() => {
    if (lyricsList.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < lyricsList.length; i++) {
      const it = lyricsList[i];
      if (it && typeof it.tiempo === "number" && tiempoActual >= it.tiempo) {
        idx = i;
      }
    }
    return idx;
  }, [lyricsList, tiempoActual]);

  useEffect(() => {
    if (lineaActivaIndex >= 0 && contenedorLyricsRef.current) {
      const elemento = contenedorLyricsRef.current.children[lineaActivaIndex] as HTMLElement;
      if (elemento) {
        elemento.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [lineaActivaIndex]);

  const handleAbrirTarjeta = () => {
    if (abierta) return;
    interaccionManualRef.current = true;
    setEntradaGirando(false);
    setEntradaCompleta(true);
    setAnguloY((prev) => Math.round(prev / 360) * 360);
    setAbierta(true);
    if (!tieneCancion) return;
    pendienteReproducirRef.current = true;

    if (esAudioDirecto && audioHtmlRef.current) {
      audioHtmlRef.current.muted = false;
      audioHtmlRef.current.volume = 0.15;
      audioHtmlRef.current
        .play()
        .then(() => {
          setSilenciado(false);
          setReproduciendo(true);
        })
        .catch(() => {});
      return;
    }
    if (playerRef.current?.playVideo && playerListoRef.current) {
      try {
        playerRef.current.unMute();
        playerRef.current.setVolume(15);
        playerRef.current.playVideo();
        setSilenciado(false);
        setReproduciendo(true);
      } catch {}
    }
  };

  const handleDoblarTarjeta = () => {
    interaccionManualRef.current = true;
    setEntradaGirando(false);
    setEntradaCompleta(true);
    setAnguloY((prev) => Math.round(prev / 360) * 360);
    setAbierta(false);
  };

  const handlePointerDownTarjeta = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!esCondolencias && abierta) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    interaccionManualRef.current = true;
    setEntradaGirando(false);
    setEntradaCompleta(true);
    dragStartXRef.current = e.clientX;
    dragStartAngleRef.current = anguloY;
    arrastroRecienteRef.current = false;
  };

  const handlePointerMoveTarjeta = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null || (!esCondolencias && abierta)) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 8) {
      arrastroRecienteRef.current = true;
      setArrastrando360(true);
      setAnguloY(dragStartAngleRef.current + dx * 0.72);
    }
  };

  const handlePointerEndTarjeta = () => {
    if (dragStartXRef.current === null) return;
    dragStartXRef.current = null;
    if (arrastroRecienteRef.current) {
      setArrastrando360(false);
      // Ajustar suavemente hacia la cara más cercana (portada 0° o reverso 180°)
      setAnguloY((prev) => Math.round(prev / 180) * 180);
      setTimeout(() => {
        arrastroRecienteRef.current = false;
      }, 120);
    }
  };

  const handleToggleReproduccion = () => {
    if (esAudioDirecto && audioHtmlRef.current) {
      if (reproduciendo) {
        pendienteReproducirRef.current = false;
        audioHtmlRef.current.pause();
        setReproduciendo(false);
      } else {
        pendienteReproducirRef.current = true;
        audioHtmlRef.current.volume = 0.15;
        void audioHtmlRef.current.play();
        setReproduciendo(true);
      }
      return;
    }
    if (!playerRef.current) return;
    if (reproduciendo) {
      pendienteReproducirRef.current = false;
      playerRef.current.pauseVideo();
      setReproduciendo(false);
    } else {
      pendienteReproducirRef.current = true;
      playerRef.current.setVolume(15);
      playerRef.current.playVideo();
      setReproduciendo(true);
    }
  };

  const handleToggleSilencio = () => {
    if (esAudioDirecto && audioHtmlRef.current) {
      audioHtmlRef.current.muted = !silenciado;
      if (silenciado) audioHtmlRef.current.volume = 0.15;
      setSilenciado(!silenciado);
      return;
    }
    if (!playerRef.current) return;
    if (silenciado) {
      playerRef.current.unMute();
      playerRef.current.setVolume(15);
      setSilenciado(false);
    } else {
      playerRef.current.mute();
      setSilenciado(true);
    }
  };

  const esExperienciaDigital = Boolean(
    !esCondolencias &&
      (datosIniciales.tipo === "SOLO_DIGITAL" ||
        Boolean(musicaActivaUrl) ||
        datosIniciales.confidencial ||
        datosIniciales.diseno?.modoImpresion === "SOLO_QR" ||
        datosIniciales.diseno?.modoImpresion === "MENSAJE_Y_QR" ||
        Boolean(datosIniciales.diseno?.remitentePortada?.trim()) ||
        (Array.isArray(datosIniciales.lyrics) && datosIniciales.lyrics.length > 0))
  );
  const mostrarDestinatario =
    !esCondolencias &&
    (mostrarParaEnPortada ?? esExperienciaDigital) &&
    esDestinatarioVisibleValido(datosIniciales.destinatario);

  return (
    <div
      style={{
        minHeight: modoEmbebido ? "auto" : "100vh",
        width: "100%",
        backgroundColor: modoEmbebido
          ? "transparent"
          : esCondolencias
            ? "#141416"
            : "#0F172A",
        backgroundImage: modoEmbebido
          ? "none"
          : esCondolencias
            ? "radial-gradient(ellipse at top, #1F1F23, #141416 76%)"
            : "radial-gradient(ellipse at top, #1E293B, #0F172A 78%)",
        color: "#FFFFFF",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: modoEmbebido ? "12px 8px" : "24px 16px",
        boxSizing: "border-box",
        position: "relative",
        overflowX: "hidden",
      }}
    >
      <style
        dangerouslySetInnerHTML={{
          __html: `
            @keyframes ecoPulsoSuaveTarjeta {
              0%, 100% { opacity: 0.78; transform: translateY(0px); }
              50% { opacity: 1; transform: translateY(-2px); }
            }
            .eco-lyrics-sobrio::-webkit-scrollbar {
              display: none;
            }
          `,
        }}
      />

      {tieneCancion && youtubeId && (
        <div
          id={ytContainerId}
          style={{
            position: "fixed",
            bottom: "-9999px",
            left: "-9999px",
            width: "1px",
            height: "1px",
            opacity: 0.01,
            pointerEvents: "none",
          }}
        />
      )}

      {tieneCancion && esAudioDirecto && musicaActivaUrl && (
        <audio
          ref={audioHtmlRef}
          src={musicaActivaUrl}
          loop
          preload="auto"
          onPlay={() => setReproduciendo(true)}
          onPause={() => setReproduciendo(false)}
          style={{ display: "none" }}
        />
      )}

      {esCondolencias ? (
        /* TARJETA PLANA DE CONDOLENCIAS CON ANIMACIÓN 3D (FRENTE + REVERSO TINKAY) + COTAS DE MEDIDA REAL */
        <div
          style={{
            maxWidth: "560px",
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "14px",
          }}
        >
          {/* Cota horizontal superior animada: 16,8 cm */}
          <div
            aria-label="Ancho físico de la tarjeta: 16,8 centímetros"
            style={{
              width: "calc(100% - 28px)",
              alignSelf: "flex-start",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              color: "rgba(228, 228, 231, 0.72)",
              fontSize: "0.7rem",
              fontWeight: 600,
              letterSpacing: "0.08em",
              opacity: entradaCompleta ? 1 : 0.75,
              transition: "opacity 0.6s ease",
            }}
          >
            <span style={{ flex: 1, height: "1px", background: "rgba(228, 228, 231, 0.28)", position: "relative" }} />
            <span
              style={{
                padding: "2px 8px",
                borderRadius: "999px",
                background: "rgba(255, 255, 255, 0.06)",
                border: "1px solid rgba(255, 255, 255, 0.14)",
                whiteSpace: "nowrap",
              }}
            >
              16,8 cm
            </span>
            <span style={{ flex: 1, height: "1px", background: "rgba(228, 228, 231, 0.28)" }} />
          </div>

          <div
            style={{
              width: "100%",
              display: "flex",
              alignItems: "stretch",
              gap: "8px",
            }}
          >
            <div
              ref={escenarioTarjetaRef}
              style={{
                flex: 1,
                minWidth: 0,
                perspective: "1600px",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <div
                onClick={() => {
                  if (arrastroRecienteRef.current) return;
                  setEntradaGirando(false);
                  setEntradaCompleta(true);
                  setAnguloY((prev) => (Math.round(prev / 180) % 2 === 0 ? 180 : 0));
                }}
                onPointerDown={handlePointerDownTarjeta}
                onPointerMove={handlePointerMoveTarjeta}
                onPointerUp={handlePointerEndTarjeta}
                onPointerCancel={handlePointerEndTarjeta}
                onPointerLeave={handlePointerEndTarjeta}
                role="button"
                tabIndex={0}
                aria-label={mostrandoReverso ? "Ver frente de la tarjeta" : "Girar tarjeta para ver reverso"}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setEntradaGirando(false);
                    setAnguloY((prev) => (Math.round(prev / 180) % 2 === 0 ? 180 : 0));
                  }
                }}
                style={{
                  width: "100%",
                  aspectRatio: "168 / 113",
                  position: "relative",
                  transformStyle: "preserve-3d",
                  transform: `rotateY(${anguloY}deg)`,
                  transition: arrastrando360
                    ? "none"
                    : entradaGirando
                      ? "transform 1.25s cubic-bezier(0.22, 0.85, 0.3, 1)"
                      : "transform 1.1s cubic-bezier(0.25, 0.9, 0.3, 1)",
                  cursor: arrastrando360 ? "grabbing" : "pointer",
                  touchAction: "pan-y",
                  userSelect: "none",
                }}
              >
                {/* Cara frontal (Hojas botánicas + "Nuestras sentidas condolencias" + dedicatoria) */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "8px",
                    overflow: "hidden",
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    boxShadow: "0 24px 52px -14px rgba(0, 0, 0, 0.78)",
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                  }}
                >
                  <ContenidoInteriorTarjeta
                    esCondolencias={true}
                    disenoNorm={disenoNorm}
                    dedicatoria={datosIniciales.dedicatoria}
                    remitente={datosIniciales.remitente}
                    escalaFuente={escalaCondolencias}
                    mostrarPlaceholdersEdicion={mostrarPlaceholdersEdicion}
                  />
                </div>

              {/* Cara posterior (Reverso real preimpreso: logo Tinkay + WhatsApp) */}
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "8px",
                  overflow: "hidden",
                  transform: "rotateY(180deg) translateZ(1px)",
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                  backgroundColor: "#F1EDE3",
                  backgroundImage: `${TEXTURA_PAPEL_KRAFT_SVG}, linear-gradient(160deg, rgba(255,255,255,0.34) 0%, rgba(214,207,192,0.22) 100%)`,
                  boxShadow: "0 24px 52px -14px rgba(0, 0, 0, 0.78)",
                  border: "1px solid rgba(168, 160, 146, 0.55)",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  padding: "20px 24px 12%",
                  boxSizing: "border-box",
                  gap: "10px",
                  color: "#3F3B36",
                }}
              >
                {!esMargaritas ? (
                  <div
                    style={{
                      width: "46%",
                      maxWidth: "185px",
                      aspectRatio: "16 / 8.5",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <img
                      src="/img/logo/tinkay-logo.jpg"
                      alt="Tinkay Flores y Eventos"
                      draggable={false}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        mixBlendMode: "multiply",
                        filter: "contrast(1.25) brightness(1.03)",
                      }}
                    />
                  </div>
                ) : (
                  <div
                    style={{
                      fontFamily: "'Playfair Display', Georgia, serif",
                      fontSize: "1.6rem",
                      fontWeight: 700,
                      letterSpacing: "0.04em",
                    }}
                  >
                    Margaritas
                  </div>
                )}
                <div
                  style={{
                    fontSize: "0.78rem",
                    letterSpacing: "0.14em",
                    fontWeight: 600,
                    color: "#4B4742",
                  }}
                >
                  099 144 4515 / 099 292 2343
                </div>
              </div>
            </div>
            </div>

            {/* Cota vertical lateral: 11,3 cm */}
            <div
              aria-label="Alto físico de la tarjeta: 11,3 centímetros"
              style={{
                width: "20px",
                flexShrink: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                color: "rgba(228, 228, 231, 0.72)",
                fontSize: "0.66rem",
                fontWeight: 600,
                letterSpacing: "0.06em",
              }}
            >
              <span style={{ flex: 1, width: "1px", background: "rgba(228, 228, 231, 0.28)" }} />
              <span
                style={{
                  writingMode: "vertical-rl",
                  transform: "rotate(180deg)",
                  whiteSpace: "nowrap",
                  padding: "4px 2px",
                }}
              >
                11,3 cm
              </span>
              <span style={{ flex: 1, width: "1px", background: "rgba(228, 228, 231, 0.28)" }} />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            <span
              style={{
                padding: "4px 10px",
                borderRadius: "999px",
                background: "rgba(255, 255, 255, 0.05)",
                border: "1px solid rgba(255, 255, 255, 0.12)",
                color: "rgba(228, 228, 231, 0.78)",
                fontSize: "0.7rem",
                fontWeight: 600,
              }}
            >
              📏 Medida real: 16,8 × 11,3 cm
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              justifyContent: "center",
            }}
          >
            <button
              type="button"
              onClick={() => {
                setEntradaGirando(false);
                setAnguloY((prev) => (Math.round(prev / 180) % 2 === 0 ? 180 : 0));
              }}
              style={{
                border: "1px solid rgba(255,255,255,0.22)",
                background: "rgba(255,255,255,0.08)",
                color: "rgba(255,255,255,0.88)",
                padding: "6px 14px",
                borderRadius: "999px",
                fontSize: "0.74rem",
                fontWeight: 600,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <RotateCcw size={12} />
              <span>{mostrandoReverso ? "Ver frente de la tarjeta" : "Girar tarjeta (ver reverso)"}</span>
            </button>
            <span
              style={{
                fontSize: "0.68rem",
                color: "rgba(228, 228, 231, 0.45)",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              {nombreMarca}
            </span>
          </div>

          {accionesInferiores && (
            <div style={{ width: "100%", display: "flex", justifyContent: "center", marginTop: "4px" }}>
              {accionesInferiores}
            </div>
          )}
        </div>
      ) : (
        /* DÍPTICO REAL INTERACTIVO 3D (VERTICAL 11,3 × 16,8 cm QUE SE DOBLA POR LA MITAD 8,4 cm) */
        <div
          style={{
            width: "100%",
            maxWidth: "390px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "16px",
          }}
        >
          {/* Cota de dimensiones reales del díptico */}
          <div
            aria-label="Medidas reales de la tarjeta: 11,3 por 16,8 centímetros abierta"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "3px 10px",
              borderRadius: "999px",
              background: "rgba(255, 255, 255, 0.06)",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              color: "rgba(226, 232, 240, 0.78)",
              fontSize: "0.68rem",
              fontWeight: 600,
              letterSpacing: "0.03em",
            }}
          >
            <span>
              📏 {abierta ? "Abierta: 11,3 × 16,8 cm" : "Doblada: 11,3 × 8,4 cm · Abierta: 11,3 × 16,8 cm"}
            </span>
          </div>

          {/* Escenario con perspectiva 3D real */}
          <div
            ref={escenarioTarjetaRef}
            style={{
              width: "100%",
              maxWidth: "366px",
              perspective: "1600px",
              display: "flex",
              justifyContent: "center",
            }}
          >
            {/* Contenedor de tarjeta completa 113 × 168 mm:
                Cerrada se desplaza -23% hacia arriba y soporta giro interactivo 360° (rotateY)
                para admirar portada y parte posterior; al abrirse se alinea al frente y despliega ambas caras */}
            <div
              onClick={() => {
                if (!abierta && !mostrandoReverso && !arrastroRecienteRef.current) {
                  handleAbrirTarjeta();
                }
              }}
              onPointerDown={handlePointerDownTarjeta}
              onPointerMove={handlePointerMoveTarjeta}
              onPointerUp={handlePointerEndTarjeta}
              onPointerCancel={handlePointerEndTarjeta}
              onPointerLeave={handlePointerEndTarjeta}
              role={!abierta && !mostrandoReverso ? "button" : undefined}
              tabIndex={!abierta && !mostrandoReverso ? 0 : undefined}
              aria-label={!abierta && !mostrandoReverso ? "Toca para abrir tu tarjeta" : undefined}
              onKeyDown={(e) => {
                if (!abierta && !mostrandoReverso && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  handleAbrirTarjeta();
                }
              }}
              style={{
                width: "100%",
                aspectRatio: "113 / 168",
                position: "relative",
                transformStyle: "preserve-3d",
                transform: abierta
                  ? "translateY(0%) rotateY(0deg)"
                  : `translateY(-23%) rotateY(${anguloY}deg)`,
                transition: arrastrando360
                  ? "none"
                  : entradaGirando
                    ? "transform 3.1s cubic-bezier(0.22, 0.85, 0.3, 1)"
                    : "transform 1.75s cubic-bezier(0.25, 0.9, 0.3, 1)",
                cursor: abierta ? "default" : arrastrando360 ? "grabbing" : "pointer",
                touchAction: abierta ? "auto" : "pan-y",
                userSelect: "none",
              }}
            >
              {/* 1. MITAD INFERIOR FIJA (SIN overflow:hidden PARA PRESERVAR 3D DE CARA INTERNA 1A Y REVERSO 1B) */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: "50%",
                  height: "50%",
                  transformStyle: "preserve-3d",
                  zIndex: mostrandoReverso ? 4 : 1,
                }}
              >
                {/* 1A. CARA INTERNA INFERIOR (MITAD INFERIOR 50%..100% DEL DISEÑO) */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    overflow: "hidden",
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    borderBottomLeftRadius: "8px",
                    borderBottomRightRadius: "8px",
                    borderTopLeftRadius: abierta ? "0px" : "6px",
                    borderTopRightRadius: abierta ? "0px" : "6px",
                    boxShadow: abierta
                      ? "0 28px 55px -12px rgba(0, 0, 0, 0.65)"
                      : "0 2px 0 var(--cb-bdb6a8, #BDB6A8), 0 4px 0 var(--cb-a8a092, #A8A092), 0 26px 52px -10px rgba(0, 0, 0, 0.72)",
                    transition: "box-shadow 1.45s ease",
                  }}
                >
                  {/* Proyección de la mitad inferior del lienzo completo (200% alto desplazado -100%) */}
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: "-100%",
                      height: "200%",
                    }}
                  >
                    <ContenidoInteriorTarjeta
                      esCondolencias={false}
                      disenoNorm={disenoNorm}
                      dedicatoria={datosIniciales.dedicatoria}
                      remitente={datosIniciales.remitente}
                      escalaFuente={escalaDiptico}
                      mostrarPlaceholdersEdicion={mostrarPlaceholdersEdicion}
                    />
                  </div>

                  {/* Sombra realista del doblez central horizontal (8,4 cm) */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: "22px",
                      background:
                        "linear-gradient(to bottom, rgba(41, 37, 36, 0.14), rgba(41, 37, 36, 0.03) 45%, transparent)",
                      opacity: abierta ? 0.55 : 1,
                      transition: "opacity 1.5s ease",
                      pointerEvents: "none",
                      zIndex: 8,
                    }}
                  />
                </div>

                {/* 1B. PARTE POSTERIOR / REVERSO REAL DE LA TARJETA (CLIC REDIRECCIONA A NUESTRA PÁGINA) */}
                <a
                  href="/"
                  target={modoEmbebido ? "_blank" : undefined}
                  rel={modoEmbebido ? "noopener noreferrer" : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (arrastroRecienteRef.current) {
                      e.preventDefault();
                    }
                  }}
                  title={`Visitar ${nombreMarca}`}
                  aria-label={`Visitar página web de ${nombreMarca}`}
                  style={{
                    position: "absolute",
                    inset: 0,
                    transform: "rotateY(180deg) translateZ(2px)",
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    pointerEvents: mostrandoReverso ? "auto" : "none",
                    backgroundColor: "var(--cf-dfd9ce, #DFD9CE)",
                    backgroundImage: `${TEXTURA_PAPEL_KRAFT_SVG}, linear-gradient(155deg, rgba(255,255,255,0.28) 0%, var(--cf-a89e8e-a180, rgba(168,158,142,0.18)) 100%)`,
                    borderRadius: "8px",
                    border: "1px solid var(--cb-a8a092-a680, rgba(168, 160, 146, 0.68))",
                    boxShadow: "0 24px 50px -12px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255,255,255,0.5)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "10px",
                    padding: "20px 24px",
                    boxSizing: "border-box",
                    textDecoration: "none",
                    color: "var(--ct-292524, #292524)",
                    overflow: "hidden",
                    cursor: "pointer",
                  }}
                >
                  {/* Parte posterior minimalista: únicamente nuestro logo y www.tinkay.net debajo */}
                  {!esMargaritas ? (
                    <div
                      style={{
                        width: "66%",
                        maxWidth: "208px",
                        aspectRatio: "16 / 8.8",
                        overflow: "hidden",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <img
                        src="/img/logo/tinkay-logo.jpg"
                        alt="Tinkay Flores y Eventos"
                        draggable={false}
                        style={{
                          width: "100%",
                          maxWidth: "100%",
                          maxHeight: "100%",
                          height: "auto",
                          objectFit: "contain",
                          mixBlendMode: "multiply",
                          filter: "contrast(1.36) brightness(1.04)",
                          userSelect: "none",
                          pointerEvents: "none",
                        }}
                      />
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", color: "var(--ct-292524, #292524)" }}>
                      <div
                        style={{
                          fontFamily: "'Playfair Display', Georgia, serif",
                          fontSize: "1.75rem",
                          fontWeight: 700,
                          letterSpacing: "0.04em",
                        }}
                      >
                        Margaritas
                      </div>
                      <div
                        style={{
                          fontSize: "0.62rem",
                          letterSpacing: "0.26em",
                          textTransform: "uppercase",
                          color: "var(--ct-57534e, #57534E)",
                          marginTop: "3px",
                        }}
                      >
                        FLORISTERÍA
                      </div>
                    </div>
                  )}

                  <span
                    style={{
                      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
                      fontSize: "0.82rem",
                      fontWeight: 500,
                      letterSpacing: "0.06em",
                      color: "var(--ct-44403c, #44403C)",
                    }}
                  >
                    {esMargaritas ? "www.margaritasfloristeria.com" : "www.tinkay.net"}
                  </span>
                </a>
              </div>

              {/* 2. SOLAPA SUPERIOR ARTICULADA EN 3D (BISAGRA EN EL DOBLEZ CENTRAL 8,4 cm)
                     - Cerrada: rotateX(-180deg) -> cae hacia abajo cubriendo la mitad inferior y muestra la PORTADA REAL DE TINKAY
                     - Abierta: rotateX(0deg)    -> se eleva 180° y muestra la mitad superior interna unida sin cortes */}
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 0,
                  height: "50%",
                  transformOrigin: "50% 100%",
                  transformStyle: "preserve-3d",
                  transform: abierta ? "rotateX(0deg)" : "rotateX(-180deg)",
                  transition: "transform 1.8s cubic-bezier(0.25, 0.9, 0.3, 1)",
                  pointerEvents: mostrandoReverso ? "none" : "auto",
                  zIndex: mostrandoReverso ? 1 : 3,
                }}
              >
                {/* 2A. CARA INTERNA SUPERIOR (VISIBLE AL ABRIR EL DÍPTICO) */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    overflow: "hidden",
                    opacity: mostrandoReverso && !abierta ? 0 : 1,
                    borderTopLeftRadius: "8px",
                    borderTopRightRadius: "8px",
                    boxShadow: abierta
                      ? "0 -4px 25px rgba(0, 0, 0, 0.25)"
                      : "none",
                  }}
                >
                  {/* Proyección de la mitad superior del lienzo completo (200% alto desde top: 0) */}
                  <div
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: 0,
                      height: "200%",
                    }}
                  >
                    <ContenidoInteriorTarjeta
                      esCondolencias={false}
                      disenoNorm={disenoNorm}
                      dedicatoria={datosIniciales.dedicatoria}
                      remitente={datosIniciales.remitente}
                      escalaFuente={escalaDiptico}
                      mostrarPlaceholdersEdicion={mostrarPlaceholdersEdicion}
                    />
                  </div>

                  {/* Sombra sutil del pliegue en el borde inferior de la mitad superior */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: "14px",
                      background:
                        "linear-gradient(to top, rgba(41, 37, 36, 0.1), transparent)",
                      pointerEvents: "none",
                      zIndex: 8,
                    }}
                  />
                </div>

                {/* 2B. PORTADA EXTERIOR REAL (VISIBLE CUANDO EL DÍPTICO ESTÁ CERRADO)
                        rotateX(180deg) translateZ(2px) compensa el -180deg de la solapa y la sitúa delante de 1A */}
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    transform: "rotateX(180deg) translateZ(2px)",
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    backgroundColor: "var(--cf-dfd9ce, #DFD9CE)",
                    backgroundImage: `${TEXTURA_PAPEL_KRAFT_SVG}, linear-gradient(155deg, rgba(255,255,255,0.28) 0%, var(--cf-a89e8e-a160, rgba(168,158,142,0.16)) 100%)`,
                    borderRadius: "8px",
                    border: "1px solid var(--cb-a8a092-a650, rgba(168, 160, 146, 0.65))",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.5)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "20px 24px 16px 24px",
                    boxSizing: "border-box",
                    overflow: "hidden",
                  }}
                >
                  {/* Línea de doblez superior (borde real donde se dobla la cartulina física) */}
                  <div
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      right: 0,
                      height: "10px",
                      background:
                        "linear-gradient(to bottom, rgba(87, 83, 78, 0.16), transparent)",
                      pointerEvents: "none",
                    }}
                  />

                  {/* LOGO REAL DE TINKAY IMPRESO SOBRE CARTULINA KRAFT (mix-blend-mode: multiply) */}
                  {!esMargaritas ? (
                    <div
                      style={{
                        width: "76%",
                        maxWidth: "240px",
                        aspectRatio: "16 / 8.8",
                        overflow: "hidden",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        position: "relative",
                      }}
                    >
                      <img
                        src="/img/logo/tinkay-logo.jpg"
                        alt="Tinkay Flores y Eventos"
                        draggable={false}
                        style={{
                          width: "100%",
                          maxWidth: "100%",
                          maxHeight: "100%",
                          height: "auto",
                          objectFit: "contain",
                          mixBlendMode: "multiply",
                          filter: "contrast(1.38) brightness(1.05)",
                          userSelect: "none",
                          pointerEvents: "none",
                        }}
                      />
                    </div>
                  ) : (
                    <div style={{ textAlign: "center", color: "var(--ct-292524, #292524)" }}>
                      <div
                        style={{
                          fontFamily: "'Playfair Display', Georgia, serif",
                          fontSize: "2rem",
                          fontWeight: 700,
                          letterSpacing: "0.04em",
                          lineHeight: 1.1,
                        }}
                      >
                        Margaritas
                      </div>
                      <div
                        style={{
                          fontSize: "0.66rem",
                          letterSpacing: "0.28em",
                          textTransform: "uppercase",
                          marginTop: "6px",
                          color: "var(--ct-57534e, #57534E)",
                          fontWeight: 600,
                        }}
                      >
                        FLORISTERÍA
                      </div>
                    </div>
                  )}

                  {mostrarDestinatario && (
                    <div
                      style={{
                        marginTop: "4px",
                        fontFamily: "'Playfair Display', Georgia, serif",
                        fontSize: "0.94rem",
                        fontStyle: "italic",
                        color: "var(--ct-44403c, #44403C)",
                        letterSpacing: "0.02em",
                      }}
                    >
                      Para:{" "}
                      <strong style={{ fontStyle: "normal", color: "var(--ct-1c1917, #1C1917)" }}>
                        {datosIniciales.destinatario}
                      </strong>
                    </div>
                  )}

                  {disenoNorm.remitentePortada.trim() && (
                    <div
                      style={{
                        marginTop: "2px",
                        fontFamily: "'Playfair Display', Georgia, serif",
                        fontSize: "0.8rem",
                        fontStyle: "italic",
                        color: "var(--ct-57534e, #57534E)",
                        letterSpacing: "0.02em",
                      }}
                    >
                      De: {disenoNorm.remitentePortada.trim()}
                    </div>
                  )}

                  {/* Invitación sutil en la parte inferior de la portada real (aparece tras el giro de entrada) */}
                  <div
                    style={{
                      position: "absolute",
                      bottom: "13px",
                      padding: "5px 14px",
                      borderRadius: "999px",
                      backgroundColor: "rgba(28, 25, 23, 0.08)",
                      border: "1px solid var(--cb-44403c-a160, rgba(68, 64, 60, 0.16))",
                      color: "#292524",
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      opacity: entradaCompleta ? 1 : 0,
                      transform: entradaCompleta ? "translateY(0px)" : "translateY(6px)",
                      transition: "opacity 0.7s ease, transform 0.7s ease",
                      animation: entradaCompleta
                        ? "ecoPulsoSuaveTarjeta 2.4s ease-in-out infinite"
                        : "none",
                    }}
                  >
                    <Sparkles size={12} />
                    <span>Toca para abrir tu tarjeta</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CONTROLES POST-APERTURA: AUDIO SUTIL + LYRICS + DOBLAR TARJETA */}
          <div
            style={{
              width: "100%",
              maxWidth: "366px",
              maxHeight: abierta ? "340px" : "0px",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "12px",
              opacity: abierta ? 1 : 0,
              transform: abierta ? "translateY(0px)" : "translateY(10px)",
              pointerEvents: abierta ? "auto" : "none",
              transition:
                "max-height 1.35s cubic-bezier(0.25, 0.9, 0.3, 1), opacity 0.9s ease 0.65s, transform 0.9s ease 0.65s",
            }}
          >
            {/* CONTROL SUTIL DE AUDIO SOLO EN DEDICATORIA CON CANCIÓN */}
            {tieneCancion && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "10px",
                  backgroundColor: "var(--cf-f5efe6-a070, rgba(245, 239, 230, 0.07))",
                  border: "1px solid var(--cb-f5efe6-a140, rgba(245, 239, 230, 0.14))",
                  backdropFilter: "blur(8px)",
                  padding: "5px 13px 5px 6px",
                  borderRadius: "999px",
                }}
              >
                <button
                  type="button"
                  onClick={handleToggleReproduccion}
                  title={reproduciendo ? "Pausar melodía" : "Reproducir melodía"}
                  aria-label={reproduciendo ? "Pausar" : "Reproducir"}
                  style={{
                    border: "none",
                    background: "var(--cf-f5efe6-a900, rgba(245, 239, 230, 0.9))",
                    color: "var(--ct-0f172a, #0F172A)",
                    width: "26px",
                    height: "26px",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  {reproduciendo ? <Pause size={12} /> : <Play size={12} />}
                </button>

                <span
                  style={{
                    fontSize: "0.73rem",
                    fontWeight: 500,
                    letterSpacing: "0.02em",
                    color: "rgba(245, 239, 230, 0.84)",
                    maxWidth: "200px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {datosIniciales.musicaTitulo || "Melodía de fondo"}
                </span>

                <button
                  type="button"
                  onClick={handleToggleSilencio}
                  title={silenciado ? "Activar sonido (15%)" : "Silenciar"}
                  aria-label={silenciado ? "Activar sonido" : "Silenciar"}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: "rgba(245, 239, 230, 0.65)",
                    cursor: "pointer",
                    padding: "2px",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  {silenciado ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>
              </div>
            )}

            {/* PARTE INFERIOR: LYRIC EDITORIAL SOBRIO Y ELEGANTE (SIN CAJA PESADA NI SCROLLBAR) */}
            {tieneCancion && lyricsList.length > 0 && (
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 6px 2px 6px",
                  boxSizing: "border-box",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: "64px",
                    height: "1px",
                    background:
                      "linear-gradient(to right, transparent, var(--cf-e2d9ca-a400, rgba(226, 217, 202, 0.4)), transparent)",
                  }}
                />
                <div
                  ref={contenedorLyricsRef}
                  className="eco-lyrics-sobrio"
                  style={{
                    width: "100%",
                    maxHeight: "126px",
                    overflowY: "auto",
                    scrollbarWidth: "none",
                    msOverflowStyle: "none",
                    display: "flex",
                    flexDirection: "column",
                    gap: "9px",
                    padding: "24px 8px",
                    boxSizing: "border-box",
                    scrollBehavior: "smooth",
                    maskImage:
                      "linear-gradient(to bottom, transparent 0%, #000000 24%, #000000 76%, transparent 100%)",
                    WebkitMaskImage:
                      "linear-gradient(to bottom, transparent 0%, #000000 24%, #000000 76%, transparent 100%)",
                  }}
                >
                  {lyricsList.map((linea, idx) => {
                    const indiceEfectivo =
                      lineaActivaIndex >= 0 ? lineaActivaIndex : reproduciendo ? 0 : -1;
                    const esActiva = idx === indiceEfectivo;
                    const distancia =
                      indiceEfectivo >= 0 ? Math.abs(idx - indiceEfectivo) : 2;
                    return (
                      <p
                        key={idx}
                        style={{
                          margin: 0,
                          fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
                          fontStyle: esActiva ? "italic" : "normal",
                          fontSize: esActiva ? "1.02rem" : "0.84rem",
                          fontWeight: esActiva ? 500 : 400,
                          letterSpacing: esActiva ? "0.015em" : "0.01em",
                          lineHeight: 1.45,
                          color: esActiva
                            ? "#F5EFE6"
                            : distancia === 1
                              ? "rgba(245, 239, 230, 0.45)"
                              : "rgba(245, 239, 230, 0.22)",
                          textShadow: esActiva
                            ? "0 1px 14px rgba(245, 239, 230, 0.22)"
                            : "none",
                          transform: esActiva ? "scale(1.02)" : "scale(1)",
                          transition: "all 0.42s cubic-bezier(0.22, 1, 0.36, 1)",
                          textAlign: "center",
                        }}
                      >
                        {linea.texto}
                      </p>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Pie discreto con opción para volver a doblar la tarjeta */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <button
                type="button"
                onClick={handleDoblarTarjeta}
                title="Cerrar y volver a doblar el díptico"
                aria-label="Doblar tarjeta"
                style={{
                  border: "1px solid var(--cb-ffffff-a160, rgba(255,255,255,0.16))",
                  background: "rgba(255,255,255,0.06)",
                  color: "rgba(255,255,255,0.7)",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  fontSize: "0.68rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <RotateCcw size={11} />
                <span>Doblar tarjeta</span>
              </button>
              <span style={{ fontSize: "0.7rem", color: "rgba(255,255,255,0.38)", letterSpacing: "0.5px" }}>
                {nombreMarca}
              </span>
            </div>
          </div>

          {accionesInferiores && (
            <div
              style={{
                width: "100%",
                maxWidth: "380px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "10px",
                marginTop: abierta ? "4px" : "-72px",
                position: "relative",
                zIndex: 5,
                transition: "margin-top 1.65s cubic-bezier(0.25, 0.9, 0.3, 1)",
              }}
            >
              {accionesInferiores}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
