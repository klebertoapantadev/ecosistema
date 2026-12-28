"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Camera,
  Check,
  CheckCheck,
  ChevronLeft,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  Share2,
  ShieldCheck,
  StickyNote,
  Store,
  Trash2,
  User,
  UserCheck,
  X,
  Zap,
} from "lucide-react";
import {
  eliminarRespuestaRapidaOmnicanalAction,
  guardarRespuestaRapidaOmnicanalAction,
} from "../acciones-omnicanal";
import { obtenerConfiguracionTiendaCheckoutAction } from "../acciones-tienda-checkout";
import {
  URL_LINK_UNICO_PAGO_PLUX_TINKAY_DEFECTO,
  construirMensajeComoPagarConBotonesChat,
  construirMensajeConfianzaChat,
  construirMensajeDatosPagoChat,
  construirMensajeLinkUnicoPagoChat,
  construirMensajeTarjetaCondolenciasChat,
  construirMensajeTarjetaDedicatoriaChat,
  construirMensajeTarjetaVirtualChat,
  construirUrlGuiaLinkUnicoPago,
  crearConfiguracionTiendaCheckoutPorDefecto,
  esLinkUnicoPagoTarjetaActivo,
  type ConfiguracionTiendaCheckout,
} from "../configuracion-tienda-checkout";
import {
  RESPUESTAS_RAPIDAS_POR_DEFECTO,
  construirUrlCatalogoFiltradaPorConsulta,
  extraerBotonesInteractivosMensaje,
  extraerSegmentosMultimediaMensaje,
  filtrarRespuestasRapidasOmnicanal,
  formatearEtiquetaEnlaceVisible,
  interpolarRespuestaRapida,
  buscarRespuestaRapidaDatosPago,
  construirMensajeDatosPagoDesdeRespuestaRapida,
  obtenerUsoSistemaRespuestaRapida,
  type CategoriaRespuestaRapidaConfig,
  type MiembroEquipoOmnicanal,
  type RespuestaRapidaOmnicanal,
} from "../omnicanal";
import {
  ModalSelectorCatalogoChat,
  type SeleccionProductoCatalogoChat,
} from "./ModalSelectorCatalogoChat";

type VisibilidadSimulada = "EQUIPO" | "SOLO_TITULAR" | "SOLO_ADMIN";

interface MensajePracticaAsesor {
  id: string;
  rol: "cliente" | "asesor" | "nota" | "sistema";
  texto: string;
  creadoEn: string;
  imagenUrl?: string | null;
  documento?: { nombre: string; tamanoKb: number } | null;
  botonUrl?: { texto: string; url: string } | null;
  etiquetaOrigen?: string | null;
}

export interface PropsSimuladorAsesorPanel {
  negocio: string;
  compacto?: boolean;
  respuestasRapidas?: RespuestaRapidaOmnicanal[];
  categoriasRespuestas?: Array<
    CategoriaRespuestaRapidaConfig & {
      conteoRespuestas?: number;
      conteoHerramientas?: number;
      total?: number;
    }
  >;
  equipo?: MiembroEquipoOmnicanal[];
  usuarioActualNombre?: string | null;
  esAdmin?: boolean;
  onRespuestasRapidasCambiadas?: (actualizadas: RespuestaRapidaOmnicanal[]) => void;
}

const HERRAMIENTAS_SISTEMA_SIMULADOR = [
  {
    clave: "LINK_PAGO" as const,
    atajo: "/LinkPago",
    categoria: "Cobro",
    titulo: "Generar Link de Pago (Tarjeta / DeUna)",
    descripcion: "Abre el simulador de Link de Pago (Link Único editable o Checkout).",
    aliases: ["/linkpago", "/link", "/pago", "/tarjeta", "/plux", "/cobro"],
  },
  {
    clave: "COMO_PAGAR" as const,
    atajo: "/ComoPagar",
    categoria: "Cobro",
    titulo: "Opciones de Pago (Botones Transferencia / Tarjeta)",
    descripcion: "Inserta la respuesta con botones interactivos Transferencia / Tarjeta.",
    aliases: ["/comopagar", "/formaspago", "/formapago", "/como"],
  },
  {
    clave: "DATOS_PAGO" as const,
    atajo: "/DatosPago",
    categoria: "Cobro",
    titulo: "Datos de Pago (DeUna + Bancos + Tarjeta)",
    descripcion: "Carga tus cuentas bancarias reales y adjunta el QR DeUna configurado.",
    aliases: ["/datospago", "/datos", "/deuna", "/banco", "/cuentas", "/transferencia"],
  },
  {
    clave: "CONFIANZA" as const,
    atajo: "/Confianza",
    categoria: "Testimonios",
    titulo: "Testimonios de Nuestros Clientes",
    descripcion: "Envía mensaje de confianza con botón clickeable hacia testimonios.",
    aliases: ["/confianza", "/testimonios", "/clientes", "/resenas", "/reseñas"],
  },
  {
    clave: "LINK_TARJETA" as const,
    atajo: "/LinkTarjeta",
    categoria: "Tarjeta y Entrega",
    titulo: "Generar Link Editable de Tarjeta (Pedido del chat)",
    descripcion: "Enlace /tarjeta-editar para que el cliente escriba o edite su tarjeta.",
    aliases: ["/linktarjeta", "/tarjetaeditar", "/editartarjeta", "/llenartarjeta", "/tarjeta"],
  },
  {
    clave: "TARJETA_DEDICATORIA" as const,
    atajo: "/TarjetaDedicatoria",
    categoria: "Tarjeta y Entrega",
    titulo: "Ejemplo Animado · Tarjeta Dedicatoria",
    descripcion: "Enlace animado real de muestra para tarjeta de dedicatoria.",
    aliases: ["/tarjetadedicatoria", "/dedicatoria", "/tarjeta"],
  },
  {
    clave: "TARJETA_VIRTUAL" as const,
    atajo: "/TarjetaVirtual",
    categoria: "Tarjeta y Entrega",
    titulo: "Ejemplo Animado · Tarjeta Virtual (Audio + Letra)",
    descripcion: "Enlace animado real de tarjeta virtual con música y letra.",
    aliases: ["/tarjetavirtual", "/virtual", "/musica", "/audio", "/tarjeta"],
  },
  {
    clave: "TARJETA_CONDOLENCIAS" as const,
    atajo: "/TarjetaCondolencias",
    categoria: "Tarjeta y Entrega",
    titulo: "Ejemplo Animado · Tarjeta Condolencias",
    descripcion: "Enlace animado real de muestra para tarjeta de condolencias.",
    aliases: ["/tarjetacondolencias", "/condolencias"],
  },
] as const;

type ClaveHerramientaSim = (typeof HERRAMIENTAS_SISTEMA_SIMULADOR)[number]["clave"];

