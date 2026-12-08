"use client";

import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  Home, CircleUser, Settings, ShieldCheck, ClipboardList, Wrench, CreditCard,
  PanelLeft, Sliders, Folder, Activity, FileText, UserCog, Briefcase, Calendar, Users,
  CheckSquare, Globe, Building2, Sparkles, Phone, Lock, KeyRound, Terminal, Zap,
  Eye, Search, Pencil, LogOut, LogIn, ShoppingBag, Bot, MapPin, MessageSquare, Megaphone, type LucideIcon
} from "lucide-react";
import { EnlacePanel } from "./EnlacePanel";
import { BotonCerrarSesion } from "./BotonCerrarSesion";
import type { ModoRol } from "./SelectorRolActivo";
import { useRail } from "./CapaPerfilRail";
import { obtenerConfiguracionNavegacionRolAction } from "@eco/gestion-usuarios/acciones";
import { MATRIZ_FUNCIONAL_ROLES } from "@eco/gestion-usuarios/matriz-roles";

interface PanelDefNav {
  id: string;
  nombre: string;
  ruta: string;
  icono?: string;
  requiereMfa?: boolean;
}

const MAPA_ICONOS_NAV: Record<string, LucideIcon> = {
  Home,
  User: CircleUser,
  CircleUser,
  Settings,
  Shield: ShieldCheck,
  ShieldCheck,
  UserCog,
  Wrench,
  ClipboardList,
  CreditCard,
  ShoppingBag,
  Sliders,
  Folder,
  Activity,
  FileText,
  Briefcase,
  Calendar,
  Users,
  CheckSquare,
  Globe,
  Building: Building2,
  Building2,
  Sparkles,
  Phone,
  Lock,
  KeyRound,
  Terminal,
  Zap,
  Eye,
  Search,
  Pencil,
  LogOut,
  LogIn,
  PanelLeft,
  Bot,
  MapPin,
  MessageSquare,
  Megaphone,
  panel_inicio: Home,
  panel_productos_servicios: ShoppingBag,
  panel_clientes: CircleUser,
  panel_empresas: Building2,
  panel_usuarios: Users,
  panel_red_profesional: Briefcase,
  panel_terminos: FileText,
  panel_agendamiento: Calendar,
  panel_administrar: UserCog,
  panel_configuracion: Settings,
  panel_cuenta: CircleUser,
  panel_herramientas: Wrench,
  panel_seguridad: ShieldCheck,
};

// Configuración inicial de paneles base del ecosistema
const PANELES_BASE_DEFAULT: PanelDefNav[] = [
  { id: "panel_inicio", nombre: "Inicio", ruta: "/panel", icono: "Home" },
  { id: "panel_productos_servicios", nombre: "Productos Servicios", ruta: "/panel/productos-servicios", icono: "ShoppingBag" },
  { id: "panel_clientes", nombre: "Clientes", ruta: "/panel/clientes", icono: "CircleUser" },
  { id: "panel_empresas", nombre: "Empresas", ruta: "/panel/empresas", icono: "Building2" },
  { id: "panel_usuarios", nombre: "Usuarios", ruta: "/panel/usuarios", icono: "Users" },
  { id: "panel_red_profesional", nombre: "Red profesional", ruta: "/panel/red-profesional", icono: "Briefcase" },
  { id: "panel_terminos", nombre: "Términos & Condiciones", ruta: "/panel/terminos", icono: "FileText" },
  { id: "panel_agendamiento", nombre: "Agendamiento", ruta: "/panel/agendamiento", icono: "Calendar" },
  { id: "panel_administrar", nombre: "Administrar", ruta: "/panel/administrar", icono: "UserCog" },
  { id: "panel_herramientas", nombre: "Herramientas", ruta: "/panel/herramientas", icono: "Wrench" },
  { id: "panel_configuracion", nombre: "Configurar", ruta: "/panel/configuracion", icono: "Settings" },
  { id: "panel_cuenta", nombre: "Mi cuenta", ruta: "/panel/cuenta", icono: "CircleUser" },
  { id: "panel_seguridad", nombre: "Seguridad", ruta: "/panel/seguridad", icono: "Shield" },
];

/**
 * Para el cliente, «Agendamiento» es lo que pidió: trámites y citas (TRQ-043). Mismo
 * panel y ruta; solo cambia el nombre que ve. El abogado y el staff lo siguen viendo igual.
 */
const NOMBRES_POR_ROL: Record<string, Record<string, string>> = {
  CLIENTE: { panel_agendamiento: "Mis necesidades" },
};

