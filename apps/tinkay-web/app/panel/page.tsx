import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  ClipboardList,
  CreditCard,
  FileCheck2,
  Flower2,
  Hammer,
  KeyRound,
  Mail,
  MapPinCheck,
  Megaphone,
  MessageSquare,
  Receipt,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  Truck,
  Users,
  MessageSquareHeart,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  ResumenEstadisticasAdminWidget,
  listarEntregaInmediataAction,
  obtenerCampanasInformativasAction,
  obtenerEmisorDefectoPorNegocio,
  obtenerEstadisticasEcommerceAction,
  obtenerExpedientePedidosClienteAction,
  obtenerMisProformasEventoAction,
} from "@eco/comercio";
import { EspacioClienteEcommerceTinkay } from "../../modulos/ecommerce/componentes/EspacioClienteEcommerceTinkay";
import { ListaMisProformasCliente } from "./AccionesProformaPanelCliente";
import { obtenerSaludo } from "@eco/identidad";
import {
  obtenerContextoAccesoTinkay,
  obtenerRutaAterrizajePorRolTinkay,
} from "./acceso-tinkay";

export const metadata: Metadata = { title: "Menú Principal — Tinkay Floristería" };
export const dynamic = "force-dynamic";

const NEGOCIO = "tinkay";

interface WidgetInfo {
  clave: string;
  nombre: string;
  descripcion: string;
  ruta: string;
  icono: LucideIcon;
  grupo: "operacion" | "configuracion";
  seccion?: "Operación Diaria" | "Ventas y Clientes" | "Exequiales IESS" | "Catálogo y Finanzas";
  etiqueta?: string;
}