const REGEX_URL_TEXTO = /(https?:\/\/[^\s<>"']+)/gi;

function renderizarTextoConEnlacesClickeables(texto: string, esFondoOscuro = false) {
  const partes = texto.split(REGEX_URL_TEXTO);
  return partes.map((parte, i) => {
    if (/^https?:\/\//i.test(parte)) {
      const enlace = formatearEtiquetaEnlaceVisible(parte);
      return (
        <React.Fragment key={i}>
          <a
            href={enlace.href}
            target="_blank"
            rel="noopener noreferrer"
            title={`Abrir enlace en nueva pestaña: ${enlace.href}`}
            style={{
              color: esFondoOscuro ? "#BBF7D0" : "#1565C0",
              textDecoration: "underline",
              fontWeight: 700,
              wordBreak: "break-all",
            }}
          >
            🔗 {enlace.etiqueta}
          </a>
          {enlace.sufijo}
        </React.Fragment>
      );
    }
    return <React.Fragment key={i}>{parte}</React.Fragment>;
  });
}

function crearMensajesInicialesPractica(nombreCliente: string): MensajePracticaAsesor[] {
  return [
    {
      id: "prac-sys-0",
      rol: "sistema",
      texto:
        "Entorno seguro de práctica: ningún mensaje, link o archivo se envía a clientes reales ni modifica pedidos.",
      creadoEn: new Date().toISOString(),
    },
    {
      id: "prac-cli-1",
      rol: "cliente",
      texto: `Hola, soy ${nombreCliente}. Quisiera ver opciones de arreglos, ejemplos de tarjeta y cómo puedo pagar 😊`,
      creadoEn: new Date().toISOString(),
    },
  ];
}

export function SimuladorAsesorPanel({
  negocio,
  compacto = false,
  respuestasRapidas,
  categoriasRespuestas,
  equipo = [],
  usuarioActualNombre = "Asesor Prueba",
  esAdmin = true,
  onRespuestasRapidasCambiadas,
}: PropsSimuladorAsesorPanel) {
  const negNorm = negocio.trim().toLowerCase();
  const [nombreCliente, setNombreCliente] = useState<string>("María Gómez");
  const [productoDemo, setProductoDemo] = useState<string>("Bouquet Coreano (M)");
  const [totalDemoTxt, setTotalDemoTxt] = useState<string>("32.00");
  const [sectorDemo, setSectorDemo] = useState<string>("La Carolina / Norte");

  const [mensajes, setMensajes] = useState<MensajePracticaAsesor[]>(() =>
    crearMensajesInicialesPractica("María Gómez")
  );
  const [textoCompositor, setTextoCompositor] = useState<string>("");
  const [modoNotaInterna, setModoNotaInterna] = useState<boolean>(false);
  const [imagenAdjuntaUrl, setImagenAdjuntaUrl] = useState<string | null>(null);
  const [documentoAdjunto, setDocumentoAdjunto] = useState<{
    nombre: string;
    tamanoKb: number;
  } | null>(null);
  const [botonUrlAdjunto, setBotonUrlAdjunto] = useState<{
    texto: string;
    url: string;
  } | null>(null);

  const [mostrarMenuOpciones, setMostrarMenuOpciones] = useState<boolean>(false);
  const [vistaMenuOpciones, setVistaMenuOpciones] = useState<
    "principal" | "asignar" | "privacidad"
  >("principal");
  const [mostrarMenuRespuestas, setMostrarMenuRespuestas] = useState<boolean>(false);
  const [filtroCategoriaChat, setFiltroCategoriaChat] = useState<string>("TODAS");
  const [busquedaRespuestasSim, setBusquedaRespuestasSim] = useState<string>("");
  const [ordenUsoRespuestas, setOrdenUsoRespuestas] = useState<
    "mas_usadas" | "alfabetico" | "sin_uso"
  >("mas_usadas");

  // Lista local sincronizada de respuestas rápidas para crear/editar/eliminar desde el simulador
  const [listaRespuestas, setListaRespuestas] = useState<RespuestaRapidaOmnicanal[]>(() =>
    Array.isArray(respuestasRapidas) && respuestasRapidas.length > 0
      ? respuestasRapidas
      : [...RESPUESTAS_RAPIDAS_POR_DEFECTO]
  );
  useEffect(() => {
    if (Array.isArray(respuestasRapidas) && respuestasRapidas.length > 0) {
      setListaRespuestas(respuestasRapidas);
    }
  }, [respuestasRapidas]);

  // Modal Crear / Editar respuesta rápida
  const [modalFormRespuestaAbierto, setModalFormRespuestaAbierto] = useState<boolean>(false);
  const [guardandoRespuesta, setGuardandoRespuesta] = useState<boolean>(false);
  const [errorFormRespuesta, setErrorFormRespuesta] = useState<string | null>(null);
  const [formRespuesta, setFormRespuesta] = useState<{
    id: string | null;
    atajo: string;
    titulo: string;
    categoria: string;
    contenido: string;
    botonTexto: string;
    botonUrl: string;
    imagenUrl: string;
  }>({
    id: null,
    atajo: "/",
    titulo: "",
    categoria: "Ventas",
    contenido: "",
    botonTexto: "",
    botonUrl: "",
    imagenUrl: "",
  });

  // Modal Eliminar respuesta rápida
  const [respuestaAEliminar, setRespuestaAEliminar] =
    useState<RespuestaRapidaOmnicanal | null>(null);
  const [eliminandoRespuesta, setEliminandoRespuesta] = useState<boolean>(false);

  // Estado simulado de la conversación
  const [visibilidad, setVisibilidad] = useState<VisibilidadSimulada>("EQUIPO");
  const [asesorAsignado, setAsesorAsignado] = useState<string>(
    usuarioActualNombre || "Asesor Prueba"
  );
  const [modalCatalogoAbierto, setModalCatalogoAbierto] = useState<boolean>(false);
  const [modalLinkPagoAbierto, setModalLinkPagoAbierto] = useState<boolean>(false);
  const [modalConfirmEliminarAbierto, setModalConfirmEliminarAbierto] =
    useState<boolean>(false);
  const [modalSimularClienteAbierto, setModalSimularClienteAbierto] = useState<boolean>(false);
  const [textoClienteSimulado, setTextoClienteSimulado] = useState<string>("");

  // Configuración real de checkout para /DatosPago y /LinkPago
  const [configCheckout, setConfigCheckout] = useState<ConfiguracionTiendaCheckout | null>(
    null
  );
  const [cargandoDatosPago, setCargandoDatosPago] = useState<boolean>(false);
  const [montoLinkPagoTxt, setMontoLinkPagoTxt] = useState<string>("32.00");
  const [tipoLinkPagoSim, setTipoLinkPagoSim] = useState<"LINK_UNICO" | "CHECKOUT_DEMO">(
    "LINK_UNICO"
  );
  const [avisoToast, setAvisoToast] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inputImagenRef = useRef<HTMLInputElement | null>(null);
  const inputCamaraRef = useRef<HTMLInputElement | null>(null);
  const inputDocumentoRef = useRef<HTMLInputElement | null>(null);

  const origenPublico = useMemo(() => {
    if (
      typeof window !== "undefined" &&
      window.location?.origin &&
      !/localhost|127\.0\.0\.1/i.test(window.location.origin)
    ) {
      return window.location.origin.replace(/\/+$/, "");
    }
    return negNorm === "tinkay"
      ? "https://www.tinkay.net"
      : `https://${negNorm}-web.vercel.app`;
  }, [negNorm]);

  useEffect(() => {
    let cancelado = false;
    obtenerConfiguracionTiendaCheckoutAction(negNorm)
      .then((cfg) => {
        if (!cancelado && cfg) {
          setConfigCheckout(cfg);
          setTipoLinkPagoSim(
            esLinkUnicoPagoTarjetaActivo(cfg) ? "LINK_UNICO" : "CHECKOUT_DEMO"
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [negNorm]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [mensajes]);

  const notificar = (msg: string) => {
    setAvisoToast(msg);
    window.setTimeout(() => setAvisoToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  const respuestasCombinadas = listaRespuestas;

  const resumenUsosRespuestas = useMemo(() => {
    let usadas = 0;
    let totalUsos = 0;
    for (const r of respuestasCombinadas) {
      const u = Number(r.usoConteo ?? 0);
      if (u > 0) {
        usadas += 1;
        totalUsos += u;
      }
    }
    return {
      total: respuestasCombinadas.length,
      usadas,
      sinUso: respuestasCombinadas.length - usadas,
      totalUsos,
    };
  }, [respuestasCombinadas]);

  const categoriasParaSelectorForm = useMemo(() => {
    const set = new Set<string>(["Ventas", "Pagos", "Logística", "Catálogo", "Tarjeta y Entrega", "Álbumes", "General"]);
    if (Array.isArray(categoriasRespuestas)) {
      for (const c of categoriasRespuestas) {
        if (c.nombre?.trim()) set.add(c.nombre.trim());
      }
    }
    for (const r of respuestasCombinadas) {
      if (r.categoria?.trim()) set.add(r.categoria.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [categoriasRespuestas, respuestasCombinadas]);

  const abrirModalCrearRespuesta = () => {
    setErrorFormRespuesta(null);
    setFormRespuesta({
      id: null,
      atajo: "/",
      titulo: "",
      categoria:
        filtroCategoriaChat !== "TODAS" && filtroCategoriaChat !== "Cobro"
          ? filtroCategoriaChat
          : "Ventas",
      contenido: "",
      botonTexto: "",
      botonUrl: "",
      imagenUrl: "",
    });
    setModalFormRespuestaAbierto(true);
  };

  const abrirModalEditarRespuesta = (r: RespuestaRapidaOmnicanal) => {
    setErrorFormRespuesta(null);
    setFormRespuesta({
      id: r.id.startsWith("rrp-") ? null : r.id,
      atajo: r.atajo.startsWith("/") ? r.atajo : `/${r.atajo}`,
      titulo: r.titulo || "",
      categoria: r.categoria || "Ventas",
      contenido: r.contenido || "",
      botonTexto: r.botonTexto || "",
      botonUrl: r.botonUrl || "",
      imagenUrl: r.imagenUrl || "",
    });
    setModalFormRespuestaAbierto(true);
  };

  const handleGuardarRespuestaRapidaSim = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const atajoLimpio = formRespuesta.atajo.trim();
    const contenidoLimpio = formRespuesta.contenido.trim();
    if (!atajoLimpio || atajoLimpio === "/") {
      setErrorFormRespuesta("Escribe un atajo válido (ej. /envio).");
      return;
    }
    if (!contenidoLimpio) {
      setErrorFormRespuesta("Escribe el texto de la respuesta rápida.");
      return;
    }
    setGuardandoRespuesta(true);
    setErrorFormRespuesta(null);
    try {
      const res = await guardarRespuestaRapidaOmnicanalAction({
        negocio: negNorm,
        id: formRespuesta.id,
        atajo: atajoLimpio.startsWith("/") ? atajoLimpio : `/${atajoLimpio}`,
        titulo: formRespuesta.titulo.trim() || atajoLimpio,
        categoria: formRespuesta.categoria.trim() || "Ventas",
        contenido: contenidoLimpio,
        botonTexto: formRespuesta.botonTexto.trim() || null,
        botonUrl: formRespuesta.botonUrl.trim() || null,
        imagenUrl: formRespuesta.imagenUrl.trim() || null,
      });
      if (!res.ok) {
        setErrorFormRespuesta(res.error || "No se pudo guardar la respuesta rápida.");
        return;
      }
      const guardada = res.respuesta;
      const claveAtajo = guardada.atajo.trim().toLowerCase().replace(/^\/+/, "");
      const siguiente = (() => {
        const existe = listaRespuestas.some(
          (r) =>
            r.id === guardada.id ||
            r.atajo.trim().toLowerCase().replace(/^\/+/, "") === claveAtajo
        );
        if (existe) {
          return listaRespuestas.map((r) =>
            r.id === guardada.id ||
            r.atajo.trim().toLowerCase().replace(/^\/+/, "") === claveAtajo
              ? { ...r, ...guardada, usoConteo: guardada.usoConteo ?? r.usoConteo ?? 0 }
              : r
          );
        }
        return [guardada, ...listaRespuestas];
      })();
      setListaRespuestas(siguiente);
      onRespuestasRapidasCambiadas?.(siguiente);
      setModalFormRespuestaAbierto(false);
      notificar(
        formRespuesta.id
          ? `Respuesta ${guardada.atajo} actualizada.`
          : `Respuesta ${guardada.atajo} creada.`
      );
    } finally {
      setGuardandoRespuesta(false);
    }
  };

  const handleConfirmarEliminarRespuestaSim = async () => {
    if (!respuestaAEliminar) return;
    setEliminandoRespuesta(true);
    try {
      const res = await eliminarRespuestaRapidaOmnicanalAction(negNorm, respuestaAEliminar.id);
      if (!res.ok) {
        notificar(`Error: ${res.error}`);
        return;
      }
      const siguiente = listaRespuestas.filter((r) => r.id !== respuestaAEliminar.id);
      setListaRespuestas(siguiente);
      onRespuestasRapidasCambiadas?.(siguiente);
      notificar(`Respuesta ${respuestaAEliminar.atajo} eliminada.`);
      setRespuestaAEliminar(null);
    } finally {
      setEliminandoRespuesta(false);
    }
  };

  const categoriasVisibles = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const h of HERRAMIENTAS_SISTEMA_SIMULADOR) {
      mapa.set(h.categoria, (mapa.get(h.categoria) ?? 0) + 1);
    }
    for (const r of respuestasCombinadas) {
      const c = (r.categoria || "General").trim() || "General";
      mapa.set(c, (mapa.get(c) ?? 0) + 1);
    }
    if (Array.isArray(categoriasRespuestas) && categoriasRespuestas.length > 0) {
      return categoriasRespuestas
        .filter((c) => c.mostrarEnChat !== false)
        .map((c) => ({
          nombre: c.nombre,
          total: mapa.get(c.nombre) ?? c.total ?? 0,
        }))
        .filter((c) => c.total > 0);
    }
    return Array.from(mapa.entries())
      .map(([nombre, total]) => ({ nombre, total }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [respuestasCombinadas, categoriasRespuestas]);

  const totalDemoNum = useMemo(() => {
    const n = Number(totalDemoTxt.replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [totalDemoTxt]);

  const mostrarPopoverSlash = mostrarMenuRespuestas || textoCompositor.startsWith("/");
  const filtroSlashTexto = textoCompositor.startsWith("/")
    ? textoCompositor.slice(1).trim()
    : busquedaRespuestasSim.trim();

  const herramientasFiltradas = useMemo(() => {
    if (ordenUsoRespuestas === "sin_uso") return [];
    const q = filtroSlashTexto.toLowerCase();
    return HERRAMIENTAS_SISTEMA_SIMULADOR.filter((h) => {
      if (
        filtroCategoriaChat !== "TODAS" &&
        h.categoria.toLowerCase() !== filtroCategoriaChat.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        h.atajo.toLowerCase().includes(q) ||
        h.titulo.toLowerCase().includes(q) ||
        h.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [filtroSlashTexto, filtroCategoriaChat, ordenUsoRespuestas]);

  const respuestasFiltradas = useMemo(() => {
    const porTexto = filtrarRespuestasRapidasOmnicanal(respuestasCombinadas, filtroSlashTexto);
    const porCategoria =
      filtroCategoriaChat === "TODAS"
        ? porTexto
        : porTexto.filter(
            (r) =>
              ((r.categoria || "General").trim() || "General").toLowerCase() ===
              filtroCategoriaChat.toLowerCase()
          );
    const filtradasUso =
      ordenUsoRespuestas === "sin_uso"
        ? porCategoria.filter((r) => Number(r.usoConteo ?? 0) === 0)
        : porCategoria;
    const ordenadas = [...filtradasUso].sort((a, b) => {
      if (ordenUsoRespuestas === "mas_usadas") {
        const diff = Number(b.usoConteo ?? 0) - Number(a.usoConteo ?? 0);
        if (diff !== 0) return diff;
      }
      return a.atajo.localeCompare(b.atajo, "es");
    });
    return ordenadas;
  }, [respuestasCombinadas, filtroSlashTexto, filtroCategoriaChat, ordenUsoRespuestas]);

  const agregarEventoSistema = (texto: string) => {
    setMensajes((prev) => [
      ...prev,
      {
        id: `prac-sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rol: "sistema",
        texto,
        creadoEn: new Date().toISOString(),
      },
    ]);
  };

  const reiniciarPractica = () => {
    setMensajes(crearMensajesInicialesPractica(nombreCliente.trim() || "María Gómez"));
    setTextoCompositor("");
    setModoNotaInterna(false);
    setImagenAdjuntaUrl(null);
    setDocumentoAdjunto(null);
    setBotonUrlAdjunto(null);
    setMostrarMenuOpciones(false);
    setMostrarMenuRespuestas(false);
    setVisibilidad("EQUIPO");
    setAsesorAsignado(usuarioActualNombre || "Asesor Prueba");
    notificar("Práctica reiniciada.");
  };

  const enviarMensajePractica = (opciones?: {
    textoForzado?: string;
    imagenForzada?: string | null;
    botonForzado?: { texto: string; url: string } | null;
    etiquetaOrigen?: string | null;
  }) => {
    const txt = (opciones?.textoForzado ?? textoCompositor).trim();
    const img = opciones?.imagenForzada !== undefined ? opciones.imagenForzada : imagenAdjuntaUrl;
    const doc = opciones?.textoForzado !== undefined ? null : documentoAdjunto;
    const btn = opciones?.botonForzado !== undefined ? opciones.botonForzado : botonUrlAdjunto;

    if (!txt && !img && !doc) return;

    const esNota = opciones?.textoForzado === undefined && modoNotaInterna;
    setMensajes((prev) => [
      ...prev,
      {
        id: `prac-msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rol: esNota ? "nota" : "asesor",
        texto: txt,
        creadoEn: new Date().toISOString(),
        imagenUrl: img,
        documento: doc,
        botonUrl: btn,
        etiquetaOrigen: opciones?.etiquetaOrigen || (esNota ? "Nota interna" : null),
      },
    ]);

    if (opciones?.textoForzado === undefined) {
      setTextoCompositor("");
      setImagenAdjuntaUrl(null);
      setDocumentoAdjunto(null);
      setBotonUrlAdjunto(null);
      setModoNotaInterna(false);
    }
    setMostrarMenuRespuestas(false);
    setMostrarMenuOpciones(false);
    setTimeout(() => textareaRef.current?.focus(), 40);
  };

  const simularRespuestaCliente = (texto: string, desdeBoton = false) => {
    const limpio = texto.trim();
    if (!limpio) return;
    setMensajes((prev) => [
      ...prev,
      {
        id: `prac-cli-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rol: "cliente",
        texto: limpio,
        creadoEn: new Date().toISOString(),
        etiquetaOrigen: desdeBoton ? "Botón presionado por cliente" : null,
      },
    ]);
  };

  const aplicarDatosPagoSimulado = async () => {
    setMostrarMenuRespuestas(false);
    setMostrarMenuOpciones(false);
    setModoNotaInterna(false);
    setCargandoDatosPago(true);
    try {
      // Igual que en el chat real: los datos de pago salen de la respuesta rápida /datospago.
      const rrPago = buscarRespuestaRapidaDatosPago(respuestasRapidas);
      if (rrPago) {
        setTextoCompositor(
          construirMensajeDatosPagoDesdeRespuestaRapida(rrPago.contenido, {
            montoTotal: totalDemoNum > 0 ? totalDemoNum : null,
            concepto: productoDemo.trim() || null,
          })
        );
        setDocumentoAdjunto(null);
        setImagenAdjuntaUrl(rrPago.imagenUrl || null);
        setBotonUrlAdjunto(null);
        notificar(`Respuesta rápida ${rrPago.atajo} cargada en el compositor.`);
        setTimeout(() => textareaRef.current?.focus(), 50);
        return;
      }
      let cfg = configCheckout;
      if (!cfg) {
        try {
          cfg = await obtenerConfiguracionTiendaCheckoutAction(negNorm);
          if (cfg) setConfigCheckout(cfg);
        } catch {}
      }
      const cfgEfectiva = cfg ?? crearConfiguracionTiendaCheckoutPorDefecto(negNorm);
      const msg = construirMensajeDatosPagoChat(cfgEfectiva, {
        montoTotal: totalDemoNum > 0 ? totalDemoNum : null,
        concepto: productoDemo.trim() || null,
      });
      setTextoCompositor(msg);
      const qrRaw = cfgEfectiva.transferencia.qrDeunaUrl?.trim() || "";
      if (qrRaw) {
        const qrAbs = /^https?:\/\//i.test(qrRaw)
          ? qrRaw
          : `${origenPublico}${qrRaw.startsWith("/") ? qrRaw : `/${qrRaw}`}`;
        setDocumentoAdjunto(null);
        setImagenAdjuntaUrl(qrAbs);
      }
      setBotonUrlAdjunto(null);
      notificar("Datos de pago y QR cargados en el compositor.");
      setTimeout(() => textareaRef.current?.focus(), 50);
    } finally {
      setCargandoDatosPago(false);
    }
  };

  const aplicarHerramientaSistema = (clave: ClaveHerramientaSim) => {
    setMostrarMenuRespuestas(false);
    setMostrarMenuOpciones(false);
    setModoNotaInterna(false);

    if (clave === "LINK_PAGO") {
      setMontoLinkPagoTxt(totalDemoNum > 0 ? totalDemoNum.toFixed(2) : "32.00");
      setModalLinkPagoAbierto(true);
      return;
    }
    if (clave === "DATOS_PAGO") {
      void aplicarDatosPagoSimulado();
      return;
    }
    if (clave === "COMO_PAGAR") {
      const msg = construirMensajeComoPagarConBotonesChat({
        producto: productoDemo.trim() || null,
        montoTotal: totalDemoNum > 0 ? totalDemoNum : null,
      });
      setTextoCompositor(msg);
      setBotonUrlAdjunto(null);
      setTimeout(() => textareaRef.current?.focus(), 50);
      return;
    }
    if (clave === "CONFIANZA") {
      if (negNorm === "tinkay") {
        setTextoCompositor(
          "😊 Para su tranquilidad, somos una tienda física con años en el mercado.\n\nLe comparto algunos testimonios de nuestros clientes 👇"
        );
        setBotonUrlAdjunto({
          texto: "Nuestros Clientes",
          url: `${origenPublico}/#testimonios`,
        });
      } else {
        setTextoCompositor(construirMensajeConfianzaChat(negNorm, { urlBase: origenPublico }));
        setBotonUrlAdjunto(null);
      }
      setTimeout(() => textareaRef.current?.focus(), 50);
      return;
    }
    if (clave === "LINK_TARJETA") {
      const urlEjemplo = `${origenPublico}/tarjeta-ejemplo/dedicatoria`;
      setTextoCompositor(
        `✨ Puede revisar su pedido y escribir o editar su tarjeta de dedicatoria aquí (editable hasta momentos antes de coordinar la entrega):\n${urlEjemplo}\n\n_(En un chat real este enlace apunta a /tarjeta-editar/[token] único del pedido)_`
      );
      setBotonUrlAdjunto({ texto: "Editar tarjeta", url: urlEjemplo });
      setTimeout(() => textareaRef.current?.focus(), 50);
      return;
    }
    if (clave === "TARJETA_DEDICATORIA") {
      setTextoCompositor(
        construirMensajeTarjetaDedicatoriaChat(negNorm, { urlBase: origenPublico })
      );
      setBotonUrlAdjunto(null);
      setTimeout(() => textareaRef.current?.focus(), 50);
      return;
    }
    if (clave === "TARJETA_VIRTUAL") {
      setTextoCompositor(construirMensajeTarjetaVirtualChat(negNorm, { urlBase: origenPublico }));
      setBotonUrlAdjunto(null);
      setTimeout(() => textareaRef.current?.focus(), 50);
      return;
    }
    if (clave === "TARJETA_CONDOLENCIAS") {
      setTextoCompositor(
        construirMensajeTarjetaCondolenciasChat(negNorm, { urlBase: origenPublico })
      );
      setBotonUrlAdjunto(null);
      setTimeout(() => textareaRef.current?.focus(), 50);
    }
  };

  const seleccionarRespuestaRapida = (r: RespuestaRapidaOmnicanal) => {
    const linkCatalogo = construirUrlCatalogoFiltradaPorConsulta({
      dominioWeb: origenPublico,
      textoCliente: "",
      wref: "WA-SIMDEMO",
    });
    const interpolado = interpolarRespuestaRapida(r.contenido, {
      nombre: nombreCliente,
      asesor: usuarioActualNombre || "Asesor",
      negocio: negNorm === "tinkay" ? "Tinkay Floristería" : negNorm,
      orden: "PED-DEMO-01",
      total: totalDemoNum > 0 ? totalDemoNum : null,
      producto: productoDemo,
      sector: sectorDemo,
      direccion: "Av. Naciones Unidas y Amazonas, Quito",
      ubicacionUrl: "https://www.google.com/maps?q=-0.1807,-78.4847",
      linkDatos: `${origenPublico}/tarjeta-ejemplo/dedicatoria`,
      linkCatalogo,
    });

    setTextoCompositor(interpolado);
    setModoNotaInterna(false);
    setDocumentoAdjunto(null);
    if (r.imagenUrl && /^https?:\/\//i.test(r.imagenUrl)) {
      setImagenAdjuntaUrl(r.imagenUrl);
    } else {
      setImagenAdjuntaUrl(null);
    }
    if (r.botonTexto && r.botonUrl && /^https?:\/\//i.test(r.botonUrl)) {
      setBotonUrlAdjunto({ texto: r.botonTexto, url: r.botonUrl });
    } else {
      setBotonUrlAdjunto(null);
    }
    setMostrarMenuRespuestas(false);
    setTimeout(() => textareaRef.current?.focus(), 50);
  };

  const construirPayloadLinkPagoSimulado = () => {
    const monto = Number(montoLinkPagoTxt.replace(",", "."));
    const montoValido = Number.isFinite(monto) && monto > 0 ? monto : totalDemoNum || 32;
    const urlLinkUnico =
      configCheckout?.linkUnicoPagoTarjeta?.url?.trim() ||
      URL_LINK_UNICO_PAGO_PLUX_TINKAY_DEFECTO;

    if (tipoLinkPagoSim === "LINK_UNICO") {
      return {
        texto: construirMensajeLinkUnicoPagoChat({
          urlLinkUnico,
          montoTotal: montoValido,
          concepto: productoDemo.trim() || "Arreglo floral",
          codigo: "PED-DEMO-01",
        }),
        imagenUrl: construirUrlGuiaLinkUnicoPago(origenPublico, montoValido),
        botonUrl: { texto: `Pagar $${montoValido.toFixed(2)}`, url: urlLinkUnico },
      };
    }

    const urlDemo = `${origenPublico}/#catalogo`;
    return {
      texto: `💳 *Link de Pago Seguro (Simulación)*\n• Pedido: #PED-DEMO-01 — ${productoDemo || "Arreglo floral"}\n• Valor a pagar: *$${montoValido.toFixed(2)} USD*\n\nPuede pagar con tarjeta de crédito/débito o DeUna aquí:\n${urlDemo}\n\n_(En un chat real este enlace apunta a /pagar/[token] único de la orden)_`,
      imagenUrl: null,
      botonUrl: { texto: "Abrir Link de Pago", url: urlDemo },
    };
  };

  const manejarArchivoImagen = (archivo: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDocumentoAdjunto(null);
        setImagenAdjuntaUrl(reader.result);
        notificar(`Imagen lista para enviar: ${archivo.name}`);
      }
    };
    reader.readAsDataURL(archivo);
  };

  const manejarArchivoDocumento = (archivo: File) => {
    setImagenAdjuntaUrl(null);
    setDocumentoAdjunto({
      nombre: archivo.name,
      tamanoKb: Math.max(1, Math.round(archivo.size / 1024)),
    });
    notificar(`Documento adjunto listo: ${archivo.name}`);
  };

  const listaEquipoSim =
    equipo.length > 0
      ? equipo
      : [
          {
            usuarioId: "sim-1",
            nombre: usuarioActualNombre || "Asesor Principal",
            correo: "",
            rol: "ADMIN",
            chatsActivos: 3,
          },
          {
            usuarioId: "sim-2",
            nombre: "Asesora Ventas",
            correo: "",
            rol: "VENTAS",
            chatsActivos: 5,
          },
        ];

  const etiquetaVisibilidad =
    visibilidad === "SOLO_TITULAR"
      ? "Solo yo"
      : visibilidad === "SOLO_ADMIN"
        ? "Solo Admin"
        : "Equipo";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        background: "var(--cf-ffffff, #FFFFFF)",
      }}
    >
      {/* Barra de datos de prueba del cliente (para probar variables {{nombre}}, {{total}}, etc.) */}
      <div
        style={{
          padding: "10px 16px",
          borderBottom: "1px solid var(--cb-efece6, #EFECE6)",
          background: "var(--cf-fcfbf9, #FCFBF9)",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: "10px",
        }}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            padding: "3px 9px",
            borderRadius: "999px",
            background: "#ECFDF3",
            border: "1px solid #BBF7D0",
            color: "#166534",
            fontSize: "0.72rem",
            fontWeight: 700,
          }}
        >
          <ShieldCheck size={13} />
          <span>Modo práctica · Sin envíos reales</span>
        </span>

        <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.74rem", fontWeight: 700, color: "#57524C" }}>
          <span>Cliente:</span>
          <input
            type="text"
            value={nombreCliente}
            onChange={(e) => setNombreCliente(e.target.value)}
            style={{
              width: "115px",
              padding: "4px 8px",
              borderRadius: "7px",
              border: "1px solid var(--cb-d9d4cb, #D9D4CB)",
              fontSize: "0.76rem",
              fontFamily: "inherit",
            }}
          />
        </label>

        <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.74rem", fontWeight: 700, color: "#57524C" }}>
          <span>Producto:</span>
          <input
            type="text"
            value={productoDemo}
            onChange={(e) => setProductoDemo(e.target.value)}
            style={{
              width: "145px",
              padding: "4px 8px",
              borderRadius: "7px",
              border: "1px solid var(--cb-d9d4cb, #D9D4CB)",
              fontSize: "0.76rem",
              fontFamily: "inherit",
            }}
          />
        </label>

        <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.74rem", fontWeight: 700, color: "#57524C" }}>
          <span>Total $:</span>
          <input
            type="text"
            value={totalDemoTxt}
            onChange={(e) => setTotalDemoTxt(e.target.value)}
            style={{
              width: "64px",
              padding: "4px 7px",
              borderRadius: "7px",
              border: "1px solid var(--cb-d9d4cb, #D9D4CB)",
              fontSize: "0.76rem",
              fontFamily: "inherit",
            }}
          />
        </label>

        <label style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.74rem", fontWeight: 700, color: "#57524C" }}>
          <span>Sector:</span>
          <input
            type="text"
            value={sectorDemo}
            onChange={(e) => setSectorDemo(e.target.value)}
            style={{
              width: "125px",
              padding: "4px 8px",
              borderRadius: "7px",
              border: "1px solid var(--cb-d9d4cb, #D9D4CB)",
              fontSize: "0.76rem",
              fontFamily: "inherit",
            }}
          />
        </label>

        <div style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          <span
            style={{
              fontSize: "0.71rem",
              fontWeight: 700,
              padding: "3px 8px",
              borderRadius: "999px",
              background: "#F4F2EE",
              color: "#3A3530",
              border: "1px solid #E6E2DA",
            }}
            title="Asesor asignado en esta práctica"
          >
            👤 {asesorAsignado}
          </span>
          <span
            style={{
              fontSize: "0.71rem",
              fontWeight: 700,
              padding: "3px 8px",
              borderRadius: "999px",
              background: visibilidad === "EQUIPO" ? "#F4F2EE" : "#F3E8FF",
              color: visibilidad === "EQUIPO" ? "#3A3530" : "#6B21A8",
              border: `1px solid ${visibilidad === "EQUIPO" ? "#E6E2DA" : "#D8B4FE"}`,
            }}
            title="Privacidad simulada del chat"
          >
            🔒 {etiquetaVisibilidad}
          </span>
          <button
            type="button"
            onClick={() => setModalSimularClienteAbierto(true)}
            title="Escribir un mensaje simulando que llegó del cliente"
            aria-label="Simular cliente"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "5px 10px",
              borderRadius: "8px",
              border: "1px solid var(--cb-d9d4cb, #D9D4CB)",
              background: "#FFFFFF",
              color: "#1F1C19",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <User size={13} />
            <span>Msg cliente</span>
          </button>
          <button
            type="button"
            onClick={reiniciarPractica}
            title="Limpiar historial y reiniciar el entorno de práctica"
            aria-label="Reiniciar práctica"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "5px 10px",
              borderRadius: "8px",
              border: "1px solid #2F4737",
              background: "#FFFFFF",
              color: "#2F4737",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={13} />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Accesos directos de prueba rápida para asesores */}
      <div
        style={{
          padding: "8px 16px",
          borderBottom: "1px solid var(--cb-efece6, #EFECE6)",
          background: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          flexWrap: "wrap",
        }}
      >
        <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#847D74" }}>
          Probar rápido:
        </span>
        {[
          { lbl: "Respuestas '/'", accion: () => setMostrarMenuRespuestas(true) },
          { lbl: "+ Opciones", accion: () => { setVistaMenuOpciones("principal"); setMostrarMenuOpciones(true); } },
          { lbl: "/LinkPago", accion: () => aplicarHerramientaSistema("LINK_PAGO") },
          { lbl: "/DatosPago", accion: () => aplicarHerramientaSistema("DATOS_PAGO") },
          { lbl: "/ComoPagar", accion: () => aplicarHerramientaSistema("COMO_PAGAR") },
          { lbl: "/Confianza", accion: () => aplicarHerramientaSistema("CONFIANZA") },
          { lbl: "/TarjetaDedicatoria", accion: () => aplicarHerramientaSistema("TARJETA_DEDICATORIA") },
          { lbl: "/TarjetaCondolencias", accion: () => aplicarHerramientaSistema("TARJETA_CONDOLENCIAS") },
          { lbl: "Catálogo", accion: () => setModalCatalogoAbierto(true) },
        ].map((chip) => (
          <button
            key={chip.lbl}
            type="button"
            onClick={chip.accion}
            style={{
              padding: "4px 9px",
              borderRadius: "999px",
              border: "1px solid var(--cb-e2ddd3, #E2DDD3)",
              background: "#FAF8F5",
              color: "#2F4737",
              fontSize: "0.73rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {chip.lbl}
          </button>
        ))}
      </div>

      {avisoToast && (
        <div
          style={{
            padding: "7px 14px",
            background: "#ECFDF3",
            borderBottom: "1px solid #BBF7D0",
            color: "#166534",
            fontSize: "0.77rem",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <span>✓ {avisoToast}</span>
          <button
            type="button"
            onClick={() => setAvisoToast(null)}
            style={{ border: "none", background: "transparent", cursor: "pointer", color: "#166534" }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Lienzo del chat simulado */}
      <div
        ref={scrollRef}
        style={{
          height: compacto ? "360px" : "440px",
          overflowY: "auto",
          padding: "16px",
          background: "#EFEAE2",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        {mensajes.map((m) => {
          if (m.rol === "sistema") {
            return (
              <div key={m.id} style={{ display: "flex", justifyContent: "center" }}>
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 600,
                    color: "#57524C",
                    background: "rgba(255,255,255,0.88)",
                    border: "1px solid #E6E2DA",
                    borderRadius: "999px",
                    padding: "4px 12px",
                    textAlign: "center",
                  }}
                >
                  {m.texto}
                </span>
              </div>
            );
          }

          if (m.rol === "nota") {
            return (
              <div key={m.id} style={{ display: "flex", justifyContent: "flex-end" }}>
                <div
                  style={{
                    maxWidth: "82%",
                    padding: "9px 13px",
                    borderRadius: "12px",
                    background: "#FEF9C3",
                    border: "1px solid #FDE047",
                    color: "#713F12",
                    fontSize: "0.82rem",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "0.7rem", fontWeight: 800 }}>
                    <StickyNote size={12} />
                    <span>Nota interna · {usuarioActualNombre}</span>
                  </div>
                  <div style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                    {renderizarTextoConEnlacesClickeables(m.texto)}
                  </div>
                </div>
              </div>
            );
          }

          const esAsesor = m.rol === "asesor";
          const extraccionBotones = esAsesor
            ? extraerBotonesInteractivosMensaje(m.texto)
            : { textoLimpio: m.texto, botones: [] };
          const segmentos = esAsesor
            ? extraerSegmentosMultimediaMensaje(extraccionBotones.textoLimpio)
            : [];

          return (
            <div
              key={m.id}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: esAsesor ? "flex-end" : "flex-start",
                gap: "4px",
              }}
            >
              <div
                style={{
                  maxWidth: "82%",
                  padding: "10px 13px",
                  borderRadius: esAsesor ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                  background: esAsesor ? "#D9FDD3" : "#FFFFFF",
                  color: "#111B21",
                  border: esAsesor ? "1px solid #C2EBC0" : "1px solid #E6E2DA",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "7px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    fontSize: "0.7rem",
                    fontWeight: 700,
                    color: esAsesor ? "#166534" : "#57524C",
                  }}
                >
                  <span>
                    {esAsesor ? usuarioActualNombre || "Asesor" : nombreCliente}
                    {m.etiquetaOrigen ? ` · ${m.etiquetaOrigen}` : ""}
                  </span>
                </div>

                {m.imagenUrl && (
                  <a
                    href={m.imagenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Abrir imagen en tamaño completo"
                    style={{ display: "inline-block", maxWidth: "250px" }}
                  >
                    <img
                      src={m.imagenUrl}
                      alt="Imagen adjunta en práctica"
                      style={{
                        width: "auto",
                        maxWidth: "250px",
                        maxHeight: "260px",
                        objectFit: "contain",
                        borderRadius: "8px",
                        border: "1px solid rgba(0,0,0,0.08)",
                        background: "#FFFFFF",
                        display: "block",
                      }}
                    />
                  </a>
                )}

                {m.documento && (
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "8px 10px",
                      borderRadius: "9px",
                      background: "rgba(255,255,255,0.85)",
                      border: "1px solid #D5CFC4",
                      fontSize: "0.78rem",
                      fontWeight: 700,
                      color: "#1F1C19",
                    }}
                  >
                    <FileText size={16} color="#2F4737" />
                    <div>
                      <div>{m.documento.nombre}</div>
                      <div style={{ fontSize: "0.69rem", color: "#847D74", fontWeight: 500 }}>
                        Documento adjunto · {m.documento.tamanoKb} KB
                      </div>
                    </div>
                  </div>
                )}

                {esAsesor && segmentos.length > 0 ? (
                  <div
                    style={{
                      fontSize: "0.85rem",
                      lineHeight: 1.5,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    {segmentos.map((seg, i) => {
                      if (seg.tipo === "imagen") {
                        return (
                          <a key={i} href={seg.url} target="_blank" rel="noopener noreferrer">
                            <img
                              src={seg.url}
                              alt={seg.alt || "Imagen"}
                              style={{
                                maxWidth: "240px",
                                maxHeight: "240px",
                                objectFit: "contain",
                                borderRadius: "8px",
                                display: "block",
                              }}
                            />
                          </a>
                        );
                      }
                      if (seg.tipo === "documento") {
                        return (
                          <a
                            key={i}
                            href={seg.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: "#1565C0", fontWeight: 700, textDecoration: "underline" }}
                          >
                            📎 {seg.nombre}
                          </a>
                        );
                      }
                      if (seg.tipo === "texto") {
                        return (
                          <span key={i}>{renderizarTextoConEnlacesClickeables(seg.texto)}</span>
                        );
                      }
                      return null;
                    })}
                  </div>
                ) : (
                  m.texto && (
                    <div style={{ fontSize: "0.85rem", lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                      {renderizarTextoConEnlacesClickeables(m.texto)}
                    </div>
                  )
                )}

                {m.botonUrl && (
                  <a
                    href={m.botonUrl.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Probar link del botón: ${m.botonUrl.url}`}
                    style={{
                      marginTop: "2px",
                      padding: "8px 12px",
                      borderRadius: "9px",
                      border: "1px solid #BBF7D0",
                      background: "#FFFFFF",
                      color: "#008069",
                      fontSize: "0.81rem",
                      fontWeight: 700,
                      textDecoration: "none",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "6px",
                    }}
                  >
                    <ExternalLink size={13} />
                    <span>{m.botonUrl.texto}</span>
                  </a>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "0.66rem",
                    color: "#667781",
                  }}
                >
                  <span>
                    {new Date(m.creadoEn).toLocaleTimeString("es-EC", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  {esAsesor && <CheckCheck size={13} color="#53BDEB" />}
                </div>
              </div>

              {/* Botones interactivos [BOTONES: ...] clickeables para simular respuesta del cliente */}
              {esAsesor && extraccionBotones.botones.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                    width: "min(290px, 82%)",
                  }}
                >
                  {extraccionBotones.botones.map((btnTxt, idxB) => (
                    <button
                      key={`${m.id}-btn-${idxB}`}
                      type="button"
                      onClick={() => simularRespuestaCliente(btnTxt, true)}
                      title={`Simular que el cliente presiona "${btnTxt}"`}
                      style={{
                        width: "100%",
                        padding: "7px 12px",
                        borderRadius: "9px",
                        border: "1px solid #BBF7D0",
                        background: "#FFFFFF",
                        color: "#008069",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "6px",
                      }}
                    >
                      <span>↩</span>
                      <span>{btnTxt}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Zona del compositor con TODAS las opciones '+' y Respuestas Rápidas '/' */}
      <div style={{ position: "relative" }}>
        <input
          ref={inputImagenRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) manejarArchivoImagen(f);
          }}
        />
        <input
          ref={inputCamaraRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) manejarArchivoImagen(f);
          }}
        />
        <input
          ref={inputDocumentoRef}
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,application/pdf"
          style={{ display: "none" }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) manejarArchivoDocumento(f);
          }}
        />

        {/* Popover de Respuestas Rápidas '/' con categorías, CRUD y contador de usos */}
        {mostrarPopoverSlash && (
          <div
            style={{
              position: "absolute",
              bottom: "calc(100% + 6px)",
              left: "12px",
              right: "12px",
              maxHeight: "410px",
              background: "#FFFFFF",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "14px",
              boxShadow: "0 14px 36px rgba(15, 23, 42, 0.16)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              zIndex: 40,
            }}
          >
            {/* Fila 1: Categorías deslizables + Botón "+ Nueva" + Cerrar */}
            <div
              style={{
                padding: "8px 10px",
                borderBottom: "1px solid var(--cb-efece6, #EFECE6)",
                background: "#FAF8F5",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  overflowX: "auto",
                  scrollbarWidth: "none",
                  flex: 1,
                  paddingBottom: "2px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setFiltroCategoriaChat("TODAS")}
                  style={{
                    flexShrink: 0,
                    padding: "4px 10px",
                    borderRadius: "999px",
                    border:
                      filtroCategoriaChat === "TODAS"
                        ? "1px solid #1F1C19"
                        : "1px solid #E2DDD3",
                    background: filtroCategoriaChat === "TODAS" ? "#1F1C19" : "#FFFFFF",
                    color: filtroCategoriaChat === "TODAS" ? "#FFFFFF" : "#3A3530",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Todas
                </button>
                {categoriasVisibles.map((cat) => {
                  const act =
                    filtroCategoriaChat.toLowerCase() === cat.nombre.toLowerCase();
                  return (
                    <button
                      key={cat.nombre}
                      type="button"
                      onClick={() => setFiltroCategoriaChat(cat.nombre)}
                      style={{
                        flexShrink: 0,
                        padding: "4px 10px",
                        borderRadius: "999px",
                        border: act ? "1px solid #2F4737" : "1px solid #E2DDD3",
                        background: act ? "#2F4737" : "#FFFFFF",
                        color: act ? "#FFFFFF" : "#3A3530",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {cat.nombre} ({cat.total})
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={abrirModalCrearRespuesta}
                title="Crear una nueva respuesta rápida"
                aria-label="Nueva respuesta"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 9px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  flexShrink: 0,
                }}
              >
                <Plus size={13} />
                <span>Nueva</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMostrarMenuRespuestas(false);
                  setBusquedaRespuestasSim("");
                  if (textoCompositor.startsWith("/")) setTextoCompositor("");
                }}
                aria-label="Cerrar respuestas rápidas"
                style={{
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  color: "#57524C",
                  flexShrink: 0,
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Fila 2: Buscador + Evaluación de uso (Más usadas / A-Z / Sin uso) + resumen */}
            <div
              style={{
                padding: "7px 10px",
                borderBottom: "1px solid #EFECE6",
                background: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  flex: "1 1 160px",
                  padding: "4px 8px",
                  borderRadius: "8px",
                  border: "1px solid #E2DDD3",
                  background: "#FAF8F5",
                }}
              >
                <Search size={13} color="#847D74" />
                <input
                  type="text"
                  value={busquedaRespuestasSim}
                  onChange={(e) => setBusquedaRespuestasSim(e.target.value)}
                  placeholder="Buscar atajo, título o texto…"
                  style={{
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    fontSize: "0.75rem",
                    width: "100%",
                    color: "#1F1C19",
                    fontFamily: "inherit",
                  }}
                />
              </div>

              <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                {(
                  [
                    { id: "mas_usadas", lbl: "Más usadas" },
                    { id: "alfabetico", lbl: "A–Z" },
                    { id: "sin_uso", lbl: `Sin uso (${resumenUsosRespuestas.sinUso})` },
                  ] as const
                ).map((op) => {
                  const act = ordenUsoRespuestas === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setOrdenUsoRespuestas(op.id)}
                      style={{
                        padding: "3px 8px",
                        borderRadius: "999px",
                        border: act ? "1px solid #2F4737" : "1px solid #E2DDD3",
                        background: act ? "#EAF3ED" : "#FFFFFF",
                        color: act ? "#1F352C" : "#57524C",
                        fontSize: "0.69rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {op.lbl}
                    </button>
                  );
                })}
              </div>

              <span
                title="Usos registrados en chats reales"
                style={{
                  fontSize: "0.69rem",
                  fontWeight: 700,
                  color: "#57524C",
                  background: "#F4F2EE",
                  border: "1px solid #E6E2DA",
                  borderRadius: "999px",
                  padding: "2px 8px",
                  marginLeft: "auto",
                }}
              >
                ⚡ {resumenUsosRespuestas.usadas}/{resumenUsosRespuestas.total} usadas · {resumenUsosRespuestas.totalUsos} usos
              </span>
            </div>

            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                padding: "6px",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              {herramientasFiltradas.map((h) => (
                <button
                  key={h.clave}
                  type="button"
                  onClick={() => aplicarHerramientaSistema(h.clave)}
                  style={{
                    width: "100%",
                    flexShrink: 0,
                    textAlign: "left",
                    padding: "8px 10px",
                    borderRadius: "9px",
                    border: "1px solid #E6E2DA",
                    background: "#F7FAF8",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "2px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ fontSize: "0.79rem", fontWeight: 800, color: "#1F352C" }}>
                      {h.atajo} · {h.titulo}
                    </span>
                    <span
                      style={{
                        fontSize: "0.67rem",
                        fontWeight: 700,
                        padding: "2px 7px",
                        borderRadius: "999px",
                        background: "#EAF3ED",
                        color: "#1F352C",
                      }}
                    >
                      {h.categoria}
                    </span>
                  </div>
                  <span style={{ fontSize: "0.72rem", color: "#57524C" }}>{h.descripcion}</span>
                </button>
              ))}

              {respuestasFiltradas.map((r) => {
                const usos = Number(r.usoConteo ?? 0);
                const usoSistema = obtenerUsoSistemaRespuestaRapida(r.atajo);
                const esPorDefecto = r.id.startsWith("rrp-");
                const puedeEliminar = !usoSistema && !esPorDefecto;

                return (
                  <div
                    key={r.id || r.atajo}
                    style={{
                      display: "flex",
                      alignItems: "stretch",
                      flexShrink: 0,
                      borderRadius: "9px",
                      border: "1px solid #EFECE6",
                      background: "#FFFFFF",
                      overflow: "hidden",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => seleccionarRespuestaRapida(r)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        textAlign: "left",
                        padding: "8px 10px",
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "3px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "6px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span style={{ fontSize: "0.79rem", fontWeight: 700, color: "#1F1C19" }}>
                          /{r.atajo.replace(/^\/+/, "")} · {r.titulo}
                        </span>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "5px", flexWrap: "wrap" }}>
                          <span
                            title="Cantidad de veces que los asesores enviaron esta respuesta en chats reales"
                            style={{
                              fontSize: "0.66rem",
                              fontWeight: 800,
                              padding: "1px 7px",
                              borderRadius: "999px",
                              background: usos > 0 ? "#ECFDF3" : "#F4F2EE",
                              border: `1px solid ${usos > 0 ? "#86EFAC" : "#E2DDD3"}`,
                              color: usos > 0 ? "#166534" : "#847D74",
                            }}
                          >
                            ⚡ {usos} {usos === 1 ? "uso" : "usos"}
                          </span>
                          {Number(r.clicsConteo ?? 0) > 0 && (
                            <span
                              title="Clics recibidos en el enlace de esta respuesta"
                              style={{
                                fontSize: "0.66rem",
                                fontWeight: 700,
                                padding: "1px 6px",
                                borderRadius: "999px",
                                background: "#EFF6FF",
                                border: "1px solid #BFDBFE",
                                color: "#1D4ED8",
                              }}
                            >
                              👆 {r.clicsConteo}
                            </span>
                          )}
                          {usoSistema && (
                            <span
                              title={`Atajo usado por el sistema (${usoSistema}) — editable, no eliminable`}
                              style={{
                                fontSize: "0.65rem",
                                fontWeight: 700,
                                padding: "1px 6px",
                                borderRadius: "999px",
                                background: "#FEF9C3",
                                border: "1px solid #FDE047",
                                color: "#854D0E",
                              }}
                            >
                              🔒 Sistema
                            </span>
                          )}
                          <span
                            style={{
                              fontSize: "0.66rem",
                              fontWeight: 700,
                              padding: "1px 7px",
                              borderRadius: "999px",
                              background: "#F4F2EE",
                              color: "#57524C",
                            }}
                          >
                            {r.categoria || "General"}
                          </span>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          color: "#7A736A",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {r.contenido}
                      </span>
                    </button>

                    {/* Botones Editar / Eliminar respuesta rápida */}
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        borderLeft: "1px solid #F4F2EE",
                        flexShrink: 0,
                      }}
                    >
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          abrirModalEditarRespuesta(r);
                        }}
                        title={`Editar ${r.atajo}`}
                        aria-label={`Editar ${r.atajo}`}
                        style={{
                          height: "100%",
                          padding: "0 9px",
                          border: "none",
                          background: "transparent",
                          color: "#57524C",
                          cursor: "pointer",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Pencil size={13} />
                      </button>
                      {puedeEliminar && (
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setRespuestaAEliminar(r);
                          }}
                          title={`Eliminar ${r.atajo}`}
                          aria-label={`Eliminar ${r.atajo}`}
                          style={{
                            height: "100%",
                            padding: "0 9px",
                            border: "none",
                            borderLeft: "1px solid #F4F2EE",
                            background: "transparent",
                            color: "#991B1B",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {herramientasFiltradas.length === 0 && respuestasFiltradas.length === 0 && (
                <div style={{ padding: "14px", textAlign: "center", fontSize: "0.78rem", color: "#847D74" }}>
                  No se encontraron respuestas rápidas con ese filtro.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Popover "+ Opciones" idéntico al chat real del asesor */}
        {mostrarMenuOpciones && (
          <div
            role="dialog"
            aria-label="Opciones del asesor en simulador"
            style={{
              position: "absolute",
              bottom: "calc(100% + 8px)",
              left: "12px",
              width: "min(336px, calc(100% - 24px))",
              background: "#FFFFFF",
              border: "1px solid var(--cb-e6e2da, #E6E2DA)",
              borderRadius: "16px",
              boxShadow: "0 16px 38px rgba(24, 24, 27, 0.16)",
              padding: "14px",
              zIndex: 45,
            }}
          >
            {vistaMenuOpciones === "privacidad" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={() => setVistaMenuOpciones("principal")}
                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: "2px" }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <strong style={{ fontSize: "0.84rem" }}>Privacidad (Simulada)</strong>
                </div>
                {(
                  [
                    { id: "EQUIPO", titulo: "Equipo (Público)", desc: "Visible para todos los asesores." },
                    { id: "SOLO_TITULAR", titulo: "Solo yo (Personal)", desc: "Solo tú ves esta conversación." },
                    { id: "SOLO_ADMIN", titulo: "Solo Admin", desc: "Visible únicamente para administradores." },
                  ] as const
                ).map((op) => {
                  const act = visibilidad === op.id;
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => {
                        setVisibilidad(op.id);
                        setMostrarMenuOpciones(false);
                        setVistaMenuOpciones("principal");
                        agregarEventoSistema(`🔒 Privacidad cambiada a: ${op.titulo}`);
                        notificar(`Privacidad simulada: ${op.titulo}`);
                      }}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "9px 11px",
                        borderRadius: "10px",
                        border: act ? "1px solid #6B21A8" : "1px solid #E6E2DA",
                        background: act ? "#FAF5FF" : "#FFFFFF",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: "0.8rem", fontWeight: 700 }}>{op.titulo}</div>
                        <div style={{ fontSize: "0.7rem", color: "#7A736A" }}>{op.desc}</div>
                      </div>
                      {act && <Check size={15} color="#6B21A8" />}
                    </button>
                  );
                })}
              </div>
            ) : vistaMenuOpciones === "asignar" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "280px", overflowY: "auto" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={() => setVistaMenuOpciones("principal")}
                    style={{ border: "none", background: "transparent", cursor: "pointer", padding: "2px" }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <strong style={{ fontSize: "0.84rem" }}>Asignar chat (Simulado)</strong>
                </div>
                {listaEquipoSim.map((m) => {
                  const act = asesorAsignado === m.nombre;
                  return (
                    <button
                      key={m.usuarioId}
                      type="button"
                      onClick={() => {
                        setAsesorAsignado(m.nombre);
                        setMostrarMenuOpciones(false);
                        setVistaMenuOpciones("principal");
                        agregarEventoSistema(`👤 Conversación asignada a ${m.nombre}`);
                        notificar(`Asignado a ${m.nombre}`);
                      }}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "8px 11px",
                        borderRadius: "10px",
                        border: act ? "1px solid #1F1C19" : "1px solid #E6E2DA",
                        background: act ? "#F4F2EE" : "#FFFFFF",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <div>
                        <div style={{ fontSize: "0.8rem", fontWeight: 700 }}>{m.nombre}</div>
                        <div style={{ fontSize: "0.69rem", color: "#847D74" }}>
                          {m.rol} · {m.chatsActivos} chats activos
                        </div>
                      </div>
                      {act && <Check size={15} color="#1F1C19" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                  gap: "12px 8px",
                }}
              >
                {[
                  {
                    clave: "nota",
                    etiqueta: modoNotaInterna ? "Modo cliente" : "Nota",
                    icono: <StickyNote size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => {
                      setModoNotaInterna((p) => !p);
                      setMostrarMenuOpciones(false);
                      setTimeout(() => textareaRef.current?.focus(), 40);
                    },
                  },
                  {
                    clave: "documento",
                    etiqueta: "Documento",
                    icono: <FileText size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => {
                      setMostrarMenuOpciones(false);
                      inputDocumentoRef.current?.click();
                    },
                  },
                  {
                    clave: "imagen",
                    etiqueta: "Imagen",
                    icono: <ImagePlus size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => {
                      setMostrarMenuOpciones(false);
                      inputImagenRef.current?.click();
                    },
                  },
                  {
                    clave: "foto",
                    etiqueta: "Foto",
                    icono: <Camera size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => {
                      setMostrarMenuOpciones(false);
                      inputCamaraRef.current?.click();
                    },
                  },
                  {
                    clave: "rapida",
                    etiqueta: "Respuesta '/'",
                    icono: <Zap size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => {
                      setMostrarMenuOpciones(false);
                      setMostrarMenuRespuestas(true);
                    },
                  },
                  {
                    clave: "link_pago",
                    etiqueta: "Link Pago",
                    icono: <Link2 size={19} color="#2F4737" />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => aplicarHerramientaSistema("LINK_PAGO"),
                  },
                  {
                    clave: "datos_pago",
                    etiqueta: "Datos Pago",
                    icono: <Building2 size={19} color="#2F4737" />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => aplicarHerramientaSistema("DATOS_PAGO"),
                  },
                  {
                    clave: "personal",
                    etiqueta: visibilidad === "EQUIPO" ? "Personal" : etiquetaVisibilidad,
                    icono: <Lock size={19} color="#6B21A8" />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => setVistaMenuOpciones("privacidad"),
                  },
                  {
                    clave: "catalogo",
                    etiqueta: "Catálogo",
                    icono: <Store size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => {
                      setMostrarMenuOpciones(false);
                      setModalCatalogoAbierto(true);
                    },
                  },
                  {
                    clave: "asignar",
                    etiqueta: "Asignar",
                    icono: <UserCheck size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => setVistaMenuOpciones("asignar"),
                  },
                  {
                    clave: "compartir",
                    etiqueta: "Compartir",
                    icono: <Share2 size={19} />,
                    esPeligro: false,
                    visible: true,
                    onClick: () => {
                      setMostrarMenuOpciones(false);
                      const linkDemo = `${origenPublico}/panel/conversaciones?vista=simulador_ia`;
                      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                        void navigator.clipboard.writeText(linkDemo);
                      }
                      agregarEventoSistema(
                        `🔗 Chat compartido al Chat del Equipo (simulación). Enlace copiado: ${linkDemo}`
                      );
                      notificar("Compartir simulado + enlace copiado.");
                    },
                  },
                  {
                    clave: "eliminar",
                    etiqueta: "Eliminar",
                    icono: <Trash2 size={19} />,
                    esPeligro: true,
                    visible: esAdmin,
                    onClick: () => {
                      setMostrarMenuOpciones(false);
                      setModalConfirmEliminarAbierto(true);
                    },
                  },
                ]
                  .filter((i) => i.visible)
                  .map((item) => (
                    <button
                      key={item.clave}
                      type="button"
                      onClick={item.onClick}
                      title={item.etiqueta}
                      aria-label={item.etiqueta}
                      style={{
                        border: "none",
                        background: "transparent",
                        color: item.esPeligro ? "#8A2E2E" : "#3A3530",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "5px",
                        padding: "4px 2px",
                        cursor: "pointer",
                      }}
                    >
                      <span
                        style={{
                          width: "48px",
                          height: "44px",
                          borderRadius: "13px",
                          background: item.esPeligro ? "#FAF2F2" : "#F4F2EE",
                          border: item.esPeligro ? "1px solid #E5CACA" : "1px solid #E6E2DA",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {item.icono}
                      </span>
                      <span style={{ fontSize: "0.72rem", fontWeight: 600, textAlign: "center", lineHeight: 1.15 }}>
                        {item.etiqueta}
                      </span>
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Vista previa de adjuntos pendientes (imagen / documento / botón URL) */}
        {(imagenAdjuntaUrl || documentoAdjunto || botonUrlAdjunto) && (
          <div
            style={{
              padding: "8px 14px",
              borderTop: "1px solid #EFECE6",
              background: "#FAF8F5",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            {imagenAdjuntaUrl && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", background: "#FFFFFF", padding: "4px 8px", borderRadius: "9px", border: "1px solid #E6E2DA" }}>
                <img
                  src={imagenAdjuntaUrl}
                  alt="Vista previa adjunta"
                  style={{ width: "36px", height: "36px", objectFit: "cover", borderRadius: "6px" }}
                />
                <span style={{ fontSize: "0.74rem", fontWeight: 600 }}>Imagen adjunta</span>
                <button
                  type="button"
                  onClick={() => setImagenAdjuntaUrl(null)}
                  style={{ border: "none", background: "transparent", cursor: "pointer", color: "#8A2E2E" }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {documentoAdjunto && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "7px", background: "#FFFFFF", padding: "5px 9px", borderRadius: "9px", border: "1px solid #E6E2DA", fontSize: "0.74rem", fontWeight: 600 }}>
                <FileText size={14} color="#2F4737" />
                <span>
                  {documentoAdjunto.nombre} ({documentoAdjunto.tamanoKb} KB)
                </span>
                <button
                  type="button"
                  onClick={() => setDocumentoAdjunto(null)}
                  style={{ border: "none", background: "transparent", cursor: "pointer", color: "#8A2E2E" }}
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {botonUrlAdjunto && (
              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "#ECFDF3", padding: "5px 9px", borderRadius: "9px", border: "1px solid #BBF7D0", fontSize: "0.73rem", fontWeight: 700, color: "#166534" }}>
                <ExternalLink size={13} />
                <span>Botón: {botonUrlAdjunto.texto}</span>
                <button
                  type="button"
                  onClick={() => setBotonUrlAdjunto(null)}
                  style={{ border: "none", background: "transparent", cursor: "pointer", color: "#166534" }}
                >
                  <X size={13} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Compositor del asesor */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enviarMensajePractica();
          }}
          style={{
            padding: "12px 14px",
            borderTop: "1px solid var(--cb-e6e2da, #E6E2DA)",
            background: modoNotaInterna ? "#FEFCE8" : "#FFFFFF",
            display: "flex",
            gap: "8px",
            alignItems: "flex-end",
          }}
        >
          <button
            type="button"
            disabled={cargandoDatosPago}
            onClick={() => {
              setMostrarMenuRespuestas(false);
              setVistaMenuOpciones("principal");
              setMostrarMenuOpciones((p) => !p);
            }}
            title="Opciones del asesor (Nota, Documento, Imagen, Foto, Respuesta '/', Link Pago, Datos Pago, Personal, Catálogo, Asignar, Compartir, Eliminar)"
            aria-label="Opciones"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "9px 12px",
              borderRadius: "10px",
              border: mostrarMenuOpciones ? "1px solid #1F1C19" : "1px solid #D5CFC4",
              background: mostrarMenuOpciones ? "#1F1C19" : "#F8F7F4",
              color: mostrarMenuOpciones ? "#FFFFFF" : "#3A3530",
              fontSize: "0.8rem",
              fontWeight: 700,
              cursor: "pointer",
              minHeight: "42px",
              flexShrink: 0,
            }}
          >
            {cargandoDatosPago ? (
              <Loader2 size={15} style={{ animation: "spin 1s linear infinite" }} />
            ) : mostrarMenuOpciones ? (
              <X size={15} />
            ) : (
              <Plus size={16} />
            )}
            <span className="btn-texto-responsive">Opciones</span>
          </button>

          <textarea
            ref={textareaRef}
            value={textoCompositor}
            onChange={(e) => setTextoCompositor(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                enviarMensajePractica();
              }
            }}
            rows={textoCompositor.split("\n").length >= 2 || textoCompositor.length > 90 ? 4 : 2}
            placeholder={
              modoNotaInterna
                ? "Escribe una Nota Interna (solo visible para el equipo)…"
                : "Mensaje como asesor o escribe '/' para respuestas rápidas…"
            }
            style={{
              flex: 1,
              padding: "9px 12px",
              borderRadius: "10px",
              border: modoNotaInterna ? "1px solid #FACC15" : "1px solid #D9D4CB",
              background: "#FFFFFF",
              fontSize: "0.85rem",
              color: "#1F1C19",
              fontFamily: "inherit",
              resize: "none",
            }}
          />

          <button
            type="submit"
            className="btn-responsive-accion"
            disabled={!textoCompositor.trim() && !imagenAdjuntaUrl && !documentoAdjunto}
            title={modoNotaInterna ? "Guardar nota interna en la práctica" : "Enviar mensaje al chat de práctica"}
            aria-label="Enviar"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "10px 16px",
              borderRadius: "10px",
              border: "none",
              background: modoNotaInterna ? "#CA8A04" : "#2F4737",
              color: "#FFFFFF",
              fontSize: "0.84rem",
              fontWeight: 700,
              cursor:
                !textoCompositor.trim() && !imagenAdjuntaUrl && !documentoAdjunto
                  ? "not-allowed"
                  : "pointer",
              opacity:
                !textoCompositor.trim() && !imagenAdjuntaUrl && !documentoAdjunto ? 0.55 : 1,
              minHeight: "42px",
              flexShrink: 0,
            }}
          >
            <Send size={15} />
            <span className="btn-texto-responsive">{modoNotaInterna ? "Anotar" : "Enviar"}</span>
          </button>
        </form>
      </div>

      {/* Modal REAL de Catálogo para insertar o enviar directo a la práctica */}
      <ModalSelectorCatalogoChat
        abierto={modalCatalogoAbierto}
        negocio={negNorm}
        wref="WA-SIMDEMO"
        onCerrar={() => setModalCatalogoAbierto(false)}
        onInsertarEnCompositor={(sel: SeleccionProductoCatalogoChat) => {
          setModoNotaInterna(false);
          setDocumentoAdjunto(null);
          setImagenAdjuntaUrl(sel.imagenPrincipalUrl);
          setTextoCompositor((prev) =>
            prev.trim() ? `${prev.trim()}\n\n${sel.textoMensaje}` : sel.textoMensaje
          );
          setModalCatalogoAbierto(false);
          notificar(`Producto "${sel.nombreProducto}" insertado en el compositor.`);
        }}
        onEnviarDirecto={(sel: SeleccionProductoCatalogoChat) => {
          enviarMensajePractica({
            textoForzado: sel.textoMensaje,
            imagenForzada: sel.imagenPrincipalUrl,
            etiquetaOrigen: "Catálogo",
          });
          setModalCatalogoAbierto(false);
          notificar(`Producto "${sel.nombreProducto}" enviado al chat de práctica.`);
        }}
      />

      {/* Modal Simulador de Link de Pago (/LinkPago) */}
      {modalLinkPagoAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simulador de Link de Pago"
          onClick={() => setModalLinkPagoAbierto(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9980,
            background: "rgba(15, 23, 42, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#FFFFFF",
              borderRadius: "16px",
              border: "1px solid #E6E2DA",
              boxShadow: "0 24px 48px rgba(15, 23, 42, 0.25)",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <strong style={{ fontSize: "0.95rem", color: "#1F1C19" }}>
                Simular Link de Pago (/LinkPago)
              </strong>
              <button
                type="button"
                onClick={() => setModalLinkPagoAbierto(false)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setTipoLinkPagoSim("LINK_UNICO")}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border:
                    tipoLinkPagoSim === "LINK_UNICO"
                      ? "1.5px solid #2F4737"
                      : "1px solid #D9D4CB",
                  background: tipoLinkPagoSim === "LINK_UNICO" ? "#EAF3ED" : "#FFFFFF",
                  color: "#1F1C19",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Link Único editable
              </button>
              <button
                type="button"
                onClick={() => setTipoLinkPagoSim("CHECKOUT_DEMO")}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border:
                    tipoLinkPagoSim === "CHECKOUT_DEMO"
                      ? "1.5px solid #2F4737"
                      : "1px solid #D9D4CB",
                  background: tipoLinkPagoSim === "CHECKOUT_DEMO" ? "#EAF3ED" : "#FFFFFF",
                  color: "#1F1C19",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Checkout Seguro
              </button>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.78rem", fontWeight: 700 }}>
              <span>Monto a cobrar (USD):</span>
              <input
                type="text"
                value={montoLinkPagoTxt}
                onChange={(e) => setMontoLinkPagoTxt(e.target.value)}
                style={{
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: "1px solid #D9D4CB",
                  fontSize: "0.9rem",
                  fontWeight: 700,
                }}
              />
            </label>

            <div
              style={{
                padding: "10px 12px",
                borderRadius: "10px",
                background: "#FAF8F5",
                border: "1px solid #E6E2DA",
                fontSize: "0.76rem",
                color: "#57524C",
                lineHeight: 1.45,
              }}
            >
              No se crea ninguna orden ni cobro real en base de datos. Podrás hacer clic en el enlace generado y ver la guía animada dentro del chat de práctica.
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => {
                  const p = construirPayloadLinkPagoSimulado();
                  setTextoCompositor(p.texto);
                  setImagenAdjuntaUrl(p.imagenUrl);
                  setBotonUrlAdjunto(p.botonUrl);
                  setModalLinkPagoAbierto(false);
                  notificar("Link de pago insertado en el compositor.");
                }}
                style={{
                  padding: "8px 12px",
                  borderRadius: "9px",
                  border: "1px solid #2F4737",
                  background: "#FFFFFF",
                  color: "#2F4737",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Insertar
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = construirPayloadLinkPagoSimulado();
                  enviarMensajePractica({
                    textoForzado: p.texto,
                    imagenForzada: p.imagenUrl,
                    botonForzado: p.botonUrl,
                    etiquetaOrigen: "Link de Pago",
                  });
                  setModalLinkPagoAbierto(false);
                }}
                style={{
                  padding: "8px 14px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Enviar prueba
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Simular mensaje del cliente */}
      {modalSimularClienteAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Simular mensaje recibido del cliente"
          onClick={() => setModalSimularClienteAbierto(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9980,
            background: "rgba(15, 23, 42, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "#FFFFFF",
              borderRadius: "16px",
              border: "1px solid #E6E2DA",
              padding: "16px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <strong style={{ fontSize: "0.92rem" }}>Simular mensaje de {nombreCliente}</strong>
            <textarea
              rows={3}
              value={textoClienteSimulado}
              onChange={(e) => setTextoClienteSimulado(e.target.value)}
              placeholder="Ej: Perfecto, prefiero pagar con tarjeta de crédito…"
              style={{
                padding: "9px 11px",
                borderRadius: "9px",
                border: "1px solid #D9D4CB",
                fontFamily: "inherit",
                fontSize: "0.84rem",
              }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setModalSimularClienteAbierto(false)}
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "1px solid #D9D4CB",
                  background: "#FFFFFF",
                  fontSize: "0.79rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!textoClienteSimulado.trim()}
                onClick={() => {
                  simularRespuestaCliente(textoClienteSimulado);
                  setTextoClienteSimulado("");
                  setModalSimularClienteAbierto(false);
                }}
                style={{
                  padding: "7px 13px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.79rem",
                  fontWeight: 700,
                  cursor: textoClienteSimulado.trim() ? "pointer" : "not-allowed",
                }}
              >
                Agregar mensaje
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Respuesta Rápida desde el Simulador */}
      {modalFormRespuestaAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={formRespuesta.id ? "Editar respuesta rápida" : "Crear respuesta rápida"}
          onClick={() => !guardandoRespuesta && setModalFormRespuestaAbierto(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9990,
            background: "rgba(15, 23, 42, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleGuardarRespuestaRapidaSim(e)}
            style={{
              width: "100%",
              maxWidth: "540px",
              maxHeight: "90vh",
              overflowY: "auto",
              background: "#FFFFFF",
              borderRadius: "16px",
              border: "1px solid #E6E2DA",
              boxShadow: "0 24px 52px rgba(15, 23, 42, 0.28)",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "11px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <strong style={{ fontSize: "0.95rem", color: "#1F1C19" }}>
                {formRespuesta.id ? `Editar ${formRespuesta.atajo}` : "Nueva respuesta rápida"}
              </strong>
              <button
                type="button"
                disabled={guardandoRespuesta}
                onClick={() => setModalFormRespuestaAbierto(false)}
                style={{ border: "none", background: "transparent", cursor: "pointer" }}
              >
                <X size={18} />
              </button>
            </div>

            {errorFormRespuesta && (
              <div
                style={{
                  padding: "8px 10px",
                  borderRadius: "8px",
                  background: "#FEF2F2",
                  border: "1px solid #FECACA",
                  color: "#991B1B",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                }}
              >
                {errorFormRespuesta}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr", gap: "8px" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.75rem", fontWeight: 700 }}>
                <span>Atajo</span>
                <input
                  type="text"
                  value={formRespuesta.atajo}
                  readOnly={Boolean(obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo))}
                  onChange={(e) =>
                    setFormRespuesta((prev) => ({ ...prev, atajo: e.target.value }))
                  }
                  placeholder="/envio"
                  style={{
                    padding: "8px 10px",
                    borderRadius: "9px",
                    border: "1px solid #D9D4CB",
                    background: obtenerUsoSistemaRespuestaRapida(formRespuesta.atajo)
                      ? "#F4F2EE"
                      : "#FFFFFF",
                    fontSize: "0.84rem",
                    fontFamily: "inherit",
                  }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.75rem", fontWeight: 700 }}>
                <span>Título</span>
                <input
                  type="text"
                  spellCheck
                  value={formRespuesta.titulo}
                  onChange={(e) =>
                    setFormRespuesta((prev) => ({ ...prev, titulo: e.target.value }))
                  }
                  placeholder="Ej. Costos y tiempos de envío"
                  style={{
                    padding: "8px 10px",
                    borderRadius: "9px",
                    border: "1px solid #D9D4CB",
                    fontSize: "0.84rem",
                    fontFamily: "inherit",
                  }}
                />
              </label>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.75rem", fontWeight: 700 }}>
              <span>Categoría</span>
              <select
                value={formRespuesta.categoria}
                onChange={(e) =>
                  setFormRespuesta((prev) => ({ ...prev, categoria: e.target.value }))
                }
                style={{
                  padding: "8px 10px",
                  borderRadius: "9px",
                  border: "1px solid #D9D4CB",
                  background: "#FFFFFF",
                  fontSize: "0.84rem",
                  fontFamily: "inherit",
                }}
              >
                {categoriasParaSelectorForm.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.75rem", fontWeight: 700 }}>
              <span>Mensaje</span>
              <textarea
                rows={4}
                spellCheck
                value={formRespuesta.contenido}
                onChange={(e) =>
                  setFormRespuesta((prev) => ({ ...prev, contenido: e.target.value }))
                }
                placeholder="Variables: {{nombre}}, {{total}}, {{producto}}, {{sector}}, {{direccion}}, {{link_catalogo}}, {{link_datos}} y [BOTONES: Opción 1 | Opción 2]"
                style={{
                  padding: "9px 10px",
                  borderRadius: "9px",
                  border: "1px solid #D9D4CB",
                  fontSize: "0.84rem",
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
              />
            </label>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1.6fr", gap: "8px" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 700 }}>
                <span>Botón enlace (opcional)</span>
                <input
                  type="text"
                  spellCheck
                  value={formRespuesta.botonTexto}
                  onChange={(e) =>
                    setFormRespuesta((prev) => ({ ...prev, botonTexto: e.target.value }))
                  }
                  placeholder="Ver ejemplos"
                  style={{
                    padding: "7px 9px",
                    borderRadius: "9px",
                    border: "1px solid #D9D4CB",
                    fontSize: "0.82rem",
                    fontFamily: "inherit",
                  }}
                />
              </label>

              <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 700 }}>
                <span>URL del botón (opcional)</span>
                <input
                  type="url"
                  value={formRespuesta.botonUrl}
                  onChange={(e) =>
                    setFormRespuesta((prev) => ({ ...prev, botonUrl: e.target.value }))
                  }
                  placeholder="https://www.tinkay.net/..."
                  style={{
                    padding: "7px 9px",
                    borderRadius: "9px",
                    border: "1px solid #D9D4CB",
                    fontSize: "0.82rem",
                    fontFamily: "inherit",
                  }}
                />
              </label>
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.74rem", fontWeight: 700 }}>
              <span>URL imagen adjunta (opcional)</span>
              <input
                type="url"
                value={formRespuesta.imagenUrl}
                onChange={(e) =>
                  setFormRespuesta((prev) => ({ ...prev, imagenUrl: e.target.value }))
                }
                placeholder="https://www.tinkay.net/img/..."
                style={{
                  padding: "7px 9px",
                  borderRadius: "9px",
                  border: "1px solid #D9D4CB",
                  fontSize: "0.82rem",
                  fontFamily: "inherit",
                }}
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
              <button
                type="button"
                disabled={guardandoRespuesta}
                onClick={() => setModalFormRespuestaAbierto(false)}
                style={{
                  padding: "8px 13px",
                  borderRadius: "9px",
                  border: "1px solid #D9D4CB",
                  background: "#FFFFFF",
                  color: "#3A3530",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={guardandoRespuesta}
                style={{
                  padding: "8px 15px",
                  borderRadius: "9px",
                  border: "none",
                  background: "#2F4737",
                  color: "#FFFFFF",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: guardandoRespuesta ? "wait" : "pointer",
                }}
              >
                {guardandoRespuesta
                  ? "Guardando…"
                  : formRespuesta.id
                    ? "Guardar cambios"
                    : "Crear respuesta"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Confirmar eliminación de respuesta rápida */}
      {respuestaAEliminar && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar eliminar respuesta rápida"
          onClick={() => !eliminandoRespuesta && setRespuestaAEliminar(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9990,
            background: "rgba(15, 23, 42, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "400px",
              background: "#FFFFFF",
              borderRadius: "16px",
              border: "1px solid #E6E2DA",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <strong style={{ fontSize: "0.94rem", color: "#8A2E2E" }}>
              ¿Eliminar {respuestaAEliminar.atajo}?
            </strong>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#57524C", lineHeight: 1.45 }}>
              Se eliminará permanentemente la respuesta rápida{" "}
              <strong>{respuestaAEliminar.titulo}</strong> (usos registrados:{" "}
              <strong>{respuestaAEliminar.usoConteo ?? 0}</strong>).
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "4px" }}>
              <button
                type="button"
                disabled={eliminandoRespuesta}
                onClick={() => setRespuestaAEliminar(null)}
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "1px solid #D9D4CB",
                  background: "#FFFFFF",
                  fontSize: "0.79rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={eliminandoRespuesta}
                onClick={() => void handleConfirmarEliminarRespuestaSim()}
                style={{
                  padding: "7px 13px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#991B1B",
                  color: "#FFFFFF",
                  fontSize: "0.79rem",
                  fontWeight: 700,
                  cursor: eliminandoRespuesta ? "wait" : "pointer",
                }}
              >
                {eliminandoRespuesta ? "Eliminando…" : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal confirmar eliminar (solo reinicia la práctica) */}
      {modalConfirmEliminarAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Eliminar conversación de práctica"
          onClick={() => setModalConfirmEliminarAbierto(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9980,
            background: "rgba(15, 23, 42, 0.48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "390px",
              background: "#FFFFFF",
              borderRadius: "16px",
              border: "1px solid #E6E2DA",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <strong style={{ fontSize: "0.94rem", color: "#8A2E2E" }}>
              ¿Eliminar chat de práctica?
            </strong>
            <p style={{ margin: 0, fontSize: "0.8rem", color: "#57524C", lineHeight: 1.45 }}>
              Esto simula la opción de eliminar conversación del menú +. Solo limpia esta pantalla de prueba sin afectar ningún chat real.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setModalConfirmEliminarAbierto(false)}
                style={{
                  padding: "7px 12px",
                  borderRadius: "8px",
                  border: "1px solid #D9D4CB",
                  background: "#FFFFFF",
                  fontSize: "0.79rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setModalConfirmEliminarAbierto(false);
                  reiniciarPractica();
                }}
                style={{
                  padding: "7px 13px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#991B1B",
                  color: "#FFFFFF",
                  fontSize: "0.79rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Eliminar práctica
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