function resolverRolEfectivoSidebar(modoActivo: ModoRol): string {
  if (typeof window !== "undefined") {
    try {
      const params = new URLSearchParams(window.location.search);
      const modoUrl = params.get("modo");
      if (modoUrl && modoUrl.trim()) {
        return modoUrl.trim().toUpperCase();
      }
      const cookieStr = document.cookie || "";
      const matchModo = cookieStr.match(/tranqi_modo_rol=([^;]+)/);
      if (matchModo && matchModo[1]) {
        return decodeURIComponent(matchModo[1]).trim().toUpperCase();
      }
    } catch {
      // Fallback al prop modoActivo
    }
  }
  return (modoActivo || "CLIENTE").toUpperCase();
}

function obtenerPanelesInicialesPorRol(modoActivo: ModoRol): PanelDefNav[] {
  const rolKey = resolverRolEfectivoSidebar(modoActivo);

  if (rolKey === "SUPERADMIN") {
    return PANELES_BASE_DEFAULT.filter(p => p.id === "panel_inicio" || p.id === "panel_cuenta");
  }

  if (rolKey === "OPERADOR" || rolKey === "AUXILIAR" || rolKey === "TECNICO") {
    return PANELES_BASE_DEFAULT.filter(p => p.id !== "panel_configuracion");
  }

  if (rolKey === "CLIENTE") {
    return PANELES_BASE_DEFAULT.filter(
      p =>
        p.id === "panel_inicio" ||
        p.id === "panel_productos_servicios" ||
        p.id === "panel_agendamiento" ||
        p.id === "panel_herramientas" ||
        p.id === "panel_cuenta"
    );
  }

  if (rolKey === "ABOGADO") {
    return PANELES_BASE_DEFAULT.filter(
      p => p.id === "panel_inicio" || p.id === "panel_agendamiento" || p.id === "panel_herramientas" || p.id === "panel_cuenta"
    );
  }

  return PANELES_BASE_DEFAULT;
}