const MODULOS_TINKAY: Record<string, WidgetInfo> = {
  estadisticas_ecommerce: {
    clave: "estadisticas_ecommerce",
    nombre: "Estadísticas de la Tienda",
    descripcion: "Visitas a la web, registros de clientes, compras confirmadas y clics a WhatsApp.",
    ruta: "/panel/estadisticas",
    icono: BarChart3,
    grupo: "operacion",
    seccion: "Catálogo y Finanzas",
    etiqueta: "Resumen",
  },
  consola_chat: {
    clave: "consola_chat",
    nombre: "Chat Ventas",
    descripcion: "Atiende mensajes web, WhatsApp, Messenger e Instagram junto con la asistente Mía (ARIA).",
    ruta: "/panel/conversaciones",
    icono: MessageSquare,
    grupo: "operacion",
    seccion: "Ventas y Clientes",
    etiqueta: "En vivo",
  },
  directorio_contactos: {
    clave: "directorio_contactos",
    nombre: "Contactos WhatsApp",
    descripcion: "Importa libretas (.vcf, .csv, Excel), depura duplicados y administra teléfonos de ventas.",
    ruta: "/panel/contactos",
    icono: Users,
    grupo: "operacion",
    seccion: "Ventas y Clientes",
  },
  chat_equipo: {
    clave: "chat_equipo",
    nombre: "Chat del Equipo",
    descripcion: "Mensajes internos entre Ventas, Taller y Delivery con fotos y menciones.",
    ruta: "/panel/chat-equipo",
    icono: Users,
    grupo: "operacion",
    seccion: "Operación Diaria",
  },
  envio_pedidos_taller: {
    clave: "envio_pedidos_taller",
    nombre: "Enviar Pedidos",
    descripcion: "Envía órdenes al Taller, registra llamadas de Exequiales o carga pedidos manualmente.",
    ruta: "/panel/envio-pedidos",
    icono: Send,
    grupo: "operacion",
    seccion: "Operación Diaria",
    etiqueta: "Despacho",
  },
  taller_floral: {
    clave: "taller_floral",
    nombre: "Taller Floral",
    descripcion: "Revisa los arreglos que debes armar hoy y marca cuando estén listos para entrega.",
    ruta: "/panel/taller",
    icono: Hammer,
    grupo: "operacion",
    seccion: "Operación Diaria",
  },
  galeria_inmediata: {
    clave: "galeria_inmediata",
    nombre: "Entrega Inmediata (1–2h)",
    descripcion: "Publica fotos de arreglos recién hechos para venderlos el mismo día en tienda y chat.",
    ruta: "/panel/entrega-inmediata",
    icono: Zap,
    grupo: "operacion",
    seccion: "Operación Diaria",
  },
  inventario_rosas: {
    clave: "inventario_rosas",
    nombre: "Inventario de Rosas",
    descripcion: "Sube fotos de bonches para que ARIA cuente colores y mantenga el stock al día.",
    ruta: "/panel/inventario-rosas",
    icono: Flower2,
    grupo: "operacion",
    seccion: "Operación Diaria",
  },
  confirmacion_entregas: {
    clave: "confirmacion_entregas",
    nombre: "Reportar Entrega",
    descripcion: "Asistente rápido en celular para registrar sala, foto con GPS y enviar al grupo.",
    ruta: "/panel/entregas",
    icono: MapPinCheck,
    grupo: "operacion",
    seccion: "Exequiales IESS",
  },
  admin_exequiales: {
    clave: "admin_exequiales",
    nombre: "Administrar e Informes",
    descripcion: "Revisa entregas por lista o calendario, completa datos faltantes y descarga informes IESS.",
    ruta: "/panel/exequiales-admin",
    icono: ClipboardList,
    grupo: "operacion",
    seccion: "Exequiales IESS",
  },
  pedidos_tienda: {
    clave: "pedidos_tienda",
    nombre: "Pedidos de Tienda",
    descripcion: "Órdenes de la web con dedicatoria, ubicación de entrega y estado de preparación.",
    ruta: "/panel/pedidos",
    icono: ClipboardList,
    grupo: "operacion",
    seccion: "Ventas y Clientes",
  },
  facturacion_electronica: {
    clave: "facturacion_electronica",
    nombre: "Facturación",
    descripcion: "Emite facturas electrónicas, valida transferencias bancarias y descarga RIDE SRI.",
    ruta: "/panel/facturacion",
    icono: Receipt,
    grupo: "operacion",
    seccion: "Catálogo y Finanzas",
  },
  gastos_proveedores: {
    clave: "gastos_proveedores",
    nombre: "Gastos y Proveedores",
    descripcion: "Registra gastos diarios con lectura IA de comprobantes y administra proveedores.",
    ruta: "/panel/gastos",
    icono: Receipt,
    grupo: "operacion",
    seccion: "Catálogo y Finanzas",
    etiqueta: "IA",
  },
  catalogo_productos: {
    clave: "catalogo_productos",
    nombre: "Catálogo Floral",
    descripcion: "Administra arreglos, tamaños, colores disponibles y precios de la tienda.",
    ruta: "/panel/catalogo-productos",
    icono: ShoppingBag,
    grupo: "operacion",
    seccion: "Catálogo y Finanzas",
  },
  gestion_usuarios: {
    clave: "gestion_usuarios",
    nombre: "Usuarios y Roles",
    descripcion: "Invita al equipo y define qué ve cada perfil (Ventas, Taller, Delivery o Admin).",
    ruta: "/panel/usuarios",
    icono: Users,
    grupo: "operacion",
    seccion: "Catálogo y Finanzas",
  },
  testimonios_clientes: {
    clave: "testimonios_clientes",
    nombre: "Testimonios",
    descripcion: "Capturas de clientes felices y fotos reales de arreglos entregados.",
    ruta: "/panel/testimonios",
    icono: MessageSquareHeart,
    grupo: "operacion",
    seccion: "Ventas y Clientes",
  },
  configuracion_negocio: {
    clave: "configuracion_negocio",
    nombre: "Datos de la Floristería",
    descripcion: "Identificación fiscal (RUC), nombre comercial, razón social y correo operativo.",
    ruta: "/panel/configuracion",
    icono: Building2,
    grupo: "configuracion",
  },
  configuracion_facturacion_sri: {
    clave: "configuracion_facturacion_sri",
    nombre: "Parámetros de Facturación SRI",
    descripcion: "RUC, régimen RIMPE/General, serie 001-001, secuenciales y firma electrónica .p12 en Vault.",
    ruta: "/panel/facturacion-sri",
    icono: FileCheck2,
    grupo: "configuracion",
    etiqueta: "SRI / Firma .p12",
  },
  configuracion_logistica: {
    clave: "configuracion_logistica",
    nombre: "Envíos, Zonas y Cobertura",
    descripcion: "Polígono de Envío Gratis (Centro-Norte), zonas de Pichincha y tarifa por km adicional.",
    ruta: "/panel/logistica",
    icono: Truck,
    grupo: "configuracion",
    etiqueta: "Pichincha / GPS",
  },
  pasarelas_pago: {
    clave: "pasarelas_pago",
    nombre: "Pasarela de Pagos (PLUX / Payphone)",
    descripcion: "Credenciales propias de Tinkay Floristería para cobros con tarjeta, abono 70% de eventos y webhook.",
    ruta: "/panel/pasarelas",
    icono: CreditCard,
    grupo: "configuracion",
    etiqueta: "PLUX / Tarjeta",
  },
  configuracion_aria: {
    clave: "configuracion_aria",
    nombre: "Agente Conversacional ARIA (Mía)",
    descripcion: "URL base, ID del agente y API Key cifrada en Supabase Vault para el chat en vivo.",
    ruta: "/panel/aria",
    icono: Bot,
    grupo: "configuracion",
    etiqueta: "Vault / IA",
  },
  configuracion_marketing_meta: {
    clave: "configuracion_marketing_meta",
    nombre: "Marketing & Meta (Pixel / Catálogo)",
    descripcion: "Meta Pixel, Conversions API (CAPI) en Vault, feed de catálogo Facebook/WhatsApp y atribución ARIA.",
    ruta: "/panel/marketing-meta",
    icono: Megaphone,
    grupo: "configuracion",
    etiqueta: "Meta Ads / Catálogo",
  },
  servidor_correo: {
    clave: "servidor_correo",
    nombre: "Servidor de Correo (SMTP)",
    descripcion: "Credenciales de despacho para códigos de seguridad, alertas y confirmaciones.",
    ruta: "/panel/correo",
    icono: Mail,
    grupo: "configuracion",
  },
  tokens_mcp: {
    clave: "tokens_mcp",
    nombre: "Tokens & Servidor MCP",
    descripcion: "Credenciales API para integrar el catálogo floral con WhatsApp, n8n y agentes externos.",
    ruta: "/panel/tokens-mcp",
    icono: KeyRound,
    grupo: "configuracion",
  },
};

