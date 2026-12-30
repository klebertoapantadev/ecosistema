import { redirect } from "next/navigation";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { SelloCompilacion } from "@eco/primitivas";
import {
  cerrarSesion,
  asegurarMembresiaCliente,
  obtenerPerfilActual,
  obtenerRegistroNegocioDetalle,
} from "@eco/identidad";
import {
  MarcoPanelLateral,
  NavegacionPanelLateral,
  type ItemNavegacionPanel,
} from "@eco/configuracion-negocio";
import { CampanaNotificaciones } from "@eco/notificaciones";
import {
  AlertaInventarioRosasBanner,
  AvisoFallaIa,
  GestorPushChatsOmnicanal,
  obtenerMisProformasEventoAction,
} from "@eco/comercio";
import { PrepararSinConexion } from "@eco/comercio";
import { crearClienteServidor } from "@eco/supabase/servidor";
import { MarcoEcommerceClienteTinkay } from "../../modulos/ecommerce/componentes/MarcoEcommerceClienteTinkay";
import { contarPedidosYProformasCliente } from "../../modulos/ecommerce/estado-cliente";
import {
  ETIQUETAS_ROL_TINKAY,
  ROLES_VISTA_PREVIA_ADMIN_TINKAY,
  obtenerContextoAccesoTinkay,
} from "./acceso-tinkay";
import {
  BannerVistaRolActiva,
  SelectorVistaRolSidebar,
} from "./SelectorVistaRolAdmin";

const NEGOCIO = "tinkay";