export function NavegacionSidebar({
  modoActivo,
  negocio = "tranqi"
}: {
  modoActivo: ModoRol;
  negocio?: string;
}) {
  const ruta = usePathname();
  const [panelesVisibles, setPanelesVisibles] = useState<PanelDefNav[]>(() => obtenerPanelesInicialesPorRol(modoActivo));

  useEffect(() => {
    async function actualizarNavegacion() {
      try {
        const rolKey = resolverRolEfectivoSidebar(modoActivo);

        // REGLA SUPERADMIN: Mostrar únicamente Inicio y Mi Cuenta en el sidebar (todos los widgets se muestran en el menú Inicio /panel)
        if (rolKey === "SUPERADMIN") {
          const panelesSuperAdmin = PANELES_BASE_DEFAULT.filter(p => p.id === "panel_inicio" || p.id === "panel_cuenta");
          setPanelesVisibles(panelesSuperAdmin);
          return;
        }

        const savedPaneles = localStorage.getItem(`tranqi_paneles_sidebar_${negocio}`) || localStorage.getItem("tranqi_paneles_sidebar_TRANQ");
        let listaPaneles: PanelDefNav[] = PANELES_BASE_DEFAULT;
        if (savedPaneles) {
          const parsed = JSON.parse(savedPaneles);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const idsBase = new Set(PANELES_BASE_DEFAULT.map((p: PanelDefNav) => p.id));
            const extras = parsed.filter((p: PanelDefNav) => !idsBase.has(p.id));
            listaPaneles = [...PANELES_BASE_DEFAULT, ...extras];
          }
        }

        // Consultar servidor (PostgreSQL comun_configuracion.cfg_negocio / comun_seguridad.seg_perfil)
        const resBdd = await obtenerConfiguracionNavegacionRolAction(modoActivo, negocio.toUpperCase());
        const bddConfigurado = Boolean(resBdd.ok && resBdd.data?.configuradoExplicitamente);
        const tsBdd = resBdd.ok && resBdd.data?.actualizadoEn ? Date.parse(resBdd.data.actualizadoEn) || 0 : 0;

        // Base canónica desde MATRIZ_FUNCIONAL_ROLES
        const matrizRol = MATRIZ_FUNCIONAL_ROLES[rolKey] || MATRIZ_FUNCIONAL_ROLES["CLIENTE"] || { widgetsPorPanel: {} };
        const widgetsPorPanel: Record<string, string[]> = {};
        for (const [pId, wList] of Object.entries(matrizRol.widgetsPorPanel || {})) {
          widgetsPorPanel[pId] = Array.isArray(wList) ? [...wList] : [];
        }

        let panelesAsignadosExplicitos: string[] | null = null;
        if (resBdd.ok && resBdd.data) {
          if (Array.isArray(resBdd.data.panelesAsignados) && resBdd.data.panelesAsignados.length > 0) {
            panelesAsignadosExplicitos = resBdd.data.panelesAsignados;
          }
          if (resBdd.data.widgetsPorPanel) {
            for (const [pId, wList] of Object.entries(resBdd.data.widgetsPorPanel)) {
              if (Array.isArray(wList)) {
                widgetsPorPanel[pId] = [...wList];
              }
            }
          }
        }

        // Complementar con personalizaciones en localStorage únicamente si son más recientes que la BDD
        const savedPerfiles =
          localStorage.getItem(`tranqi_perfiles_${negocio}`) ||
          localStorage.getItem(`tranqi_perfiles_${(negocio || "").toUpperCase()}`) ||
          localStorage.getItem(`tranqi_perfiles_${(negocio || "").toLowerCase()}`) ||
          localStorage.getItem("tranqi_perfiles_TRANQ") ||
          localStorage.getItem("tranqi_perfiles_tranqi");
        if (savedPerfiles) {
          const perfiles = JSON.parse(savedPerfiles);
          if (Array.isArray(perfiles)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const perfilObj = perfiles.find((p: any) => p.clave?.toUpperCase() === rolKey);
            const tsLocal = perfilObj?.actualizadoEn ? Date.parse(perfilObj.actualizadoEn) || 0 : 0;
            const usarLocal = tsLocal > 0 && (!bddConfigurado || tsLocal > tsBdd);
            if (usarLocal && perfilObj) {
              if (Array.isArray(perfilObj.panelesAsignados)) {
                panelesAsignadosExplicitos = perfilObj.panelesAsignados;
              }
              if (perfilObj.widgetsAsignadosPorPanel) {
                for (const [pId, wList] of Object.entries(perfilObj.widgetsAsignadosPorPanel)) {
                  if (Array.isArray(wList)) {
                    const retirados = new Set<string>(perfilObj.widgetsRetiradosPorPanel?.[pId] || []);
                    widgetsPorPanel[pId] = (wList as string[]).filter(w => !retirados.has(w));
                  }
                }
              }
            }
          }
        }

        // Garantizar que para el rol CLIENTE la sección Productos Servicios esté siempre habilitada en el menú
        if (rolKey === "CLIENTE") {
          if (panelesAsignadosExplicitos && !panelesAsignadosExplicitos.includes("panel_productos_servicios")) {
            panelesAsignadosExplicitos = ["panel_inicio", "panel_productos_servicios", ...panelesAsignadosExplicitos.filter(id => id !== "panel_inicio")];
          }
          if (!widgetsPorPanel["panel_productos_servicios"] || widgetsPorPanel["panel_productos_servicios"].length === 0) {
            widgetsPorPanel["panel_productos_servicios"] = ["productos_servicios"];
          }
        }

        // Pre-asignación base de parámetros de Facturación SRI para ADMINISTRADOR en panel_configuracion
        if (rolKey === "ADMINISTRADOR") {
          const listaCfg = widgetsPorPanel["panel_configuracion"] || [];
          if (!listaCfg.includes("configuracion_facturacion_sri")) {
            widgetsPorPanel["panel_configuracion"] = [...listaCfg, "configuracion_facturacion_sri"];
          }
        }

        // Pre-asignación base de consola_chat en panel_administrar para roles comerciales y operativos
        if (
          rolKey === "VENTAS" ||
          rolKey === "VENDEDOR" ||
          rolKey === "DELIVERY" ||
          rolKey === "OPERADOR" ||
          rolKey === "ADMINISTRADOR"
        ) {
          const listaAdm = widgetsPorPanel["panel_administrar"] || [];
          const baseNuevos =
            rolKey === "DELIVERY"
              ? ["taller_floral", "confirmacion_entregas", "chat_equipo"]
              : ["consola_chat", "directorio_contactos", "chat_equipo", "envio_pedidos_taller", "taller_floral", "galeria_inmediata", "inventario_rosas", "confirmacion_entregas", "admin_exequiales"];
          const faltantes = baseNuevos.filter((w) => !listaAdm.includes(w));
          if (faltantes.length > 0) {
            widgetsPorPanel["panel_administrar"] = [...faltantes, ...listaAdm];
          }
        }

        // REGLA GENERAL: Mostrar panel únicamente si tiene al menos 1 widget asignado (o si es panel de inicio / mi cuenta)
        const filtrados = listaPaneles.filter((p) => {
          const esNucleo = p.id === "panel_inicio" || p.id === "panel_cuenta";
          if (esNucleo) return true;
          if (panelesAsignadosExplicitos && !panelesAsignadosExplicitos.includes(p.id)) {
            return false;
          }

          const widgetsDelPanel = widgetsPorPanel[p.id] || [];
          return widgetsDelPanel.length > 0;
        });

        setPanelesVisibles(filtrados.length > 0 ? filtrados : PANELES_BASE_DEFAULT.slice(0, 2));
      } catch (err) {
        console.error("Error cargando navegación sidebar:", err);
        setPanelesVisibles(PANELES_BASE_DEFAULT);
      }
    }

    actualizarNavegacion();
    window.addEventListener("storage", actualizarNavegacion);
    window.addEventListener("tranqi_perfiles_updated", actualizarNavegacion);
    return () => {
      window.removeEventListener("storage", actualizarNavegacion);
      window.removeEventListener("tranqi_perfiles_updated", actualizarNavegacion);
    };
  }, [modoActivo, negocio, ruta]);

  const { plegado } = useRail();
  const contenedor = useRef<HTMLDivElement>(null);
  const indicador = useRef<HTMLSpanElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);

  // El indicador de la opción activa se desliza en vez de saltar (TRQ-013).
  // Se mide después de pintar los enlaces: cambian con la ruta, con los paneles
  // que llegan de la BDD y con el plegado, que cambia su alto.
  useLayoutEffect(() => {
    const caja = contenedor.current;
    const barra = indicador.current;
    if (!caja || !barra) return;
    const activo = caja.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!activo) {
      barra.style.opacity = "0";
      return;
    }
    barra.style.opacity = "1";
    barra.style.height = `${activo.offsetHeight}px`;
    barra.style.transform = `translateY(${activo.offsetTop}px)`;
    // La primera colocación va sin transición (si no, entra deslizándose
    // desde arriba al cargar); a partir de ahí, `data-listo` la activa.
    if (!barra.dataset.listo) requestAnimationFrame(() => { barra.dataset.listo = "1"; });
  }, [ruta, panelesVisibles, plegado]);

  // Plegado, las etiquetas no se ven: el nombre sale en un tooltip propio.
  // Es `position: fixed` para escapar del `overflow: hidden` del rail (lo
  // necesita la cinta). La x es el ancho plegado fijo y no se mide: si el
  // ratón llega mientras el rail aún se está cerrando, mediría el ancho abierto.
  useEffect(() => {
    const caja = contenedor.current;
    const tip = tooltip.current;
    if (!caja || !tip) return;
    const ocultar = () => tip.classList.remove("es-visible");
    if (!plegado) {
      ocultar();
      return;
    }
    const mostrar = (evento: Event) => {
      const destino = (evento.target as HTMLElement).closest<HTMLElement>("[data-tip]");
      if (!destino || !caja.contains(destino)) return;
      const r = destino.getBoundingClientRect();
      tip.textContent = destino.dataset.tip ?? "";
      tip.style.top = `${r.top + r.height / 2}px`;
      tip.classList.add("es-visible");
    };
    caja.addEventListener("mouseover", mostrar);
    caja.addEventListener("focusin", mostrar);
    caja.addEventListener("mouseleave", ocultar);
    caja.addEventListener("focusout", ocultar);
    return () => {
      caja.removeEventListener("mouseover", mostrar);
      caja.removeEventListener("focusin", mostrar);
      caja.removeEventListener("mouseleave", ocultar);
      caja.removeEventListener("focusout", ocultar);
    };
  }, [plegado]);

  return (
    <div className="panel-nav-links" ref={contenedor}>
      <span className="indicador-nav" ref={indicador} aria-hidden="true" />
      <span className="tooltip-rail" ref={tooltip} aria-hidden="true" />
      {panelesVisibles.map((p) => {
        const IconoComp = MAPA_ICONOS_NAV[p.icono || ""] || MAPA_ICONOS_NAV[p.id] || PanelLeft;
        const nombre = NOMBRES_POR_ROL[(modoActivo || "CLIENTE").toUpperCase()]?.[p.id] ?? p.nombre;
        return (
          <EnlacePanel
            key={p.id}
            href={p.ruta}
            icono={<IconoComp className="icono-nav" aria-hidden="true" strokeWidth={1.8} />}
          >
            {nombre}
          </EnlacePanel>
        );
      })}

      <BotonCerrarSesion variante="nav" />
    </div>
  );
}
