import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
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
  ShoppingBag,
  Sparkles,
  Truck,
  Users,
  MessageSquareHeart,
  Plus,
  Zap,
  type LucideIcon,
} from "lucide-react";
import {
  ResumenEstadisticasAdminWidget,
  evaluarRequiereAtencionHumanaConversacion,
  obtenerConsolaTallerYDespachoAction,
  obtenerFechaHoyEcuadorYmd,
  obtenerTableroOmnicanalAction,
  type OrdenTrabajoTaller,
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

export const metadata: Metadata = { title: "Inicio — Panel Tinkay" };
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
  ventas_manuales: {
    clave: "ventas_manuales",
    nombre: "Ventas del Local",
    descripcion: "Registra ventas del local en modo simple o con comprobante leído por ARIA y consulta KPIs.",
    ruta: "/panel/ventas",
    icono: Receipt,
    grupo: "operacion",
    seccion: "Catálogo y Finanzas",
    etiqueta: "IA",
  },
  cuentas_por_cobrar: {
    clave: "cuentas_por_cobrar",
    nombre: "Cuentas por Cobrar",
    descripcion: "Cartera pendiente de clientes VIP con crédito y liquidaciones quincenales de Exequiales IESS.",
    ruta: "/panel/cuentas-por-cobrar",
    icono: CreditCard,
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
    titulo: "Chats",
    subtitulo: "Atender chats y ventas en vivo",
    ruta: "/panel/conversaciones",
    icono: MessageSquare,
    fondoIcono: "#EEF5F0",
    colorIcono: "#2F4737",
    bordeAcento: "#2F4737",
  },
  {
    clave: "confirmacion_entregas",
    titulo: "Reportar entrega exequial",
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
    titulo: "Registrar gasto",
    subtitulo: "Subir recibo IA o ingreso manual",
    ruta: "/panel/gastos?nuevo=1",
    icono: Receipt,
    fondoIcono: "#F8ECF0",
    colorIcono: "#8C2D4F",
    bordeAcento: "#8C2D4F",
  },
  {
    clave: "ventas_manuales",
    titulo: "Registrar venta",
    subtitulo: "Venta local o transferencia IA",
    ruta: "/panel/ventas?nuevo=1",
    icono: Receipt,
    fondoIcono: "#EBF7F0",
    colorIcono: "#1D6F42",
    bordeAcento: "#1D6F42",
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

  const puedeVerTaller =
    clavesAutorizadas.has("taller_floral") ||
    clavesAutorizadas.has("envio_pedidos_taller") ||
    clavesAutorizadas.has("pedidos_tienda");

  const [resMisProformas, resEstadisticasAdmin, resTaller] = await Promise.all([
    perfil
      ? obtenerMisProformasEventoAction(NEGOCIO)
      : Promise.resolve({ ok: true as const, proformas: [] }),
    esAdminTienda
      ? obtenerEstadisticasEcommerceAction({ negocio: NEGOCIO, preset: "7D" }).catch(() => ({
          ok: false as const,
          error: "",
        }))
      : Promise.resolve({ ok: false as const, error: "" }),
    puedeVerTaller
      ? obtenerConsolaTallerYDespachoAction(NEGOCIO).catch(() => null)
      : Promise.resolve(null),
  ]);
  const misProformas = resMisProformas.ok ? resMisProformas.proformas : [];
  const datosEstadisticasAdmin = resEstadisticasAdmin.ok ? resEstadisticasAdmin.datos : null;
  const ordenesTaller: OrdenTrabajoTaller[] =
    resTaller && resTaller.ok ? resTaller.datos.ordenes : [];

  // ── Resumen del día (todo se calcula aquí; al navegador solo viajan los números) ──
  const hoy = obtenerFechaHoyEcuadorYmd();
  const vigentes = ordenesTaller.filter((o) => o.estadoTaller !== "ANULADO");
  const porEnviar = vigentes.filter((o) => o.estadoTaller === "PENDIENTE_ENVIO");
  const enTaller = vigentes.filter(
    (o) => o.estadoTaller === "ENVIADO_TALLER" || o.estadoTaller === "EN_PREPARACION"
  );
  const enTallerHoy = enTaller.filter((o) => (o.fechaEntrega || "").slice(0, 10) === hoy).length;
  const atrasados = vigentes.filter(
    (o) =>
      o.estadoTaller !== "ENTREGADO" &&
      Boolean(o.fechaEntrega) &&
      o.fechaEntrega.slice(0, 10) < hoy
  ).length;
  const porCobrar = vigentes.filter(
    (o) => esPendientePago(o) && o.estadoTaller !== "ENTREGADO"
  );
  const montoPorCobrar = porCobrar.reduce((acc, o) => acc + (Number(o.totalUsd) || 0), 0);
  const entregasHoy = vigentes
    .filter((o) => (o.fechaEntrega || "").slice(0, 10) === hoy)
    .map((o) => ({ orden: o, hora: horaEntregaOrden(o) }))
    .sort((a, b) => a.hora.localeCompare(b.hora));

  const tarjetasAtencion: TarjetaAtencion[] = [];
  if (clavesAutorizadas.has("envio_pedidos_taller")) {
    tarjetasAtencion.push({
      clave: "por_enviar",
      titulo: "Por enviar al taller",
      valor: porEnviar.length,
      detalle: porEnviar.length === 1 ? "1 venta lista para despachar" : `${porEnviar.length} ventas listas para despachar`,
      accion: "Enviar",
      ruta: "/panel/envio-pedidos",
      tono: porEnviar.length > 0 ? "aviso" : "neutro",
    });
  }
  if (clavesAutorizadas.has("taller_floral")) {
    tarjetasAtencion.push({
      clave: "en_taller",
      titulo: "En el taller",
      valor: enTaller.length,
      detalle:
        atrasados > 0
          ? `${enTallerHoy} para hoy · ${atrasados} atrasado${atrasados === 1 ? "" : "s"}`
          : `${enTallerHoy} para hoy`,
      accion: "Ver cola",
      ruta: "/panel/taller",
      tono: atrasados > 0 ? "alerta" : "neutro",
    });
  }
  if (clavesAutorizadas.has("pedidos_tienda")) {
    tarjetasAtencion.push({
      clave: "por_cobrar",
      titulo: "Pendiente de pago",
      valor: porCobrar.length,
      detalle: porCobrar.length > 0 ? `${formatearUsd(montoPorCobrar)} por cobrar` : "Todo cobrado",
      accion: "Revisar",
      ruta: "/panel/pedidos",
      tono: porCobrar.length > 0 ? "aviso" : "neutro",
    });
  }
  const pendientesHoy =
    porEnviar.length + atrasados + porCobrar.length;
  const fechaLarga = new Intl.DateTimeFormat("es-EC", {
    timeZone: "America/Guayaquil",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
  const fechaCapitalizada = fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1);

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

  const estiloTituloSeccion = {
    fontSize: "0.78rem",
    fontWeight: 600,
    textTransform: "uppercase" as const,
    letterSpacing: "0.06em",
    margin: 0,
    color: "#6E675F",
  };

  return (
    <div style={{ maxWidth: "1120px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* 1. Encabezado: saludo, fecha y acción principal */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0, color: "#1F1C19", letterSpacing: "-0.01em" }}>
            {saludo ?? `Hola, ${nombre}`}
          </h1>
          <p style={{ margin: 0, fontSize: "0.875rem", color: "#57524C" }}>
            {fechaCapitalizada}
            {puedeVerTaller &&
              (pendientesHoy > 0
                ? ` · ${pendientesHoy} ${pendientesHoy === 1 ? "pendiente necesita" : "pendientes necesitan"} tu atención`
                : " · Todo al día")}
          </p>
        </div>
        {clavesAutorizadas.has("envio_pedidos_taller") && (
          <Link
            href="/panel/envio-pedidos?vista=cargar_manual"
            prefetch={false}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              minHeight: "40px",
              padding: "0 16px",
              borderRadius: "10px",
              background: "#221E1B",
              color: "#FAF8F5",
              textDecoration: "none",
              fontSize: "0.875rem",
              fontWeight: 600,
            }}
          >
            <Plus size={16} />
            <span>Nuevo pedido</span>
          </Link>
        )}
      </div>

      {/* 2. Accesos rápidos primero */}
      {accesosRapidosDisponibles.length > 0 && (
        <section
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "14px",
            padding: "14px 16px",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <h2 style={{ margin: "0 2px", fontSize: "1rem", fontWeight: 600, color: "#1F1C19" }}>
            Accesos rápidos
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(210px, 100%), 1fr))",
              gap: "8px",
            }}
          >
            {accesosRapidosDisponibles.map((acceso) => {
              const Icono = acceso.icono;
              return (
                <Link
                  key={acceso.clave}
                  href={acceso.ruta}
                  prefetch={false}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    minHeight: "46px",
                    padding: "6px 10px",
                    borderRadius: "10px",
                    border: "1px solid #EFEBE4",
                    background: "#FAF8F5",
                    textDecoration: "none",
                    color: "#1F1C19",
                    fontSize: "0.875rem",
                    fontWeight: 500,
                  }}
                >
                  <span
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "9px",
                      background: "#FFFFFF",
                      border: "1px solid #E6E2DA",
                      color: "#3A3530",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Icono size={17} />
                  </span>
                  <span style={{ minWidth: 0 }}>{acceso.titulo}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. Requiere atención */}
      {(tarjetasAtencion.length > 0 || clavesAutorizadas.has("consola_chat")) && (
        <section style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <h2 style={estiloTituloSeccion}>Requiere atención</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(168px, 100%), 1fr))",
              gap: "12px",
            }}
          >
            {clavesAutorizadas.has("consola_chat") && (
              <Suspense
                fallback={
                  <TarjetaAtencionPanel
                    t={{
                      clave: "chats",
                      titulo: "Chats que esperan respuesta",
                      valor: "…",
                      detalle: "Contando conversaciones…",
                      accion: "Responder",
                      ruta: "/panel/conversaciones",
                      tono: "neutro",
                    }}
                  />
                }
              >
                <TarjetaChatsPendientes />
              </Suspense>
            )}
            {tarjetasAtencion.map((t) => (
              <TarjetaAtencionPanel key={t.clave} t={t} />
            ))}
          </div>
        </section>
      )}

      {/* 4. Entregas de hoy */}
      {puedeVerTaller && (
        <section
          style={{
            minWidth: 0,
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "14px",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              padding: "14px 18px",
              borderBottom: "1px solid #EFEBE4",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "1rem", fontWeight: 600, color: "#1F1C19" }}>
              Entregas de hoy
            </h2>
            <Link
              href="/panel/envio-pedidos?vista=calendario"
              prefetch={false}
              style={{ fontSize: "0.82rem", fontWeight: 600, color: "#2F4737", textDecoration: "none" }}
            >
              Ver calendario
            </Link>
          </div>
          {entregasHoy.length === 0 ? (
            <p style={{ margin: 0, padding: "18px", fontSize: "0.875rem", color: "#6E675F" }}>
              No hay entregas programadas para hoy.
            </p>
          ) : (
            entregasHoy.map(({ orden, hora }) => {
              const estado = estadoVisibleOrden(orden);
              return (
                <div
                  key={orden.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(56px, auto) minmax(0, 1fr) auto",
                    gap: "14px",
                    alignItems: "center",
                    padding: "12px 18px",
                    borderBottom: "1px solid #F1EEE8",
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: "#1F1C19",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {hora || "—"}
                  </span>
                  <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
                    <span
                      style={{
                        fontSize: "0.875rem",
                        fontWeight: 500,
                        color: "#1F1C19",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {orden.productoResumen || "Arreglo"}
                    </span>
                    <span style={{ fontSize: "0.78rem", color: "#6E675F" }}>
                      {orden.codigo}
                      {destinoOrden(orden) ? ` · ${destinoOrden(orden)}` : ""}
                    </span>
                  </div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      padding: "4px 10px",
                      borderRadius: "999px",
                      whiteSpace: "nowrap",
                      background: TONOS_ESTADO[estado.tono].fondo,
                      color: TONOS_ESTADO[estado.tono].texto,
                      border: `1px solid ${TONOS_ESTADO[estado.tono].borde}`,
                    }}
                  >
                    {estado.texto}
                  </span>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* 4. Tienda en línea (administradores) */}
      {esAdminTienda && (
        <ResumenEstadisticasAdminWidget
          datos={datosEstadisticasAdmin}
          rutaDetalle="/panel/estadisticas"
        />
      )}

      {/* Mis Proformas de Eventos y Pedidos personales si tuviese */}
      <ListaMisProformasCliente proformasIniciales={misProformas} />

      {/* Directorio completo de módulos (el menú lateral ya los muestra; esto queda como mapa) */}
      {totalModulosAdicionales > 0 && (
        <details
          style={{
            background: "#FFFFFF",
            border: "1px solid #E6E2DA",
            borderRadius: "12px",
            padding: "12px 16px",
          }}
        >
          <summary
            style={{
              cursor: "pointer",
              fontSize: "0.84rem",
              fontWeight: 600,
              color: "#3A3530",
              listStylePosition: "inside",
            }}
          >
            Todos los módulos ({totalModulosAdicionales})
          </summary>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px", marginTop: "14px" }}>
            {ordenSecciones.map((secNombre) => {
              const modulosSec = modulosOperacionSecundarios.filter(
                (m) => m.seccion === secNombre
              );
              if (modulosSec.length === 0) return null;
              return (
                <section key={secNombre} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  <h2 style={estiloTituloSeccion}>{secNombre}</h2>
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
                <h2 style={estiloTituloSeccion}>Configuración</h2>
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

// ── Inicio "Hoy": piezas del resumen del día ─────────────────────────────────

interface TarjetaAtencion {
  clave: string;
  titulo: string;
  valor: number | string;
  detalle: string;
  accion: string;
  ruta: string;
  tono: "alerta" | "aviso" | "neutro";
}

const PUNTO_TONO: Record<TarjetaAtencion["tono"], string> = {
  alerta: "#C8463E",
  aviso: "#C7922F",
  neutro: "#9C958C",
};

type TonoEstado = "ok" | "aviso" | "neutro" | "alerta";

const TONOS_ESTADO: Record<TonoEstado, { fondo: string; texto: string; borde: string }> = {
  ok: { fondo: "#F2F6F3", texto: "#2B4A36", borde: "#CEDDD3" },
  aviso: { fondo: "#FBF6EC", texto: "#7A5A1E", borde: "#EAD9B5" },
  neutro: { fondo: "#F4F2EE", texto: "#3A3530", borde: "#DDD8CE" },
  alerta: { fondo: "#FAF2F2", texto: "#8A2E2E", borde: "#E5CACA" },
};

// estadoPago llega como ota_estado_pago (PENDIENTE/PAGADO) o como prf_estado de la
// proforma (PENDIENTE_PAGO, VALIDADO, ABONADO, CONVENIO_IESS…): ver
// com_fn_obtener_consola_taller_y_despacho.
const ESTADOS_PAGO_PENDIENTE = new Set(["PENDIENTE", "PENDIENTE_PAGO"]);

function esPendientePago(o: OrdenTrabajoTaller): boolean {
  return ESTADOS_PAGO_PENDIENTE.has((o.estadoPago || "").toUpperCase());
}

function formatearUsd(monto: number): string {
  return `$${monto.toFixed(2)}`;
}

function horaEntregaOrden(o: OrdenTrabajoTaller): string {
  const exacta = (o.horaEspecifica || "").trim();
  if (/^\d{1,2}:\d{2}/.test(exacta)) return exacta.slice(0, 5).padStart(5, "0");
  const franja = (o.franjaHoraria || "").match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
  if (franja) return `${franja[1]!.padStart(5, "0")}–${franja[2]!.padStart(5, "0")}`;
  return exacta || "";
}

function destinoOrden(o: OrdenTrabajoTaller): string {
  if (o.retiroEnLocal) return "Retiro en tienda";
  if (o.salaServicio) return `${o.destinatarioFallecido || "Exequiales"} · ${o.salaServicio}`;
  return o.destinatarioFallecido || o.ubicacionEntrega || "";
}

function estadoVisibleOrden(o: OrdenTrabajoTaller): { texto: string; tono: TonoEstado } {
  switch (o.estadoTaller) {
    case "ENTREGADO":
      return { texto: "Entregado", tono: "ok" };
    case "LISTO_ENTREGA":
      return { texto: "Listo para entregar", tono: "ok" };
    case "EN_PREPARACION":
      return { texto: "En preparación", tono: "neutro" };
    case "ENVIADO_TALLER":
      return { texto: "En taller", tono: "neutro" };
    case "PENDIENTE_ENVIO":
      return esPendientePago(o)
        ? { texto: "Pendiente de pago", tono: "aviso" }
        : { texto: "Por enviar", tono: "aviso" };
    default:
      return { texto: "Anulado", tono: "alerta" };
  }
}

function TarjetaAtencionPanel({ t }: { t: TarjetaAtencion }) {
  return (
    <Link
      href={t.ruta}
      prefetch={false}
      style={{
        textDecoration: "none",
        color: "#1F1C19",
        background: "#FFFFFF",
        border: "1px solid #E6E2DA",
        borderRadius: "14px",
        padding: "16px",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
      }}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          fontSize: "0.82rem",
          fontWeight: 500,
          color: "#57524C",
        }}
      >
        <span
          aria-hidden="true"
          style={{ width: "8px", height: "8px", borderRadius: "50%", background: PUNTO_TONO[t.tono], flexShrink: 0 }}
        />
        {t.titulo}
      </span>
      <span style={{ fontSize: "1.85rem", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.1 }}>
        {t.valor}
      </span>
      <span style={{ fontSize: "0.8rem", color: "#6E675F" }}>{t.detalle}</span>
      <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#2F4737", marginTop: "4px" }}>
        {t.accion} →
      </span>
    </Link>
  );
}

/** Conteo de chats en el servidor: al navegador solo viaja el número (no la lista de clientes). */
async function TarjetaChatsPendientes() {
  let esperando = 0;
  let abiertas = 0;
  let disponible = true;
  try {
    const res = await obtenerTableroOmnicanalAction(NEGOCIO);
    if (res.ok) {
      const ahora = Date.now();
      const activas = res.datos.conversaciones.filter((c) => c.estadoAtencion !== "CERRADO");
      abiertas = activas.length;
      esperando = activas.filter(
        (c) => evaluarRequiereAtencionHumanaConversacion(c, ahora).requiere
      ).length;
    } else {
      disponible = false;
    }
  } catch {
    disponible = false;
  }
  return (
    <TarjetaAtencionPanel
      t={{
        clave: "chats",
        titulo: "Chats que esperan respuesta",
        valor: disponible ? esperando : "—",
        detalle: disponible
          ? `${abiertas} conversación${abiertas === 1 ? "" : "es"} abierta${abiertas === 1 ? "" : "s"}`
          : "No se pudo contar ahora",
        accion: "Responder",
        ruta: "/panel/conversaciones",
        tono: disponible && esperando > 0 ? "alerta" : "neutro",
      }}
    />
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