// Menú del panel organizado por tareas (propuesta visual 2026-12-17, ver
// gobernanza/productos/tinkay/sistema-visual.md §9). Las `clave` NO cambian:
// son las que habilitan el acceso por rol (seg_widget / seg_rol_widget).
// Las vistas internas de Taller, Enviar al taller y Entrega inmediata ya tienen pestañas
// dentro de la página, por eso no se repiten como subítems aquí. Chats no: cada vista
// (Chats, Compras, Clientes, Respuestas…) es independiente y se abre desde el menú.
const CATALOGO_NAV_TINKAY: Array<ItemNavegacionPanel> = [
  {
    clave: "resumen",
    nombre: "Inicio",
    ruta: "/panel",
    icono: "resumen",
    grupo: "operacion",
    seccion: "inicio",
  },
  // ── PEDIDOS ──
  {
    clave: "taller_floral",
    nombre: "Taller",
    ruta: "/panel/taller",
    icono: "taller",
    grupo: "operacion",
    seccion: "Pedidos",
  },
  {
    clave: "envio_pedidos_taller",
    nombre: "Enviar al taller",
    ruta: "/panel/envio-pedidos",
    icono: "envio_pedidos",
    grupo: "operacion",
    seccion: "Pedidos",
  },
  {
    clave: "pedidos_tienda",
    nombre: "Pedidos tienda",
    ruta: "/panel/pedidos",
    icono: "pedidos",
    grupo: "operacion",
    seccion: "Pedidos",
  },
  {
    clave: "confirmacion_entregas",
    nombre: "Reportar entrega",
    ruta: "/panel/entregas",
    icono: "entregas_gps",
    grupo: "operacion",
    seccion: "Pedidos",
  },
  {
    clave: "admin_exequiales",
    nombre: "Exequiales IESS",
    ruta: "/panel/exequiales-admin",
    icono: "pedidos",
    grupo: "operacion",
    seccion: "Pedidos",
    subitems: [
      { clave: "ex_lista", nombre: "Órdenes", ruta: "/panel/exequiales-admin?vista=lista" },
      { clave: "ex_calendario", nombre: "Calendario", ruta: "/panel/exequiales-admin?vista=calendario" },
      { clave: "ex_informes", nombre: "Informes IESS", ruta: "/panel/exequiales-admin?vista=informes" },
      { clave: "ex_nueva", nombre: "Nueva orden", ruta: "/panel/exequiales-admin?vista=crear_orden" },
    ],
  },
  // ── VENTAS ──
  {
    clave: "consola_chat",
    nombre: "Chats",
    ruta: "/panel/conversaciones",
    icono: "conversaciones",
    grupo: "operacion",
    seccion: "Ventas",
    subitems: [
      { clave: "chat_bandeja", nombre: "Chats", ruta: "/panel/conversaciones?vista=inbox" },
      { clave: "chat_equipo_sub", nombre: "Chat del equipo", ruta: "/panel/chat-equipo" },
      { clave: "chat_compras", nombre: "Compras", ruta: "/panel/conversaciones?vista=compras" },
      { clave: "chat_clientes", nombre: "Clientes", ruta: "/panel/conversaciones?vista=usuarios" },
      { clave: "chat_respuestas", nombre: "Respuestas", ruta: "/panel/conversaciones?vista=respuestas_rapidas" },
      { clave: "chat_simulador", nombre: "Simulador", ruta: "/panel/conversaciones?vista=simulador_ia" },
      { clave: "chat_comisiones", nombre: "Ventas y comisiones", ruta: "/panel/conversaciones?vista=ventas_comisiones" },
      { clave: "chat_estadisticas", nombre: "Estadísticas de chats", ruta: "/panel/conversaciones?vista=estadisticas_uso" },
    ],
  },
  {
    clave: "directorio_contactos",
    nombre: "Contactos",
    ruta: "/panel/contactos",
    icono: "contactos",
    grupo: "operacion",
    seccion: "Ventas",
    subitems: [
      { clave: "con_directorio", nombre: "Directorio", ruta: "/panel/contactos?tab=directorio" },
      { clave: "con_importar", nombre: "Importar", ruta: "/panel/contactos?tab=importar" },
      { clave: "con_depurar", nombre: "Depurar", ruta: "/panel/contactos?tab=depurador" },
      { clave: "con_lineas", nombre: "Líneas WhatsApp", ruta: "/panel/contactos?tab=lineas" },
    ],
  },
  {
    clave: "testimonios_clientes",
    nombre: "Testimonios",
    ruta: "/panel/testimonios",
    icono: "testimonios",
    grupo: "operacion",
    seccion: "Ventas",
  },
  // ── CATÁLOGO ──
  {
    clave: "catalogo_productos",
    nombre: "Productos",
    ruta: "/panel/catalogo-productos",
    icono: "catalogo",
    grupo: "operacion",
    seccion: "Catálogo",
    subitems: [
      { clave: "cat_productos", nombre: "Productos", ruta: "/panel/catalogo-productos" },
      { clave: "cat_temporada", nombre: "Precios de temporada", ruta: "/panel/precios-temporada" },
      { clave: "cat_colores_fotos", nombre: "Colores de las fotos", ruta: "/panel/precios-temporada?vista=fotos" },
    ],
  },
  {
    clave: "galeria_medios",
    nombre: "Galería de imágenes",
    ruta: "/panel/galeria",
    icono: "galeria",
    grupo: "operacion",
    seccion: "Catálogo",
  },
  {
    clave: "galeria_inmediata",
    nombre: "Entrega inmediata",
    ruta: "/panel/entrega-inmediata",
    icono: "entrega_inmediata",
    grupo: "operacion",
    seccion: "Catálogo",
  },
  {
    clave: "inventario_rosas",
    nombre: "Inventario de rosas",
    ruta: "/panel/inventario-rosas",
    icono: "inventario",
    grupo: "operacion",
    seccion: "Catálogo",
    subitems: [
      { clave: "inv_conteo", nombre: "Conteo con IA", ruta: "/panel/inventario-rosas?vista=conteo" },
      { clave: "inv_catalogo", nombre: "Colores de rosas", ruta: "/panel/inventario-rosas?vista=catalogo" },
    ],
  },
  // ── FINANZAS ──
  {
    clave: "facturacion_electronica",
    nombre: "Facturación",
    ruta: "/panel/facturacion",
    icono: "facturacion",
    grupo: "operacion",
    seccion: "Finanzas",
  },
  {
    clave: "ventas_manuales",
    nombre: "Ventas y transferencias",
    ruta: "/panel/ventas",
    icono: "facturacion",
    grupo: "operacion",
    seccion: "Finanzas",
  },
  {
    clave: "cuentas_por_cobrar",
    nombre: "Cuentas por cobrar",
    ruta: "/panel/cuentas-por-cobrar",
    icono: "facturacion",
    grupo: "operacion",
    seccion: "Finanzas",
  },
  {
    clave: "gastos_proveedores",
    nombre: "Gastos y proveedores",
    ruta: "/panel/gastos",
    icono: "facturacion",
    grupo: "operacion",
    seccion: "Finanzas",
  },
  {
    clave: "estadisticas_ecommerce",
    nombre: "Estadísticas",
    ruta: "/panel/estadisticas",
    icono: "estadisticas",
    grupo: "operacion",
    seccion: "Finanzas",
  },
  // ── EQUIPO ──
  {
    clave: "chat_equipo",
    nombre: "Chat del equipo",
    ruta: "/panel/chat-equipo",
    icono: "chat_equipo",
    grupo: "operacion",
    seccion: "Equipo",
  },
  {
    clave: "gestion_usuarios",
    nombre: "Usuarios y roles",
    ruta: "/panel/usuarios",
    icono: "usuarios",
    grupo: "operacion",
    seccion: "Equipo",
  },
  // ── CONFIGURACIÓN ──
  {
    clave: "configuracion_negocio",
    nombre: "Datos del negocio",
    ruta: "/panel/configuracion",
    icono: "negocio",
    grupo: "configuracion",
  },
  {
    clave: "configuracion_logistica",
    nombre: "Envíos y cobertura",
    ruta: "/panel/logistica",
    icono: "logistica",
    grupo: "configuracion",
    subitems: [
      { clave: "log_mapa", nombre: "Mapa y zonas", ruta: "/panel/logistica?vista=mapa" },
      { clave: "log_sectores", nombre: "Sectores de reparto", ruta: "/panel/logistica?vista=sectores" },
      { clave: "log_ubicaciones", nombre: "Funerarias y lugares", ruta: "/panel/logistica?vista=ubicaciones" },
      { clave: "log_tarifas", nombre: "Taller y tarifas", ruta: "/panel/logistica?vista=tarifas" },
      { clave: "log_horarios", nombre: "Horarios de reparto", ruta: "/panel/logistica?vista=horarios" },
    ],
  },
  {
    clave: "configuracion_facturacion_sri",
    nombre: "Facturación SRI",
    ruta: "/panel/facturacion-sri",
    icono: "facturacion_sri",
    grupo: "configuracion",
    subitems: [
      { clave: "sri_emisor", nombre: "Datos del emisor", ruta: "/panel/facturacion-sri?vista=emisor" },
      { clave: "sri_firma", nombre: "Firma .p12", ruta: "/panel/facturacion-sri?vista=firma" },
      { clave: "sri_secuenciales", nombre: "Secuenciales", ruta: "/panel/facturacion-sri?vista=secuenciales" },
    ],
  },
  {
    clave: "pasarelas_pago",
    nombre: "Cobros y pasarelas",
    ruta: "/panel/pasarelas",
    icono: "pasarelas",
    grupo: "configuracion",
    subitems: [
      { clave: "pas_tarjetas", nombre: "Tarjetas", ruta: "/panel/pasarelas?vista=tarjetas" },
      { clave: "pas_transferencia", nombre: "Transferencia y QR", ruta: "/panel/pasarelas?vista=transferencia" },
    ],
  },
  {
    clave: "configuracion_aria",
    nombre: "Asistente Mía (IA)",
    ruta: "/panel/aria",
    icono: "aria",
    grupo: "configuracion",
    subitems: [
      { clave: "aria_base", nombre: "Asistente", ruta: "/panel/aria?vista=aria" },
      { clave: "aria_wa", nombre: "WhatsApp", ruta: "/panel/aria?vista=whatsapp" },
      { clave: "aria_meta", nombre: "Facebook e Instagram", ruta: "/panel/aria?vista=meta" },
      { clave: "aria_com", nombre: "Comentarios", ruta: "/panel/aria?vista=comentarios" },
      { clave: "aria_estudio", nombre: "Estudio IA", ruta: "/panel/aria?vista=estudio" },
    ],
  },
  {
    clave: "configuracion_marketing_meta",
    nombre: "Marketing (Meta)",
    ruta: "/panel/marketing-meta",
    icono: "marketing_meta",
    grupo: "configuracion",
    subitems: [
      { clave: "mk_pixel", nombre: "Pixel y CAPI", ruta: "/panel/marketing-meta?vista=pixel" },
      { clave: "mk_catalogo", nombre: "Catálogo Meta", ruta: "/panel/marketing-meta?vista=catalogo" },
      { clave: "mk_atribucion", nombre: "Atribución", ruta: "/panel/marketing-meta?vista=atribucion" },
    ],
  },
  {
    clave: "servidor_correo",
    nombre: "Correo saliente",
    ruta: "/panel/correo",
    icono: "correo",
    grupo: "configuracion",
  },
  {
    clave: "tokens_mcp",
    nombre: "Integraciones (API)",
    ruta: "/panel/tokens-mcp",
    icono: "tokens",
    grupo: "configuracion",
  },
  {
    clave: "cuenta",
    nombre: "Mi cuenta",
    ruta: "/panel/cuenta",
    icono: "cuenta",
    grupo: "cuenta",
  },
];