interface AccesoRapidoMenuPrincipal {
  clave: string;
  titulo: string;
  subtitulo: string;
  ruta: string;
  icono: LucideIcon;
  fondoIcono: string;
  colorIcono: string;
  bordeAcento: string;
}

const ACCESOS_RAPIDOS_MENU_PRINCIPAL: AccesoRapidoMenuPrincipal[] = [
  {
    clave: "consola_chat",
    titulo: "Chat Ventas",
    subtitulo: "Atender chats y ventas en vivo",
    ruta: "/panel/conversaciones",
    icono: MessageSquare,
    fondoIcono: "#EEF5F0",
    colorIcono: "#2F4737",
    bordeAcento: "#2F4737",
  },
  {
    clave: "confirmacion_entregas",
    titulo: "Entregas Exequiales",
    subtitulo: "Reportar foto por sala o solo foto",
    ruta: "/panel/entregas",
    icono: MapPinCheck,
    fondoIcono: "#FDF6E7",
    colorIcono: "#8C641C",
    bordeAcento: "#C8A25A",
  },
  {
    clave: "taller_floral",
    titulo: "Taller",
    subtitulo: "Ver pedidos y producción del día",
    ruta: "/panel/taller",
    icono: Hammer,
    fondoIcono: "#F4F1EC",
    colorIcono: "#443B32",
    bordeAcento: "#847D74",
  },
  {
    clave: "gastos_proveedores",
    titulo: "Registrar Gasto",
    subtitulo: "Subir recibo IA o ingreso manual",
    ruta: "/panel/gastos?nuevo=1",
    icono: Receipt,
    fondoIcono: "#F8ECF0",
    colorIcono: "#8C2D4F",
    bordeAcento: "#8C2D4F",
  },
];

