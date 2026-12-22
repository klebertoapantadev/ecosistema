"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bot,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Contact,
  CreditCard,
  FileCheck2,
  Flower2,
  Hammer,
  KeyRound,
  LayoutDashboard,
  Mail,
  MapPinCheck,
  Megaphone,
  MessageSquare,
  MessagesSquare,
  Receipt,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Truck,
  UserCircle,
  Users,
  MessageSquareHeart,
  X,
  Zap,
  type LucideIcon,
  Images,
} from "lucide-react";
import { useBarraLateralPanel } from "./MarcoPanelLateral";

export type IconoNavegacionPanel =
  | "resumen"
  | "estadisticas"
  | "conversaciones"
  | "contactos"
  | "chat_equipo"
  | "inventario"
  | "entrega_inmediata"
  | "entregas_gps"
  | "envio_pedidos"
  | "taller"
  | "pedidos"
  | "facturacion"
  | "catalogo"
  | "usuarios"
  | "testimonios"
  | "negocio"
  | "facturacion_sri"
  | "logistica"
  | "pasarelas"
  | "aria"
  | "marketing_meta"
  | "correo"
  | "tokens"
  | "cuenta"
  | "galeria";

export interface SubItemNavegacionPanel {
  clave: string;
  nombre: string;
  ruta: string;
}

export interface ItemNavegacionPanel {
  clave: string;
  nombre: string;
  ruta: string;
  icono: IconoNavegacionPanel;
  grupo: "operacion" | "configuracion" | "cuenta";
  seccion?: string;
  subitems?: SubItemNavegacionPanel[];
}

const MAPA_ICONOS: Record<IconoNavegacionPanel, LucideIcon> = {
  resumen: LayoutDashboard,
  estadisticas: BarChart3,
  conversaciones: MessageSquare,
  contactos: Contact,
  chat_equipo: MessagesSquare,
  inventario: Flower2,
  entrega_inmediata: Zap,
  entregas_gps: MapPinCheck,
  envio_pedidos: Send,
  taller: Hammer,
  pedidos: ClipboardList,
  facturacion: Receipt,
  catalogo: ShoppingBag,
  usuarios: Users,
  testimonios: MessageSquareHeart,
  negocio: Building2,
  facturacion_sri: FileCheck2,
  logistica: Truck,
  pasarelas: CreditCard,
  aria: Bot,
  marketing_meta: Megaphone,
  correo: Mail,
  tokens: KeyRound,
  cuenta: UserCircle,
  galeria: Images,
};