// Menú claro (sistema-visual.md §9): estados diluidos, nunca saturados.
const COLOR_BADGE_ROL: Record<string, { bg: string; color: string }> = {
  SUPERADMIN: { bg: "#FBF6EC", color: "#7A5A1E" },
  ADMINISTRADOR: { bg: "#F2F6F3", color: "#2B4A36" },
  OPERADOR: { bg: "#F4F2EE", color: "#3A3530" },
  VENTAS: { bg: "#F4F2EE", color: "#3A3530" },
  TALLER: { bg: "#F2F6F3", color: "#2B4A36" },
  DELIVERY: { bg: "#FBF6EC", color: "#7A5A1E" },
  DELIVERY_EXTERNO: { bg: "#FBF6EC", color: "#7A5A1E" },
  CLIENTE: { bg: "#F4F2EE", color: "#3A3530" },
};

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const ctx = await obtenerContextoAccesoTinkay();
  const {
    rolPrincipal,
    rolReal,
    esAdminReal,
    rolSimulado,
    etiquetaRol,
    rutaInicioRol,
    esSuperAdmin,
    esAdminTienda,
    esCliente,
    clavesAutorizadas,
  } = ctx;
  const esSuperAdminReal = rolReal === "SUPERADMIN";
  const etiquetaRolReal = ETIQUETAS_ROL_TINKAY[rolReal] || etiquetaRol;
  let perfil = ctx.perfil;
  if (!perfil) redirect("/ingresar");

  // Aislamiento estricto: si la sesión viene de otro negocio sin membresía en Tinkay, exigir ingreso/registro propio.
  // Si ya completó explícitamente la bienvenida de Tinkay pero quedó sin membresía por un fallo previo de RPC, auto-reparar una vez.
  if (!perfil.tiene_membresia_negocio && !esSuperAdminReal) {
    const regTinkay = obtenerRegistroNegocioDetalle(perfil.usu_detalle_usuario, NEGOCIO);
    if (regTinkay?.onboarding_completo) {
      const supabase = await crearClienteServidor();
      const resReparacion = await asegurarMembresiaCliente(supabase, perfil.usu_id, NEGOCIO);
      if (resReparacion.ok) {
        const perfilRevalidado = await obtenerPerfilActual(NEGOCIO);
        if (perfilRevalidado?.tiene_membresia_negocio) {
          perfil = perfilRevalidado;
        }
      } else {
        redirect(`/ingresar?error=${encodeURIComponent(resReparacion.error)}`);
      }
    }

    if (!perfil.tiene_membresia_negocio) {
      redirect(
        `/ingresar?error=${encodeURIComponent(
          "Tu sesión no tiene una cuenta activa en Tinkay. Crea tu cuenta o continúa con Google para activar tu acceso."
        )}`
      );
    }
  }

  // PLT-001 regla 2: confirmar identidad + WhatsApp en Tinkay antes de usar el panel.
  if (!perfil.usu_onboarding_completo && !esSuperAdminReal) redirect("/bienvenida");
  // Registro por correo/contraseña exige verificar el OTP enviado
  if (!perfil.usu_correo_verificado_en && !esSuperAdminReal) redirect("/verificar-correo");

  if (esSuperAdminReal && !perfil.tiene_membresia_negocio) {
    const supabase = await crearClienteServidor();
    await asegurarMembresiaCliente(supabase, perfil.usu_id, NEGOCIO);
  }

  // Si el usuario tiene rol CLIENTE, renderizar la experiencia 100% E-Commerce (sin menú lateral de gestión)
  if (esCliente) {
    const resMis = await obtenerMisProformasEventoAction(NEGOCIO).catch(() => ({
      ok: true as const,
      proformas: [],
    }));
    const lista = resMis.ok ? resMis.proformas : [];
    const { conteoPedidos, conteoProformas } = contarPedidosYProformasCliente(lista);
    const nombreComp =
      [perfil.usu_nombres, perfil.usu_apellidos].filter(Boolean).join(" ").trim() ||
      perfil.usu_correo ||
      "Cliente";
    const iniciales = (
      [perfil.usu_nombres?.[0], perfil.usu_apellidos?.[0]].filter(Boolean).join("") ||
      nombreComp[0] ||
      "C"
    ).toUpperCase();

    return (
      <>
        {esAdminReal && rolSimulado && (
          <BannerVistaRolActiva
            rolReal={rolReal}
            etiquetaRolReal={etiquetaRolReal}
            rolSimulado={rolSimulado}
            etiquetaRolActivo={etiquetaRol}
            opcionesRoles={ROLES_VISTA_PREVIA_ADMIN_TINKAY}
          />
        )}
        <MarcoEcommerceClienteTinkay
          usuarioId={perfil.usu_id}
          nombreCompleto={nombreComp}
          correo={perfil.usu_correo || ""}
          iniciales={iniciales}
          conteoPedidosInicial={conteoPedidos}
          conteoProformasInicial={conteoProformas}
          cerrarSesionAction={cerrarSesionYRedirigir}
        >
          {children}
        </MarcoEcommerceClienteTinkay>
      </>
    );
  }

  const navItemsVisibles: ItemNavegacionPanel[] = CATALOGO_NAV_TINKAY.filter(
    (m) =>
      clavesAutorizadas.has(m.clave) ||
      (esAdminTienda &&
        (m.clave === "facturacion_electronica" || m.clave === "configuracion_facturacion_sri"))
  );

  const estiloBadge = COLOR_BADGE_ROL[rolPrincipal] ?? COLOR_BADGE_ROL.CLIENTE!;

  return (
    <MarcoPanelLateral
      marcaNombre="tinkay"
      marcaHref={rutaInicioRol}
      etiquetaRol={etiquetaRol}
      estiloBadgeRol={estiloBadge}
      urlTienda="/"
      etiquetaTienda="Tienda"
      barraLateral={
        <>
          <div
            className="panel-marca"
            style={{
              padding: "0 6px",
              display: "flex",
              flexDirection: "column",
              gap: "2px",
            }}
          >
            <div
              className="panel-marca-fila"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              <Link
                href="/panel"
                title="Ir al inicio del panel Tinkay"
                style={{
                  color: "#1F1C19",
                  textDecoration: "none",
                  fontSize: "1.35rem",
                  fontWeight: 600,
                  letterSpacing: "-0.01em",
                  display: "inline-flex",
                  alignItems: "center",
                }}
              >
                <span className="panel-marca-completo">
                  <img
                    src="/img/logo/tinkay-logo.png?v=2"
                    alt="Tinkay"
                    style={{
                      height: "30px",
                      width: "auto",
                      maxWidth: "118px",
                      objectFit: "contain",
                      display: "block",
                    }}
                  />
                </span>
                <span className="panel-marca-monograma">
                  <img
                    src="/img/logo/tinkay-isotipo.png?v=2"
                    alt="Tinkay"
                    style={{
                      height: "28px",
                      width: "28px",
                      objectFit: "contain",
                      display: "block",
                    }}
                  />
                </span>
              </Link>
              <CampanaNotificaciones negocio={NEGOCIO} usuarioId={perfil.usu_id} variante="clara" />
            </div>
            <SelloCompilacion className="sello-compilacion" />
          </div>

          <div
            className="panel-usuario"
            style={{
              padding: "10px 11px",
              borderRadius: "11px",
              background: "#F8F7F4",
              border: "1px solid #EFEBE4",
              gap: "7px",
              opacity: 1,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "9px",
                minWidth: 0,
              }}
            >
              <div
                title={`${[perfil.usu_nombres, perfil.usu_apellidos].filter(Boolean).join(" ") || etiquetaRol} (${etiquetaRol})`}
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "999px",
                  background: estiloBadge.bg,
                  color: estiloBadge.color,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "0.78rem",
                  fontWeight: 800,
                  letterSpacing: "0.02em",
                  flexShrink: 0,
                  border: "1px solid #E6E2DA",
                }}
              >
                {([perfil.usu_nombres?.[0], perfil.usu_apellidos?.[0]]
                  .filter(Boolean)
                  .join("") || etiquetaRol[0] || "T"
                ).toUpperCase()}
              </div>
              <div className="panel-usuario-textos" style={{ minWidth: 0, flex: 1 }}>
                <span
                  className="nombre-usuario-activo"
                  style={{
                    fontSize: "0.83rem",
                    fontWeight: 600,
                    color: "#1F1C19",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {[perfil.usu_nombres, perfil.usu_apellidos].filter(Boolean).join(" ") || etiquetaRol}
                </span>
                <span
                  className="correo-usuario-activo"
                  style={{
                    fontSize: "0.72rem",
                    color: "#6E675F",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {perfil.usu_correo}
                </span>
              </div>
            </div>

            <div
              className="panel-usuario-acciones"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                marginTop: "2px",
                flexWrap: "wrap",
              }}
            >
              <span
                className="etiqueta-superadmin"
                style={{
                  background: estiloBadge.bg,
                  color: estiloBadge.color,
                }}
              >
                {etiquetaRol}
              </span>
              <form action={cerrarSesionYRedirigir}>
                <button
                  type="submit"
                  title="Cerrar sesión activa"
                  aria-label="Cerrar sesión activa"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "5px",
                    padding: "5px 10px",
                    borderRadius: "7px",
                    border: "1px solid #D5CFC4",
                    background: "#FFFFFF",
                    color: "#1F1C19",
                    fontFamily: "inherit",
                    fontSize: "0.73rem",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <LogOut size={13} />
                  <span className="panel-btn-salir-texto">Salir</span>
                </button>
              </form>
            </div>

            {esAdminReal && (
              <SelectorVistaRolSidebar
                rolReal={rolReal}
                etiquetaRolReal={etiquetaRolReal}
                rolSimulado={rolSimulado}
                etiquetaRolActivo={etiquetaRol}
                opcionesRoles={ROLES_VISTA_PREVIA_ADMIN_TINKAY}
              />
            )}
          </div>

          <NavegacionPanelLateral items={navItemsVisibles} />
        </>
      }
    >
      {esAdminReal && rolSimulado && (
        <BannerVistaRolActiva
          rolReal={rolReal}
          etiquetaRolReal={etiquetaRolReal}
          rolSimulado={rolSimulado}
          etiquetaRolActivo={etiquetaRol}
          opcionesRoles={ROLES_VISTA_PREVIA_ADMIN_TINKAY}
        />
      )}
      <GestorPushChatsOmnicanal
        negocio={NEGOCIO}
        usuarioId={perfil.usu_id}
        rolPrincipal={rolPrincipal}
        puedeVerConversacionesClientes={clavesAutorizadas.has("consola_chat")}
      />
      {/* La IA dejó de funcionar (sin créditos, clave inválida, servicio caído…): aviso claro para todo el equipo. */}
      <AvisoFallaIa negocio={NEGOCIO} esAdmin={esAdminReal || esSuperAdminReal || rolPrincipal === "ADMINISTRADOR"} />
      {clavesAutorizadas.has("inventario_rosas") && (
        <AlertaInventarioRosasBanner negocio={NEGOCIO} horasLimite={15} />
      )}
      {/* Deja lista la pantalla «Sin conexión» en este celular y sube lo registrado sin internet */}
      <PrepararSinConexion
        negocio={NEGOCIO}
        usuarioId={perfil.usu_id}
        nombre={
          [perfil.usu_nombres, perfil.usu_apellidos].filter(Boolean).join(" ").trim() ||
          perfil.usu_correo ||
          "Equipo Tinkay"
        }
        puedeGastos={clavesAutorizadas.has("gastos_proveedores")}
        puedeVentas={clavesAutorizadas.has("ventas_manuales")}
        puedeEntregas={clavesAutorizadas.has("confirmacion_entregas")}
      />
      {children}
    </MarcoPanelLateral>
  );
}

async function cerrarSesionYRedirigir() {
  "use server";
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    store.set("tinkay_preview_rol", "", { path: "/", maxAge: 0 });
    store.set("tinkay_preview_rol", "", { path: "/panel", maxAge: 0 });
  } catch {}
  await cerrarSesion();
  redirect("/");
}