const CLAVES_ACCESO_RAPIDO = new Set(ACCESOS_RAPIDOS_MENU_PRINCIPAL.map((a) => a.clave));

const DESCRIPCION_BANNER_POR_ROL: Record<string, { subtitulo: string; descripcion: string }> = {
  SUPERADMIN: {
    subtitulo: "Menú Principal · Administración Tinkay",
    descripcion:
      "Accesos rápidos para operar Chat Ventas, Entregas Exequiales y Taller, además de configuración y reportes.",
  },
  ADMINISTRADOR: {
    subtitulo: "Menú Principal · Administración Tinkay",
    descripcion:
      "Accesos rápidos para operar Chat Ventas, Entregas Exequiales y Taller, además de configuración y reportes.",
  },
  OPERADOR: {
    subtitulo: "Menú Principal · Taller y Operación",
    descripcion:
      "Accesos rápidos para operar Chat Ventas, Entregas Exequiales y Taller.",
  },
  VENTAS: {
    subtitulo: "Portal Comercial & Ventas",
    descripcion:
      "Gestiona pedidos de tienda, proformas de eventos (variaciones V2/V3), catálogo floral y reseñas de clientes.",
  },
  DELIVERY: {
    subtitulo: "Portal de Despachos & Delivery",
    descripcion:
      "Consulta los pedidos programados para entrega, destinatarios, horarios y abre la navegación GPS en Waze o Google Maps.",
  },
  CLIENTE: {
    subtitulo: "Portal de Clientes · Tinkay",
    descripcion:
      "Consulta el historial de tus compras, revisa el estado de entrega de tus arreglos florales y gestiona tus proformas de eventos.",
  },
};

