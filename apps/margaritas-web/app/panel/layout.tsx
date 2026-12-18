import { redirect } from "next/navigation";
import Link from "next/link";
import { SelloCompilacion } from "@eco/primitivas";
import {
  obtenerPerfilActual,
  obtenerWidgetsVisibles,
  cerrarSesion,
  asegurarMembresiaCliente,
} from "@eco/identidad";
import {
  MarcoPanelLateral,
  NavegacionPanelLateral,
  type ItemNavegacionPanel,
} from "@eco/configuracion-negocio";
import { AlertaInventarioRosasBanner } from "@eco/comercio";
import { crearClienteServidor } from "@eco/supabase/servidor";

const NEGOCIO = "margaritas";

const CATALOGO_NAV_MARGARITAS: ItemNavegacionPanel[] = [
  {
    clave: "resumen",
    nombre: "Resumen del Panel",
    ruta: "/panel",
    icono: "resumen",
    grupo: "operacion",
  },
  {
    clave: "consola_chat",
    nombre: "Ventas y Chats en Vivo",
    ruta: "/panel/conversaciones",
    icono: "conversaciones",
    grupo: "operacion",
    subitems: [
      { clave: "chat_bandeja", nombre: "Bandeja de Chats", ruta: "/panel/conversaciones?vista=inbox" },
      { clave: "chat_equipo_sub", nombre: "Chat del Equipo", ruta: "/panel/conversaciones?vista=chat_equipo" },
      { clave: "chat_simulador", nombre: "Simulador IA", ruta: "/panel/conversaciones?vista=simulador_ia" },
      { clave: "chat_respuestas", nombre: "Respuestas Rápidas", ruta: "/panel/conversaciones?vista=respuestas_rapidas" },
      { clave: "chat_usuarios", nombre: "Usuarios y Clientes", ruta: "/panel/conversaciones?vista=usuarios" },
      { clave: "chat_estadisticas", nombre: "Estadísticas de Uso", ruta: "/panel/conversaciones?vista=estadisticas_uso" },
      { clave: "chat_ventas", nombre: "Ventas y Comisiones", ruta: "/panel/conversaciones?vista=ventas_comisiones" },
      { clave: "chat_compras", nombre: "Compras Web", ruta: "/panel/conversaciones?vista=compras" },
    ],
  },
  {
    clave: "directorio_contactos",
    nombre: "Contactos y Listas WA",
    ruta: "/panel/contactos",
    icono: "contactos",
    grupo: "operacion",
  },
  {
    clave: "galeria_inmediata",
    nombre: "Entrega Inmediata (1–2h)",
    ruta: "/panel/entrega-inmediata",
    icono: "entrega_inmediata",
    grupo: "operacion",
  },
  {
    clave: "inventario_rosas",
    nombre: "Inventario de Rosas (IA)",
    ruta: "/panel/inventario-rosas",
    icono: "inventario",
    grupo: "operacion",
  },
  {
    clave: "envio_pedidos_taller",
    nombre: "Enviar Pedidos",
    ruta: "/panel/envio-pedidos",
    icono: "envio_pedidos",
    grupo: "operacion",
  },
  {
    clave: "taller_floral",
    nombre: "Taller",
    ruta: "/panel/taller",
    icono: "taller",
    grupo: "operacion",
  },
  {
    clave: "confirmacion_entregas",
    nombre: "Entregas e Informes GPS",
    ruta: "/panel/entregas",
    icono: "entregas_gps",
    grupo: "operacion",
  },
  {
    clave: "pedidos_tienda",
    nombre: "Pedidos de Tienda",
    ruta: "/panel/pedidos",
    icono: "pedidos",
    grupo: "operacion",
  },
  {
    clave: "facturacion_electronica",
    nombre: "Facturación Electrónica",
    ruta: "/panel/facturacion",
    icono: "facturacion",
    grupo: "operacion",
  },
  {
    clave: "ventas_manuales",
    nombre: "Ventas y Transferencias",
    ruta: "/panel/ventas",
    icono: "facturacion",
    grupo: "operacion",
  },
  {
    clave: "cuentas_por_cobrar",
    nombre: "Cuentas por Cobrar",
    ruta: "/panel/cuentas-por-cobrar",
    icono: "facturacion",
    grupo: "operacion",
  },
  {
    clave: "gastos_proveedores",
    nombre: "Gastos y Proveedores",
    ruta: "/panel/gastos",
    icono: "facturacion",
    grupo: "operacion",
  },
  {
    clave: "gestion_usuarios",
    nombre: "Usuarios y Roles",
    ruta: "/panel/usuarios",
    icono: "usuarios",
    grupo: "operacion",
  },
  {
    clave: "configuracion_negocio",
    nombre: "Datos de la Floristería",
    ruta: "/panel/configuracion",
    icono: "negocio",
    grupo: "configuracion",
  },
  {
    clave: "configuracion_facturacion_sri",
    nombre: "Facturación SRI",
    ruta: "/panel/facturacion-sri",
    icono: "facturacion_sri",
    grupo: "configuracion",
  },
  {
    clave: "configuracion_logistica",
    nombre: "Envíos y Cobertura",
    ruta: "/panel/logistica",
    icono: "logistica",
    grupo: "configuracion",
  },
  {
    clave: "configuracion_aria",
    nombre: "Agente ARIA",
    ruta: "/panel/aria",
    icono: "aria",
    grupo: "configuracion",
  },
  {
    clave: "configuracion_marketing_meta",
    nombre: "Marketing & Meta",
    ruta: "/panel/marketing-meta",
    icono: "marketing_meta",
    grupo: "configuracion",
  },
  {
    clave: "configuracion_correo",
    nombre: "Servidor de Correo",
    ruta: "/panel/correo",
    icono: "correo",
    grupo: "configuracion",
  },
  {
    clave: "tokens_mcp",
    nombre: "Tokens & MCP",
    ruta: "/panel/tokens-mcp",
    icono: "tokens",
    grupo: "configuracion",
  },
  {
    clave: "cuenta",
    nombre: "Mi Cuenta",
    ruta: "/panel/cuenta",
    icono: "cuenta",
    grupo: "cuenta",
  },
];

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const perfil = await obtenerPerfilActual(NEGOCIO);
  if (!perfil) redirect("/ingresar");

  const correo = perfil.usu_correo?.toLowerCase().trim() || "";
  const esSuperAdmin =
    Boolean(perfil.usu_superadmin_plataforma) ||
    correo === "kleber.toapanta.ch@gmail.com" ||
    correo === "jesus251296@gmail.com";

  if (!perfil.tiene_membresia_negocio && !esSuperAdmin) redirect("/ingresar");
  if (!perfil.usu_onboarding_completo && !esSuperAdmin) redirect("/bienvenida");
  if (!perfil.usu_correo_verificado_en && !esSuperAdmin) redirect("/verificar-correo");

  if (esSuperAdmin && !perfil.tiene_membresia_negocio) {
    const supabase = await crearClienteServidor();
    await asegurarMembresiaCliente(supabase, perfil.usu_id, NEGOCIO);
  }

  const widgets = await obtenerWidgetsVisibles(perfil.usu_id, esSuperAdmin, NEGOCIO);
  const clavesVisibles = new Set<string>(["resumen", "cuenta"]);

  for (const w of widgets) {
    clavesVisibles.add(w.wdg_clave);
  }
  if (clavesVisibles.has("pedidos_tienda") || clavesVisibles.has("gestion_usuarios")) {
    clavesVisibles.add("consola_chat");
    clavesVisibles.add("directorio_contactos");
    clavesVisibles.add("envio_pedidos_taller");
    clavesVisibles.add("taller_floral");
    clavesVisibles.add("galeria_inmediata");
    clavesVisibles.add("inventario_rosas");
    clavesVisibles.add("gastos_proveedores");
    clavesVisibles.add("ventas_manuales");
    clavesVisibles.add("cuentas_por_cobrar");
    clavesVisibles.add("confirmacion_entregas");
  }
  if (esSuperAdmin) {
    CATALOGO_NAV_MARGARITAS.forEach((item) => clavesVisibles.add(item.clave));
  }

  const navItems = CATALOGO_NAV_MARGARITAS.filter((item) => clavesVisibles.has(item.clave));

  return (
    <MarcoPanelLateral
      marcaNombre="Margaritas"
      marcaHref="/panel"
      etiquetaRol={esSuperAdmin ? "SuperAdmin" : undefined}
      urlTienda="/"
      etiquetaTienda="Tienda"
      barraLateral={
        <>
          <div className="panel-marca" style={{ padding: "0 8px" }}>
            <Link href="/panel" style={{ color: "#FFFFFF", textDecoration: "none" }}>
              Margaritas
            </Link>
            <SelloCompilacion className="sello-compilacion" />
          </div>
          <div
            className="panel-usuario"
            style={{
              padding: "12px",
              borderRadius: "10px",
              background: "rgba(255, 255, 255, 0.04)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              gap: "6px",
              opacity: 1,
            }}
          >
            <span className="nombre-usuario-activo" style={{ color: "#FFFFFF" }}>
              {[perfil.usu_nombres, perfil.usu_apellidos].filter(Boolean).join(" ")}
            </span>
            <span className="correo-usuario-activo" style={{ wordBreak: "break-all" }}>
              {perfil.usu_correo}
            </span>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginTop: "4px" }}>
              {esSuperAdmin ? <span className="etiqueta-superadmin">SuperAdmin</span> : <span />}
              <form action={cerrarSesionYRedirigir}>
                <button type="submit" className="btn-mini" title="Cerrar sesión" aria-label="Cerrar sesión">
                  Salir
                </button>
              </form>
            </div>
          </div>
          <NavegacionPanelLateral items={navItems} />
        </>
      }
    >
      {clavesVisibles.has("inventario_rosas") && (
        <AlertaInventarioRosasBanner negocio={NEGOCIO} horasLimite={15} />
      )}
      {children}
    </MarcoPanelLateral>
  );
}

async function cerrarSesionYRedirigir() {
  "use server";
  await cerrarSesion();
  redirect("/");
}