function normalizarBusquedaMenu(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function NavegacionPanelLateral({ items }: { items: ItemNavegacionPanel[] }) {
  const pathname = usePathname() || "/panel";
  const router = useRouter();
  const { plegada } = useBarraLateralPanel();
  const [searchActual, setSearchActual] = useState<string>("");
  const [busquedaMenu, setBusquedaMenu] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sincronizarSearch = () => setSearchActual(window.location.search || "");
    sincronizarSearch();
    window.addEventListener("popstate", sincronizarSearch);
    window.addEventListener("eco:cambiar-vista-panel", sincronizarSearch);
    return () => {
      window.removeEventListener("popstate", sincronizarSearch);
      window.removeEventListener("eco:cambiar-vista-panel", sincronizarSearch);
    };
  }, [pathname]);

  const enRutaConfiguracion =
    pathname.startsWith("/panel/configuracion") ||
    pathname.startsWith("/panel/facturacion-sri") ||
    pathname.startsWith("/panel/logistica") ||
    pathname.startsWith("/panel/pasarelas") ||
    pathname.startsWith("/panel/aria") ||
    pathname.startsWith("/panel/marketing-meta") ||
    pathname.startsWith("/panel/correo") ||
    pathname.startsWith("/panel/tokens-mcp");

  const [configAbierta, setConfigAbierta] = useState(enRutaConfiguracion);

  const terminoBusqueda = normalizarBusquedaMenu(busquedaMenu);
  const filtrarPorBusqueda = (lista: ItemNavegacionPanel[]): ItemNavegacionPanel[] => {
    if (!terminoBusqueda) return lista;
    const filtrados: ItemNavegacionPanel[] = [];
    for (const item of lista) {
      const textoPadre = normalizarBusquedaMenu(
        `${item.nombre} ${item.seccion || ""} ${item.clave.replace(/_/g, " ")}`
      );
      const subMatches = (item.subitems ?? []).filter((sub) =>
        normalizarBusquedaMenu(sub.nombre).includes(terminoBusqueda)
      );
      if (textoPadre.includes(terminoBusqueda)) {
        filtrados.push(item);
      } else if (subMatches.length > 0) {
        filtrados.push({ ...item, subitems: subMatches });
      }
    }
    return filtrados;
  };

  const itemsOperacion = filtrarPorBusqueda(items.filter((i) => i.grupo === "operacion"));
  const itemsConfiguracion = filtrarPorBusqueda(items.filter((i) => i.grupo === "configuracion"));
  const itemsCuenta = filtrarPorBusqueda(items.filter((i) => i.grupo === "cuenta"));
  const totalResultadosBusqueda =
    itemsOperacion.length + itemsConfiguracion.length + itemsCuenta.length;

  const primerDestinoBusqueda = (() => {
    const primero = itemsOperacion[0] ?? itemsConfiguracion[0] ?? itemsCuenta[0];
    if (!primero) return null;
    if (terminoBusqueda && primero.subitems && primero.subitems.length > 0) {
      const subDirecto = primero.subitems.find((s) =>
        normalizarBusquedaMenu(s.nombre).includes(terminoBusqueda)
      );
      if (subDirecto) return subDirecto.ruta;
    }
    return primero.ruta;
  })();

  const navegarDesdeBusqueda = (rutaDestino: string) => {
    const [rutaBase] = rutaDestino.split("?");
    if (rutaBase === pathname && typeof window !== "undefined") {
      if (window.location.pathname + window.location.search !== rutaDestino) {
        window.history.replaceState(null, "", rutaDestino);
      }
      window.dispatchEvent(new CustomEvent("eco:cambiar-vista-panel"));
    } else {
      router.push(rutaDestino);
    }
    setBusquedaMenu("");
  };

  const usaSeccionesOperacion = items.some((i) => i.grupo === "operacion" && Boolean(i.seccion));
  const seccionesOperacion: Array<{ seccion: string; items: ItemNavegacionPanel[] }> = [];
  if (usaSeccionesOperacion) {
    for (const item of itemsOperacion) {
      const nombreSec = item.seccion || "Operación";
      const existente = seccionesOperacion.find((s) => s.seccion === nombreSec);
      if (existente) {
        existente.items.push(item);
      } else {
        seccionesOperacion.push({ seccion: nombreSec, items: [item] });
      }
    }
  }

  function esRutaActiva(ruta: string) {
    const rutaBase = ruta.split("?")[0] || ruta;
    if (rutaBase === "/panel") return pathname === "/panel";
    return pathname === rutaBase || pathname.startsWith(`${rutaBase}/`);
  }

  function esSubRutaActiva(rutaSub: string, idx: number): boolean {
    const [subBase, subQuery] = rutaSub.split("?");
    if (pathname !== subBase && !pathname.startsWith(`${subBase}/`)) return false;
    if (!subQuery) return true;
    const paramsSub = new URLSearchParams(subQuery);
    const paramsActual = new URLSearchParams(searchActual);
    const vistaSub = paramsSub.get("vista");
    const tabSub = paramsSub.get("tab");
    if (vistaSub) {
      const vistaActual = paramsActual.get("vista");
      return vistaActual ? vistaActual === vistaSub : idx === 0;
    }
    if (tabSub) {
      const tabActual = paramsActual.get("tab");
      return tabActual ? tabActual === tabSub : idx === 0;
    }
    return false;
  }

  const [seccionesColapsadas, setSeccionesColapsadas] = useState<Record<string, boolean>>({});
  const estaSeccionAbierta = (secNombre: string, secItems: ItemNavegacionPanel[]): boolean => {
    if (secNombre === "inicio") return true;
    const tieneRutaActiva = secItems.some((it) => esRutaActiva(it.ruta));
    if (tieneRutaActiva) return true;
    if (secNombre in seccionesColapsadas) return !seccionesColapsadas[secNombre];
    return true;
  };
  const alternarSeccion = (secNombre: string, secItems: ItemNavegacionPanel[]) => {
    const abierta = estaSeccionAbierta(secNombre, secItems);
    setSeccionesColapsadas((prev) => ({ ...prev, [secNombre]: abierta }));
  };

  return (
    <nav
      aria-label="Menú principal del panel"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: plegada ? "10px" : "12px",
        flex: 1,
      }}
    >
      {!plegada && (
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
          }}
        >
          <Search
            size={14}
            style={{
              position: "absolute",
              left: "10px",
              color: "var(--pnav-tenue, rgba(235, 229, 220, 0.56))",
              pointerEvents: "none",
            }}
          />
          <input
            type="search"
            value={busquedaMenu}
            onChange={(ev) => setBusquedaMenu(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === "Escape") {
                setBusquedaMenu("");
              } else if (ev.key === "Enter" && terminoBusqueda && primerDestinoBusqueda) {
                ev.preventDefault();
                navegarDesdeBusqueda(primerDestinoBusqueda);
              }
            }}
            placeholder="Buscar en el menú…"
            aria-label="Buscar opción en el menú"
            style={{
              width: "100%",
              padding: "7.5px 28px 7.5px 30px",
              borderRadius: "8px",
              border: terminoBusqueda
                ? "1px solid var(--cb-c8a25a-a360, rgba(200, 162, 90, 0.55))"
                : "1px solid var(--pnav-borde-control, rgba(255, 255, 255, 0.12))",
              background: "var(--pnav-fondo-control, rgba(255, 255, 255, 0.06))",
              color: "var(--pnav-texto-fuerte, #F6F1E8)",
              fontFamily: "inherit",
              fontSize: "0.79rem",
              outline: "none",
              boxSizing: "border-box",
            }}
          />
          {busquedaMenu && (
            <button
              type="button"
              onClick={() => setBusquedaMenu("")}
              title="Limpiar búsqueda"
              aria-label="Limpiar búsqueda"
              style={{
                position: "absolute",
                right: "6px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "3px",
                borderRadius: "999px",
                border: "none",
                background: "var(--pnav-fondo-control-fuerte, rgba(255, 255, 255, 0.12))",
                color: "var(--pnav-texto-fuerte, #F6F1E8)",
                cursor: "pointer",
              }}
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}

      {!plegada && terminoBusqueda && totalResultadosBusqueda === 0 && (
        <div
          style={{
            padding: "10px",
            borderRadius: "8px",
            background: "var(--pnav-caja, rgba(255, 255, 255, 0.04))",
            border: "1px solid var(--cb-ffffff-a080, rgba(255, 255, 255, 0.08))",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "8px",
            fontSize: "0.75rem",
            color: "var(--pnav-texto, rgba(235, 229, 220, 0.72))",
          }}
        >
          <span>Sin opciones para &ldquo;{busquedaMenu.trim()}&rdquo;</span>
          <button
            type="button"
            onClick={() => setBusquedaMenu("")}
            title="Mostrar todo el menú"
            aria-label="Limpiar"
            style={{
              padding: "3px 8px",
              borderRadius: "6px",
              border: "1px solid var(--pnav-borde-control, rgba(255, 255, 255, 0.2))",
              background: "transparent",
              color: "var(--pnav-acento-texto, #E8D5AE)",
              fontSize: "0.71rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Limpiar
          </button>
        </div>
      )}

      {/* Bloque 1: Operación */}
      {itemsOperacion.length > 0 && !usaSeccionesOperacion && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: plegada ? "4px" : "2px",
            alignItems: plegada ? "center" : "stretch",
          }}
        >
          {!plegada && (
            <div
              style={{
                fontSize: "0.66rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.09em",
                color: "var(--pnav-seccion, rgba(255, 255, 255, 0.42))",
                padding: "0 10px 5px",
              }}
            >
              Operación
            </div>
          )}
          {itemsOperacion.map((item) => (
            <EnlaceMenuLateral
              key={item.clave}
              item={item}
              activo={esRutaActiva(item.ruta)}
              plegada={plegada}
              esSubRutaActiva={esSubRutaActiva}
              pathnameActual={pathname}
              forzarSubitemsAbiertos={Boolean(terminoBusqueda)}
              onSeleccionarNavegacion={() => setBusquedaMenu("")}
            />
          ))}
        </div>
      )}

      {itemsOperacion.length > 0 &&
        usaSeccionesOperacion &&
        seccionesOperacion.map((grupoSec) => {
          if (plegada) {
            return (
              <div
                key={grupoSec.seccion}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "4px",
                  paddingTop: grupoSec.seccion === "inicio" ? "0" : "6px",
                  borderTop:
                    grupoSec.seccion === "inicio"
                      ? "none"
                      : "1px solid var(--cb-ffffff-a080, rgba(255, 255, 255, 0.08))",
                }}
              >
                {grupoSec.items.map((item) => (
                  <EnlaceMenuLateral
                    key={item.clave}
                    item={item}
                    activo={esRutaActiva(item.ruta)}
                    plegada
                    esSubRutaActiva={esSubRutaActiva}
                    pathnameActual={pathname}
                  />
                ))}
              </div>
            );
          }

          if (grupoSec.seccion === "inicio") {
            return (
              <div key={grupoSec.seccion} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                {grupoSec.items.map((item) => (
                  <EnlaceMenuLateral
                    key={item.clave}
                    item={item}
                    activo={esRutaActiva(item.ruta)}
                    plegada={false}
                    esSubRutaActiva={esSubRutaActiva}
                    pathnameActual={pathname}
                    forzarSubitemsAbiertos={Boolean(terminoBusqueda)}
                    onSeleccionarNavegacion={() => setBusquedaMenu("")}
                  />
                ))}
              </div>
            );
          }

          const abierta =
            Boolean(terminoBusqueda) ||
            estaSeccionAbierta(grupoSec.seccion, grupoSec.items);
          return (
            <div
              key={grupoSec.seccion}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "2px",
                paddingTop: "6px",
                borderTop: "1px solid var(--cb-ffffff-a080, rgba(255, 255, 255, 0.07))",
              }}
            >
              <button
                type="button"
                onClick={() => alternarSeccion(grupoSec.seccion, grupoSec.items)}
                title={`Mostrar u ocultar ${grupoSec.seccion}`}
                aria-label={`Mostrar u ocultar ${grupoSec.seccion}`}
                aria-expanded={abierta}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  padding: "4px 10px 5px",
                  background: "transparent",
                  border: "none",
                  color: "var(--pnav-seccion, rgba(255, 255, 255, 0.48))",
                  fontFamily: "inherit",
                  fontSize: "0.66rem",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.08em",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <span>{grupoSec.seccion}</span>
                {abierta ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              </button>
              {abierta &&
                grupoSec.items.map((item) => (
                  <EnlaceMenuLateral
                    key={item.clave}
                    item={item}
                    activo={esRutaActiva(item.ruta)}
                    plegada={false}
                    esSubRutaActiva={esSubRutaActiva}
                    pathnameActual={pathname}
                    forzarSubitemsAbiertos={Boolean(terminoBusqueda)}
                    onSeleccionarNavegacion={() => setBusquedaMenu("")}
                  />
                ))}
            </div>
          );
        })}

      {/* Bloque 2: Sección Agrupada de Configuración */}
      {itemsConfiguracion.length > 0 &&
        (plegada ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "4px",
              paddingTop: "8px",
              borderTop: "1px solid var(--cb-ffffff-a080, rgba(255, 255, 255, 0.08))",
            }}
          >
            {itemsConfiguracion.map((item) => (
              <EnlaceMenuLateral
                key={item.clave}
                item={item}
                activo={esRutaActiva(item.ruta)}
                plegada
                esSubRutaActiva={esSubRutaActiva}
                pathnameActual={pathname}
              />
            ))}
          </div>
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "4px",
              background: enRutaConfiguracion
                ? "var(--pnav-caja-activa, rgba(255, 255, 255, 0.055))"
                : "var(--pnav-caja, rgba(255, 255, 255, 0.025))",
              border: "1px solid var(--cb-ffffff-a080, rgba(255, 255, 255, 0.08))",
              borderRadius: "11px",
              padding: "7px 6px",
            }}
          >
            <button
              type="button"
              onClick={() => setConfigAbierta((prev) => !prev)}
              title="Mostrar u ocultar opciones de configuración"
              aria-label="Mostrar u ocultar opciones de configuración"
              aria-expanded={configAbierta}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                padding: "6px 8px",
                background: "transparent",
                border: "none",
                borderRadius: "7px",
                color: enRutaConfiguracion
                  ? "var(--pnav-texto-fuerte, #FFFFFF)"
                  : "var(--pnav-texto, rgba(255, 255, 255, 0.72))",
                fontFamily: "inherit",
                fontSize: "0.71rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.07em",
                cursor: "pointer",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                <Settings size={14} />
                Configuración
              </span>
              {configAbierta ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>

            {(configAbierta || Boolean(terminoBusqueda)) && (
              <div style={{ display: "flex", flexDirection: "column", gap: "2px", marginTop: "2px" }}>
                {itemsConfiguracion.map((item) => (
                  <EnlaceMenuLateral
                    key={item.clave}
                    item={item}
                    activo={esRutaActiva(item.ruta)}
                    compacto
                    esSubRutaActiva={esSubRutaActiva}
                    pathnameActual={pathname}
                    forzarSubitemsAbiertos={Boolean(terminoBusqueda)}
                    onSeleccionarNavegacion={() => setBusquedaMenu("")}
                  />
                ))}
              </div>
            )}
          </div>
        ))}

      {/* Bloque 3: Mi Cuenta (anclado abajo) */}
      {itemsCuenta.length > 0 && (
        <div
          style={{
            marginTop: "auto",
            paddingTop: "10px",
            borderTop: "1px solid var(--cb-ffffff-a080, rgba(255, 255, 255, 0.08))",
            display: "flex",
            flexDirection: "column",
            alignItems: plegada ? "center" : "stretch",
            gap: "3px",
          }}
        >
          {itemsCuenta.map((item) => (
            <EnlaceMenuLateral
              key={item.clave}
              item={item}
              activo={esRutaActiva(item.ruta)}
              plegada={plegada}
              onSeleccionarNavegacion={() => setBusquedaMenu("")}
            />
          ))}
        </div>
      )}
    </nav>
  );
}