export default async function PaginaPanel() {
  const ctx = await obtenerContextoAccesoTinkay();
  const { perfil, rolPrincipal, esAdminTienda, esCliente, clavesAutorizadas } = ctx;

  // Aterrizaje directo por rol (Ventas -> Conversaciones, Taller -> Taller, Delivery -> Entregas)
  const rutaDirecta = obtenerRutaAterrizajePorRolTinkay(rolPrincipal);
  if (rutaDirecta) {
    redirect(rutaDirecta);
  }

  const nombre = perfil?.usu_nombres || perfil?.usu_correo || "";
  const saludo = perfil ? await obtenerSaludo(perfil.usu_id, nombre, NEGOCIO) : null;
  const infoBanner = DESCRIPCION_BANNER_POR_ROL[rolPrincipal] ?? DESCRIPCION_BANNER_POR_ROL.CLIENTE!;

  // Si es CLIENTE, mostrar su espacio nativo de E-Commerce (Pedidos + Entrega + Factura, Carrito, Proformas editables y Promociones)
  if (esCliente) {
    const [resExpediente, resInmediata, campanas] = await Promise.all([
      obtenerExpedientePedidosClienteAction(NEGOCIO),
      listarEntregaInmediataAction(NEGOCIO).catch(() => ({ ok: true as const, items: [] })),
      obtenerCampanasInformativasAction({ negocio: NEGOCIO, audiencia: "CLIENTES" }).catch(
        () => []
      ),
    ]);

    return (
      <EspacioClienteEcommerceTinkay
        saludo={saludo ?? `Qué bueno verte, ${nombre}`}
        nombreCliente={nombre}
        registrosIniciales={resExpediente.ok ? resExpediente.registros : []}
        emisorSri={
          resExpediente.ok
            ? resExpediente.emisorSri
            : obtenerEmisorDefectoPorNegocio(NEGOCIO)
        }
        entregaInmediataInicial={resInmediata.ok ? resInmediata.items : []}
        campanasInformativas={campanas}
      />
    );
  }

  const [resMisProformas, resEstadisticasAdmin] = await Promise.all([
    perfil
      ? obtenerMisProformasEventoAction(NEGOCIO)
      : Promise.resolve({ ok: true as const, proformas: [] }),
    esAdminTienda
      ? obtenerEstadisticasEcommerceAction({ negocio: NEGOCIO, preset: "7D" }).catch(() => ({
          ok: false as const,
          error: "",
        }))
      : Promise.resolve({ ok: false as const, error: "" }),
  ]);
  const misProformas = resMisProformas.ok ? resMisProformas.proformas : [];
  const datosEstadisticasAdmin = resEstadisticasAdmin.ok ? resEstadisticasAdmin.datos : null;

  // Vista para Personal de Tienda (OPERADOR, ADMINISTRADOR, SUPERADMIN)
  const accesosRapidosDisponibles = ACCESOS_RAPIDOS_MENU_PRINCIPAL.filter((item) =>
    clavesAutorizadas.has(item.clave)
  );
  const modulosDisponibles = Object.values(MODULOS_TINKAY).filter(
    (m) =>
      clavesAutorizadas.has(m.clave) ||
      (esAdminTienda &&
        (m.clave === "facturacion_electronica" || m.clave === "configuracion_facturacion_sri"))
  );
  const modulosOperacionSecundarios = modulosDisponibles.filter(
    (m) => m.grupo === "operacion" && !CLAVES_ACCESO_RAPIDO.has(m.clave)
  );
  const modulosConfiguracion = modulosDisponibles.filter((m) => m.grupo === "configuracion");
  const totalModulosAdicionales = modulosOperacionSecundarios.length + modulosConfiguracion.length;
  const ordenSecciones = [
    "Operación Diaria",
    "Ventas y Clientes",
    "Exequiales IESS",
    "Catálogo y Finanzas",
  ] as const;

  return (
    <div style={{ maxWidth: "1120px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Cabecera Sobria y Editorial del Menú Principal */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E6E2DA",
          borderRadius: "12px",
          padding: "clamp(14px, 2.8vw, 20px) clamp(14px, 3vw, 22px)",
          color: "#1F1C19",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h1 style={{ fontSize: "1.12rem", fontWeight: 600, margin: "0 0 4px 0", color: "#1F1C19" }}>
              {saludo ?? `Hola, ${nombre}`}
            </h1>
            <p style={{ margin: 0, fontSize: "0.81rem", color: "#57524C", maxWidth: "640px", lineHeight: 1.45 }}>
              {infoBanner.descripcion}
            </p>
          </div>
          {esAdminTienda && modulosConfiguracion.length > 0 && (
            <Link
              href="/panel/configuracion"
              title="Abrir parámetros e integraciones de tienda"
              aria-label="Configuración"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "8px 14px",
                borderRadius: "8px",
                background: "#F8F7F4",
                border: "1px solid #D5CFC4",
                color: "#1F1C19",
                textDecoration: "none",
                fontSize: "0.8rem",
                fontWeight: 600,
              }}
            >
              <Settings size={14} />
              <span>Configuración</span>
            </Link>
          )}
        </div>
      </div>

      {/* Bloque protagonista: Accesos Rápidos del Menú Principal */}
      {accesosRapidosDisponibles.length > 0 && (
        <section style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <h2
              style={{
                fontSize: "0.78rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.07em",
                margin: 0,
                color: "#2F4737",
              }}
            >
              Accesos Rápidos
            </h2>
            <span style={{ fontSize: "0.76rem", color: "#847D74" }}>
              Operación diaria inmediata
            </span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(240px, 100%), 1fr))",
              gap: "12px",
            }}
          >
            {accesosRapidosDisponibles.map((acceso) => {
              const Icono = acceso.icono;
              return (
                <Link
                  key={acceso.clave}
                  href={acceso.ruta}
                  title={`Ir a ${acceso.titulo}`}
                  aria-label={acceso.titulo}
                  style={{
                    textDecoration: "none",
                    background: "#FFFFFF",
                    borderRadius: "14px",
                    padding: "18px 20px",
                    border: "1px solid #DFD9CF",
                    boxShadow: "0 4px 14px rgba(31, 28, 25, 0.04)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "14px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "14px", minWidth: 0 }}>
                    <div
                      style={{
                        width: "46px",
                        height: "46px",
                        borderRadius: "12px",
                        background: acceso.fondoIcono,
                        color: acceso.colorIcono,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <Icono size={22} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "1rem",
                          fontWeight: 700,
                          color: "#1F1C19",
                          lineHeight: 1.25,
                          marginBottom: "3px",
                        }}
                      >
                        {acceso.titulo}
                      </div>
                      <div
                        style={{
                          fontSize: "0.78rem",
                          color: "#6E6861",
                          lineHeight: 1.35,
                        }}
                      >
                        {acceso.subtitulo}
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "999px",
                      background: "#F6F4F0",
                      color: "#2F4737",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <ArrowRight size={16} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Resumen rápido de uso del E-Commerce para Administradores */}
      {esAdminTienda && (
        <ResumenEstadisticasAdminWidget
          datos={datosEstadisticasAdmin}
          rutaDetalle="/panel/estadisticas"
        />
      )}

      {/* Mis Proformas de Eventos y Pedidos personales si tuviese */}
      <ListaMisProformasCliente proformasIniciales={misProformas} />

      {/* Módulos adicionales y configuración colapsados para mantener limpio el Menú Principal */}
      {totalModulosAdicionales > 0 && (
        <details
          style={{
            background: "#FAF8F4",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "12px 16px",
          }}
        >
          <summary
            style={{
              cursor: "pointer",
              fontSize: "0.84rem",
              fontWeight: 700,
              color: "#2F4737",
              listStylePosition: "inside",
            }}
          >
            Más módulos de operación y configuración ({totalModulosAdicionales})
          </summary>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px", marginTop: "14px" }}>
            {ordenSecciones.map((secNombre) => {
              const modulosSec = modulosOperacionSecundarios.filter(
                (m) => m.seccion === secNombre
              );
              if (modulosSec.length === 0) return null;
              return (
                <section key={secNombre} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <h2 style={{ fontSize: "0.76rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.07em", margin: 0, color: "#57524C" }}>
                    {secNombre}
                  </h2>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(265px, 100%), 1fr))", gap: "12px" }}>
                    {modulosSec.map((mod) => (
                      <TarjetaModuloPanel key={mod.clave} mod={mod} />
                    ))}
                  </div>
                </section>
              );
            })}

            {modulosConfiguracion.length > 0 && (
              <section style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: "8px" }}>
                  <h2 style={{ fontSize: "0.76rem", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.07em", margin: 0, color: "#57524C" }}>
                    Configuración
                  </h2>
                  <span style={{ fontSize: "0.74rem", color: "#847D74" }}>Parámetros del sistema</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(240px, 100%), 1fr))", gap: "12px" }}>
                  {modulosConfiguracion.map((mod) => (
                    <TarjetaModuloPanel key={mod.clave} mod={mod} />
                  ))}
                </div>
              </section>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

function TarjetaModuloPanel({ mod }: { mod: WidgetInfo }) {
  const Icono = mod.icono;
  return (
    <Link
      href={mod.ruta}
      style={{
        textDecoration: "none",
        background: "#FFFFFF",
        borderRadius: "11px",
        padding: "16px 18px",
        border: "1px solid #E6E2DA",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "11px",
          }}
        >
          <div
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "8px",
              background: "#F6F4F0",
              border: "1px solid #E6E2DA",
              color: "#221E1B",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icono size={16} />
          </div>
          {mod.etiqueta && (
            <span
              style={{
                fontSize: "0.68rem",
                fontWeight: 600,
                padding: "2px 8px",
                borderRadius: "999px",
                background: "#F8F7F4",
                color: "#57524C",
                border: "1px solid #E6E2DA",
              }}
            >
              {mod.etiqueta}
            </span>
          )}
        </div>
        <h3 style={{ fontSize: "0.88rem", fontWeight: 600, color: "#1F1C19", margin: "0 0 5px 0" }}>
          {mod.nombre}
        </h3>
        <p style={{ fontSize: "0.78rem", color: "#6E6861", margin: 0, lineHeight: 1.45 }}>
          {mod.descripcion}
        </p>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "5px",
          marginTop: "14px",
          fontSize: "0.76rem",
          fontWeight: 600,
          color: "#2F4737",
        }}
      >
        Abrir
        <ArrowRight size={13} />
      </div>
    </Link>
  );
}