function EnlaceMenuLateral({
  item,
  activo,
  compacto = false,
  plegada = false,
  esSubRutaActiva,
  pathnameActual = "/panel",
  forzarSubitemsAbiertos = false,
  onSeleccionarNavegacion,
}: {
  item: ItemNavegacionPanel;
  activo: boolean;
  compacto?: boolean;
  plegada?: boolean;
  esSubRutaActiva?: (rutaSub: string, idx: number) => boolean;
  pathnameActual?: string;
  forzarSubitemsAbiertos?: boolean;
  onSeleccionarNavegacion?: () => void;
}) {
  const Icono = MAPA_ICONOS[item.icono];
  const tieneSubitems = !plegada && Boolean(item.subitems && item.subitems.length > 0);
  const [subAbiertoManual, setSubAbiertoManual] = useState<boolean>(activo);

  useEffect(() => {
    if (activo && tieneSubitems) {
      setSubAbiertoManual(true);
    }
  }, [activo, tieneSubitems]);

  const mostrarSubitems = tieneSubitems && (forzarSubitemsAbiertos || subAbiertoManual);

  if (plegada) {
    return (
      <Link
        prefetch={false}
        href={item.ruta}
        aria-current={activo ? "page" : undefined}
        title={item.nombre}
        aria-label={item.nombre}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "42px",
          height: "40px",
          borderRadius: "10px",
          textDecoration: "none",
          color: activo
            ? "var(--pnav-texto-fuerte, #F6F1E8)"
            : "var(--pnav-texto, rgba(255, 255, 255, 0.68))",
          background: activo ? "var(--pnav-fondo-activo, rgba(200, 162, 90, 0.14))" : "transparent",
          border: activo ? "1px solid var(--cb-c8a25a-a360, rgba(200, 162, 90, 0.36))" : "1px solid transparent",
          boxShadow: "none",
          transition: "background 0.15s ease, color 0.15s ease, border-color 0.15s ease",
        }}
      >
        <Icono size={18} style={{ flexShrink: 0, opacity: activo ? 1 : 0.85 }} />
      </Link>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          borderRadius: "8px",
          background: activo ? "var(--pnav-fondo-activo, rgba(200, 162, 90, 0.13))" : "transparent",
          boxShadow: activo ? "inset 2px 0 0 var(--pnav-indicador, var(--cb-c8a25a, #C8A25A))" : "none",
          transition: "background 0.15s ease",
        }}
      >
        <Link
          prefetch={false}
          href={item.ruta}
          aria-current={activo ? "page" : undefined}
          onClick={() => onSeleccionarNavegacion?.()}
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            alignItems: "center",
            gap: "9px",
            padding: compacto ? "7px 8px 7px 10px" : "7.5px 8px 7.5px 11px",
            textDecoration: "none",
            fontSize: compacto ? "0.79rem" : "0.82rem",
            fontWeight: activo ? 600 : 400,
            color: activo
              ? "var(--pnav-texto-fuerte, #F6F1E8)"
              : "var(--pnav-texto, rgba(235, 229, 220, 0.78))",
            transition: "color 0.15s ease",
          }}
        >
          <Icono size={compacto ? 15 : 16} style={{ flexShrink: 0, opacity: activo ? 1 : 0.78 }} />
          <span style={{ lineHeight: 1.28, overflow: "hidden", textOverflow: "ellipsis" }}>
            {item.nombre}
          </span>
        </Link>
        {tieneSubitems && (
          <button
            type="button"
            onClick={() => setSubAbiertoManual((prev) => !prev)}
            title={`Ver vistas de ${item.nombre}`}
            aria-label={`Ver vistas de ${item.nombre}`}
            aria-expanded={mostrarSubitems}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "6px 7px",
              background: "transparent",
              border: "none",
              color: activo
                ? "var(--pnav-acento-texto, #E8D5AE)"
                : "var(--pnav-tenue, rgba(235, 229, 220, 0.56))",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            {mostrarSubitems ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </button>
        )}
      </div>

      {mostrarSubitems && item.subitems && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "1px",
            marginLeft: "18px",
            paddingLeft: "10px",
            borderLeft: "1px solid var(--pnav-linea, rgba(255, 255, 255, 0.12))",
            marginBottom: "3px",
          }}
        >
          {item.subitems.map((sub, idx) => {
            const subActiva = esSubRutaActiva ? esSubRutaActiva(sub.ruta, idx) : false;
            const subBase = sub.ruta.split("?")[0] || sub.ruta;
            const mismoPath = pathnameActual === subBase;
            return (
              <Link
                prefetch={false}
                key={sub.clave}
                href={sub.ruta}
                aria-current={subActiva ? "page" : undefined}
                onClick={(ev) => {
                  if (mismoPath && typeof window !== "undefined") {
                    ev.preventDefault();
                    if (window.location.pathname + window.location.search !== sub.ruta) {
                      window.history.replaceState(null, "", sub.ruta);
                    }
                    window.dispatchEvent(new CustomEvent("eco:cambiar-vista-panel"));
                  }
                  onSeleccionarNavegacion?.();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  padding: "5px 8px",
                  borderRadius: "6px",
                  textDecoration: "none",
                  fontSize: "0.75rem",
                  fontWeight: subActiva ? 600 : 400,
                  color: subActiva
                    ? "var(--pnav-acento-texto, #E8D5AE)"
                    : "var(--pnav-texto-sub, rgba(235, 229, 220, 0.64))",
                  background: subActiva ? "var(--pnav-fondo-activo, rgba(200, 162, 90, 0.12))" : "transparent",
                  lineHeight: 1.25,
                }}
              >
                {sub.nombre}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
