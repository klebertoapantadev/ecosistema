"use server";

import { revalidatePath } from "next/cache";
import { combinarFotosTaller, normalizarFotosTallerPedido } from "./fotos-taller";
import {
  COLORES_ROSAS_ESTANDAR,
  COORDINADORES_IESS_DEFECTO,
  DATOS_PROVEEDOR_TINKAY_DEFECTO,
  RESPONSABLE_ENTREGA_POR_ASIGNAR,
  UBICACION_FIJA_EXEQUIALES,
  combinarUsosConInferidos,
  construirIsoFechaEcuador,
  esNombreFallecidoPendiente,
  extraerConteoJsonDesdeRespuestaAria,
  inferirClasificacionPedido,
  inferirUsosEntregaInmediata,
  normalizarConfigTvTaller,
  normalizarFranjaHorariaTienda,
  normalizarImagenesEvidenciaEntrega,
  normalizarCaracteristicasEntregaInmediata,
  obtenerFechaHoraLocalEcuadorInput,
  obtenerFechaHoyEcuadorYmd,
  calcularFechaElaboracionTaller,
  esPedidoParaTallerHoy,
  obtenerFechaYmdEcuador,
  resolverSalaExequialEfectiva,
  type ArregloEntregaInmediata,
  type ClasificacionOperativaPedido,
  type ConfiguracionTvTaller,
  type ConvenioEntregaConfig,
  type CorteInventarioRosas,
  type DatosProveedorInformeIess,
  type DatosTableroTvTaller,
  type DefinicionColorRosa,
  type DisenoVisualTarjeta,
  type EmisoraRadioTv,
  type EstadoOrdenTaller,
  type EstadoPedidoConfig,
  type FotoConteoBonches,
  type ImagenEvidenciaEntrega,
  esEstadoVisibleEnTaller,
  type InformeQuincenalEntregas,
  type ItemOrdenTaller,
  type OrdenTrabajoTaller,
  type OrdenTvTaller,
  type OrigenOrdenTaller,
  type PedidoPendienteConfirmacion,
  type ProductoEventoTv,
  type ProductoLigeroSelectorTaller,
  type RegistroEntregaEvidencia,
  type RepartidorDisponibleNegocio,
  type TipoOrigenEntrega,
  leerPermisoEmbedYoutube,
  buscarPedidosSimilaresEnLista,
  type DatosComparacionPedido,
  type PedidoSimilarEncontrado,
} from "./operaciones-taller";
import {
  CATALOGO_SEMILLA_VARIEDADES_ROSAS,
  obtenerVariedadDefectoPorColor,
  resolverVariedadDesdeCatalogo,
  type ItemConteoVariedad,
  type VariedadRosaCatalogo,
} from "./catalogo-variedades-rosas";
import { normalizarIdentificadorNegocio } from "./utils/negocio";
import {
  parsearMensajePedidoDeterministico,
  type ResultadoParseoPedidoAria,
} from "./utils/parsearPedidoAria";
import {
  generarTokenEdicionTarjetaServidor,
  verificarTokenEdicionTarjetaServidor,
} from "./token-orden-firmada";

function normalizarNegocio(negocio?: string): string {
  return normalizarIdentificadorNegocio(negocio).principal;
}

function esErrorMigracionPendiente(msg?: string | null): boolean {
  const m = String(msg ?? "").toLowerCase();
  return (
    m.includes("com_fn_") ||
    m.includes("com_orden_taller") ||
    m.includes("could not find the function") ||
    m.includes("pgrst202") ||
    m.includes("does not exist")
  );
}

async function invocarRpcComercio(
  supabase: any,
  fnNombre: string,
  params: Record<string, any>
): Promise<{ data: any; error: any }> {
  try {
    const esquema = supabase.schema("comun_comercio") as any;
    const res = await esquema.rpc(fnNombre, params);
    if (!res.error) {
      return res;
    }
    // Fallback: llamada directa sin header de schema (por si PostgREST resuelve por search_path)
    const resDirecto = await supabase.rpc(fnNombre, params);
    if (!resDirecto.error) {
      return resDirecto;
    }
    return res;
  } catch (err: any) {
    try {
      const resDirecto = await supabase.rpc(fnNombre, params);
      return resDirecto;
    } catch {
      return { data: null, error: err };
    }
  }
}

function revalidarRutasTienda(negocio: string) {
  try {
    revalidatePath("/");
    revalidatePath("/categoria/entrega-inmediata");
    revalidatePath("/categoria/condolencias");
    revalidatePath("/panel/catalogo-productos");
    revalidatePath("/panel/entrega-inmediata");
    revalidatePath("/panel/inventario-rosas");
    revalidatePath("/panel/entregas");
    revalidatePath("/panel/envio-pedidos");
    revalidatePath("/panel/taller");
    revalidatePath("/panel/pedidos");
    revalidatePath("/panel/conversaciones");
    void negocio;
  } catch {
    // Ignorar fuera de contexto de request Next.js (ej. tests unitarios)
  }
}

// =============================================================================
// 1. INVENTARIO FOTOGRÁFICO DE ROSAS CON VISIÓN IA (ARIA)
// =============================================================================

export async function obtenerInventarioRosasAction(negocio: string): Promise<
  | {
      ok: true;
      ultimoCorte: CorteInventarioRosas | null;
      historial: CorteInventarioRosas[];
      migracionPendiente?: boolean;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_obtener_inventario_rosas",
      { p_negocio: neg }
    );

    if (!error && data?.ok) {
      return {
        ok: true,
        ultimoCorte: (data.ultimoCorte as CorteInventarioRosas | null) ?? null,
        historial: Array.isArray(data.historial) ? (data.historial as CorteInventarioRosas[]) : [],
      };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "Acceso no autorizado") };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    return {
      ok: true,
      ultimoCorte: null,
      historial: [],
      migracionPendiente: true,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al consultar inventario de rosas",
    };
  }
}

export async function obtenerColoresInventarioTiendaAction(negocio: string): Promise<{
  ok: boolean;
  tieneInventarioRegistrado: boolean;
  fechaUltimoCorte: string | null;
  coloresEnStock: string[];
  girasolesEnStock: number;
  orquideasEnStock: string[];
  orquideasUnidadesPorColor: Record<string, number>;
  orquideasImagenesPorColor?: Record<string, string>;
  rosasImagenesPorColor?: Record<string, string>;
  /** Gerberas, lirios y tulipanes por color (se cuentan una por una): `{ gerbera: { rojo: 10 } }`. */
  floresUnidadesPorTipo?: Record<string, Record<string, number>>;
  coloresCatalogo: string[];
  categoriasColores: Record<string, { etiqueta?: string; colorHex?: string }>;
  ofertaColoresActiva: boolean;
  porcentajeDescuentoOferta: number;
  coloresEnOferta: string[];
  descuentosPorColor: Record<string, number>;
  error?: string;
}> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_obtener_colores_inventario_tienda",
      { p_negocio: neg }
    );

    if (!error && data?.ok) {
      const pctDef =
        Number.isFinite(Number(data.porcentajeDescuentoOferta)) &&
        Number(data.porcentajeDescuentoOferta) > 0
          ? Number(data.porcentajeDescuentoOferta)
          : 10;
      const coloresOfertaLista = Array.isArray(data.coloresEnOferta)
        ? data.coloresEnOferta.map((c: unknown) => String(c || "").trim()).filter(Boolean)
        : [];
      const descuentosPorColor: Record<string, number> = {};
      if (data.descuentosPorColor && typeof data.descuentosPorColor === "object") {
        for (const [k, v] of Object.entries(data.descuentosPorColor as Record<string, unknown>)) {
          const num = Number(v);
          if (k && Number.isFinite(num) && num > 0) {
            descuentosPorColor[k.trim().toLowerCase()] = Math.round(Math.min(80, num) * 100) / 100;
          }
        }
      }
      for (const cl of coloresOfertaLista) {
        const k = cl.toLowerCase();
        if (!descuentosPorColor[k]) {
          descuentosPorColor[k] = pctDef;
        }
      }

      const orquideasUnidadesPorColor: Record<string, number> = {};
      if (data.orquideasUnidadesPorColor && typeof data.orquideasUnidadesPorColor === "object") {
        for (const [k, v] of Object.entries(
          data.orquideasUnidadesPorColor as Record<string, unknown>
        )) {
          const num = Math.max(0, Math.round(Number(v) || 0));
          if (k && num > 0) {
            orquideasUnidadesPorColor[k.trim().toLowerCase()] = num;
          }
        }
      }

      const floresUnidadesPorTipo: Record<string, Record<string, number>> = {};
      if (data.floresUnidadesPorTipo && typeof data.floresUnidadesPorTipo === "object") {
        for (const [tipo, porColor] of Object.entries(
          data.floresUnidadesPorTipo as Record<string, unknown>
        )) {
          if (!tipo || !porColor || typeof porColor !== "object") continue;
          const mapa: Record<string, number> = {};
          for (const [color, v] of Object.entries(porColor as Record<string, unknown>)) {
            const num = Math.max(0, Math.round(Number(v) || 0));
            if (color && num > 0) mapa[color.trim().toLowerCase()] = num;
          }
          if (Object.keys(mapa).length > 0) floresUnidadesPorTipo[tipo.trim().toLowerCase()] = mapa;
        }
      }

      const orquideasImagenesPorColor: Record<string, string> = {};
      if (data.orquideasImagenesPorColor && typeof data.orquideasImagenesPorColor === "object") {
        for (const [k, v] of Object.entries(data.orquideasImagenesPorColor as Record<string, unknown>)) {
          const url = typeof v === "string" ? v.trim() : "";
          if (k && url) orquideasImagenesPorColor[k.trim().toLowerCase()] = url;
        }
      }
      const rosasImagenesPorColor: Record<string, string> = {};
      if (data.rosasImagenesPorColor && typeof data.rosasImagenesPorColor === "object") {
        for (const [k, v] of Object.entries(data.rosasImagenesPorColor as Record<string, unknown>)) {
          const url = typeof v === "string" ? v.trim() : "";
          if (k && url) rosasImagenesPorColor[k.trim().toLowerCase()] = url;
        }
      }

      return {
        ok: true,
        tieneInventarioRegistrado: Boolean(data.tieneInventarioRegistrado),
        fechaUltimoCorte: typeof data.fechaUltimoCorte === "string" ? data.fechaUltimoCorte : null,
        coloresEnStock: Array.isArray(data.coloresEnStock)
          ? data.coloresEnStock.map((c: unknown) => String(c || "").trim()).filter(Boolean)
          : [],
        girasolesEnStock: Math.max(0, Math.round(Number(data.girasolesEnStock ?? 0) || 0)),
        orquideasEnStock: Array.isArray(data.orquideasEnStock)
          ? data.orquideasEnStock.map((c: unknown) => String(c || "").trim()).filter(Boolean)
          : [],
        orquideasUnidadesPorColor,
        orquideasImagenesPorColor,
        rosasImagenesPorColor,
        floresUnidadesPorTipo,
        coloresCatalogo: Array.isArray(data.coloresCatalogo)
          ? data.coloresCatalogo.map((c: unknown) => String(c || "").trim()).filter(Boolean)
          : [],
        categoriasColores:
          data.categoriasColores && typeof data.categoriasColores === "object"
            ? (data.categoriasColores as Record<string, { etiqueta?: string; colorHex?: string }>)
            : {},
        ofertaColoresActiva: Boolean(data.ofertaColoresActiva),
        porcentajeDescuentoOferta: pctDef,
        coloresEnOferta: coloresOfertaLista,
        descuentosPorColor,
      };
    }

    return {
      ok: false,
      tieneInventarioRegistrado: false,
      fechaUltimoCorte: null,
      coloresEnStock: [],
      girasolesEnStock: 0,
      orquideasEnStock: [],
      orquideasUnidadesPorColor: {},
      coloresCatalogo: [],
      categoriasColores: {},
      ofertaColoresActiva: false,
      porcentajeDescuentoOferta: 10,
      coloresEnOferta: [],
      descuentosPorColor: {},
      error: error?.message || String(data?.error || "No se pudo consultar el inventario de colores"),
    };
  } catch (err) {
    return {
      ok: false,
      tieneInventarioRegistrado: false,
      fechaUltimoCorte: null,
      coloresEnStock: [],
      girasolesEnStock: 0,
      orquideasEnStock: [],
      orquideasUnidadesPorColor: {},
      coloresCatalogo: [],
      categoriasColores: {},
      ofertaColoresActiva: false,
      porcentajeDescuentoOferta: 10,
      coloresEnOferta: [],
      descuentosPorColor: {},
      error: err instanceof Error ? err.message : "Error al consultar el inventario de colores",
    };
  }
}

export async function guardarColoresOfertaInventarioAction(entrada: {
  negocio: string;
  activo: boolean;
  porcentajeDescuento: number;
  colores: string[];
  descuentosPorColor?: Record<string, number>;
}): Promise<
  | {
      ok: true;
      oferta: {
        activo: boolean;
        porcentajeDescuento: number;
        colores: string[];
        descuentosPorColor: Record<string, number>;
        actualizadoEn: string | null;
        actualizadoPor: string | null;
      };
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const pctSeguro =
      Math.round(Math.min(80, Math.max(1, Number(entrada.porcentajeDescuento) || 10)) * 100) / 100;
    const descuentosLimpios: Record<string, number> = {};
    if (entrada.descuentosPorColor && typeof entrada.descuentosPorColor === "object") {
      for (const [k, v] of Object.entries(entrada.descuentosPorColor)) {
        const clave = String(k || "").trim().toLowerCase();
        const pct = Math.round(Math.min(80, Math.max(0, Number(v) || 0)) * 100) / 100;
        if (clave && pct > 0) {
          descuentosLimpios[clave] = pct;
        }
      }
    }
    const coloresSeguros = Array.from(
      new Set([
        ...Object.keys(descuentosLimpios),
        ...(entrada.colores || []).map((c) => String(c || "").trim().toLowerCase()).filter(Boolean),
      ])
    );
    for (const cl of coloresSeguros) {
      if (!descuentosLimpios[cl]) {
        descuentosLimpios[cl] = pctSeguro;
      }
    }

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_guardar_ofertas_inventario",
      {
        p_negocio: neg,
        p_activo: Boolean(entrada.activo),
        p_porcentaje_descuento: pctSeguro,
        p_colores: coloresSeguros,
        p_descuentos_por_color: descuentosLimpios,
      }
    );

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo guardar la oferta de colores") };
    }

    revalidarRutasTienda(neg);
    const of = (data.oferta ?? {}) as Record<string, unknown>;
    const descRet: Record<string, number> = {};
    if (of.descuentosPorColor && typeof of.descuentosPorColor === "object") {
      for (const [k, v] of Object.entries(of.descuentosPorColor as Record<string, unknown>)) {
        const num = Number(v);
        if (k && Number.isFinite(num) && num > 0) {
          descRet[k.trim().toLowerCase()] = num;
        }
      }
    }
    return {
      ok: true,
      oferta: {
        activo: Boolean(of.activo),
        porcentajeDescuento: Number(of.porcentajeDescuento) || pctSeguro,
        colores: Array.isArray(of.colores)
          ? of.colores.map((c: unknown) => String(c || "").trim()).filter(Boolean)
          : coloresSeguros,
        descuentosPorColor: Object.keys(descRet).length > 0 ? descRet : descuentosLimpios,
        actualizadoEn: typeof of.actualizadoEn === "string" ? of.actualizadoEn : null,
        actualizadoPor: typeof of.actualizadoPor === "string" ? of.actualizadoPor : null,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al guardar colores en oferta",
    };
  }
}

export interface ResultadoAlertaInventarioRosas {
  ok: boolean;
  requiereAlerta: boolean;
  alertaEmitida: boolean;
  pushEnviados: number;
  horasLimite: number;
  horasDesdeUltimoCorte: number | null;
  fechaUltimoCorte: string | null;
  titulo?: string;
  cuerpo?: string;
  error?: string;
}

async function ejecutarVerificacionAlertaInventario(params: {
  supabase: any;
  negocio: string;
  horasLimite?: number;
  cooldownHoras?: number;
  forzar?: boolean;
}): Promise<ResultadoAlertaInventarioRosas> {
  const neg = normalizarNegocio(params.negocio);
  const horasLimite = Math.max(1, Number(params.horasLimite ?? 15) || 15);
  const cooldownHoras = Math.max(0.5, Number(params.cooldownHoras ?? 6) || 6);

  const { data, error } = await invocarRpcComercio(
    params.supabase,
    "com_fn_verificar_y_alertar_inventario_rosas",
    {
      p_negocio: neg,
      p_horas_limite: horasLimite,
      p_cooldown_horas: cooldownHoras,
      p_forzar: Boolean(params.forzar),
    }
  );

  if (error || !data?.ok) {
    return {
      ok: false,
      requiereAlerta: false,
      alertaEmitida: false,
      pushEnviados: 0,
      horasLimite,
      horasDesdeUltimoCorte: null,
      fechaUltimoCorte: null,
      error: error?.message || String(data?.error || "No se pudo verificar el estado del inventario"),
    };
  }

  let pushEnviados = 0;
  const alertaEmitida = Boolean(data.alertaEmitida);
  const titulo = String(data.titulo || `🌹 Inventario de rosas pendiente (+${horasLimite}h)`);
  const cuerpo = String(
    data.cuerpoPlano ||
      "Actualiza el inventario de rosas para mantener disponibles los colores en la tienda."
  );

  if (alertaEmitida) {
    const vapidPub = String(
      data.vapidPublicKey ||
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
        process.env.VAPID_PUBLIC_KEY ||
        ""
    ).trim();
    const vapidPriv = String(
      data.vapidPrivateKey || process.env.VAPID_PRIVATE_KEY || ""
    ).trim();
    const suscripciones: Array<{
      notId?: string;
      url?: string;
      endpoint: string;
      p256dh: string;
      auth: string;
    }> = Array.isArray(data.suscripciones) ? data.suscripciones : [];

    if (vapidPub && vapidPriv && suscripciones.length > 0) {
      try {
        const { enviarNotificacionWebPushNativa } = await import(
          "@eco/notificaciones/web-push-nativo"
        );
        const resultados = await Promise.allSettled(
          suscripciones.map(async (sub) => {
            const resPush = await enviarNotificacionWebPushNativa(
              {
                endpoint: sub.endpoint,
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
              {
                title: titulo,
                body: cuerpo.slice(0, 170),
                url: sub.url || "/panel/inventario-rosas",
                notId: sub.notId,
                negocio: neg,
                tag: `inventario-rosas-15h-${neg}`,
                icon: "/icons/icon-192.png",
                badge: "/icons/icon-192.png",
                renotify: true,
              },
              {
                publicKey: vapidPub,
                privateKey: vapidPriv,
              }
            );
            if (resPush.suscripcionExpirada) {
              await invocarRpcComercio(params.supabase, "com_fn_push_desactivar_suscripcion", {
                p_negocio: neg,
                p_endpoint: sub.endpoint,
              }).catch(() => {});
            }
            return resPush.ok;
          })
        );
        pushEnviados = resultados.filter(
          (r) => r.status === "fulfilled" && r.value === true
        ).length;
      } catch {
        // No interrumpir si falla el despacho Push opcional
      }
    }
  }

  return {
    ok: true,
    requiereAlerta: Boolean(data.requiereAlerta),
    alertaEmitida,
    pushEnviados,
    horasLimite: Number(data.horasLimite) || horasLimite,
    horasDesdeUltimoCorte:
      data.horasDesdeUltimoCorte !== null && data.horasDesdeUltimoCorte !== undefined
        ? Number(data.horasDesdeUltimoCorte)
        : null,
    fechaUltimoCorte: typeof data.fechaUltimoCorte === "string" ? data.fechaUltimoCorte : null,
    titulo,
    cuerpo,
  };
}

export async function verificarYAlertarInventarioRosasAction(
  negocio: string,
  opciones?: { horasLimite?: number; cooldownHoras?: number; forzar?: boolean }
): Promise<ResultadoAlertaInventarioRosas> {
  try {
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    return await ejecutarVerificacionAlertaInventario({
      supabase,
      negocio,
      horasLimite: opciones?.horasLimite ?? 15,
      cooldownHoras: opciones?.cooldownHoras ?? 6,
      forzar: opciones?.forzar ?? false,
    });
  } catch (err) {
    return {
      ok: false,
      requiereAlerta: false,
      alertaEmitida: false,
      pushEnviados: 0,
      horasLimite: opciones?.horasLimite ?? 15,
      horasDesdeUltimoCorte: null,
      fechaUltimoCorte: null,
      error: err instanceof Error ? err.message : "Error al verificar alerta de inventario",
    };
  }
}

export async function ejecutarCronAlertaInventarioRosas(
  negocios: string[] = ["tinkay", "margaritas"],
  horasLimite = 15
): Promise<{
  ok: boolean;
  resultados: Record<string, ResultadoAlertaInventarioRosas>;
}> {
  const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = crearClienteAdmin() ?? (await crearClienteServidor());
  const resultados: Record<string, ResultadoAlertaInventarioRosas> = {};
  let okGlobal = true;
  for (const neg of negocios) {
    const r = await ejecutarVerificacionAlertaInventario({
      supabase,
      negocio: neg,
      horasLimite,
      cooldownHoras: 6,
      forzar: false,
    });
    resultados[neg] = r;
    if (!r.ok) okGlobal = false;
  }
  return { ok: okGlobal, resultados };
}

async function asegurarCatalogoVariedadesInicializado(
  supabase: any,
  neg: string
): Promise<{
  ok: true;
  items: VariedadRosaCatalogo[];
  desdeSemilla?: boolean;
  migracionPendiente?: boolean;
} | { ok: false; error: string }> {
  const { data, error } = await invocarRpcComercio(
    supabase,
    "com_fn_listar_variedades_rosa",
    { p_negocio: neg }
  );

  if (error) {
    if (esErrorMigracionPendiente(error.message)) {
      return {
        ok: true,
        items: CATALOGO_SEMILLA_VARIEDADES_ROSAS,
        desdeSemilla: true,
        migracionPendiente: true,
      };
    }
    return { ok: false, error: error.message };
  }

  if (data && data.ok === false) {
    return { ok: false, error: String(data.error || "Acceso no autorizado") };
  }

  const existentes = Array.isArray(data?.items) ? (data.items as VariedadRosaCatalogo[]) : [];
  if (existentes.length > 0) {
    return { ok: true, items: existentes, desdeSemilla: false };
  }

  // Sembrar automáticamente las variedades Floraroma en la BDD para este negocio
  const { data: dataInit, error: errInit } = await invocarRpcComercio(
    supabase,
    "com_fn_inicializar_variedades_rosa",
    {
      p_negocio: neg,
      p_variedades: CATALOGO_SEMILLA_VARIEDADES_ROSAS.map((v) => ({
        colorClave: v.colorClave,
        nombre: v.nombre,
        imagenUrl: v.imagenUrl,
        esDefecto: v.esDefecto,
        orden: v.orden,
        esPersonalizada: false,
      })),
    }
  );

  if (!errInit && dataInit?.ok && Array.isArray(dataInit.items) && dataInit.items.length > 0) {
    return { ok: true, items: dataInit.items as VariedadRosaCatalogo[], desdeSemilla: false };
  }

  return { ok: true, items: CATALOGO_SEMILLA_VARIEDADES_ROSAS, desdeSemilla: true };
}

async function leerCategoriasColoresRosasConfig(
  supabase: any,
  negocio: string
): Promise<DefinicionColorRosa[]> {
  try {
    const { crearClienteAdmin } = await import("@eco/supabase/servidor");
    const db: any = crearClienteAdmin() ?? supabase;
    const { data } = await db
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", negocio)
      .maybeSingle();

    const overrides = (data?.cfg_detalle_configuracion?.categorias_colores_rosas ?? {}) as Record<
      string,
      { etiqueta?: string; colorHex?: string; esTinturado?: boolean }
    >;

    return COLORES_ROSAS_ESTANDAR.map((c) => {
      const ov = overrides[c.clave];
      if (!ov) return c;
      return {
        ...c,
        etiqueta: ov.etiqueta?.trim() || c.etiqueta,
        colorHex: ov.colorHex?.trim() || c.colorHex,
        esTinturado: typeof ov.esTinturado === "boolean" ? ov.esTinturado : c.esTinturado,
      };
    });
  } catch {
    return COLORES_ROSAS_ESTANDAR;
  }
}

export async function listarVariedadesRosaAction(negocio: string): Promise<
  | {
      ok: true;
      items: VariedadRosaCatalogo[];
      categoriasColores: DefinicionColorRosa[];
      migracionPendiente?: boolean;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const [res, categoriasColores] = await Promise.all([
      asegurarCatalogoVariedadesInicializado(supabase, neg),
      leerCategoriasColoresRosasConfig(supabase, neg),
    ]);
    if (!res.ok) return res;
    return {
      ok: true,
      items: res.items,
      categoriasColores,
      migracionPendiente: res.migracionPendiente,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al cargar el catálogo de variedades",
    };
  }
}

export async function actualizarCategoriaColorRosaAction(entrada: {
  negocio: string;
  clave: string;
  etiqueta: string;
  colorHex?: string;
  esTinturado?: boolean;
}): Promise<{ ok: true; categoriasColores: DefinicionColorRosa[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const claveLimpia = entrada.clave.trim().toLowerCase();
    const etiquetaLimpia = entrada.etiqueta.trim();
    if (!claveLimpia || !etiquetaLimpia) {
      return { ok: false, error: "Escribe el nuevo nombre de la categoría." };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Debes iniciar sesión para editar categorías." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const { data: cfgActual, error: errRead } = await db
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", neg)
      .maybeSingle();

    if (errRead) return { ok: false, error: errRead.message };

    const detPrevio = (cfgActual?.cfg_detalle_configuracion ?? {}) as Record<string, any>;
    const catPrevias = (detPrevio.categorias_colores_rosas ?? {}) as Record<string, any>;
    const nuevasCat = {
      ...catPrevias,
      [claveLimpia]: {
        ...(catPrevias[claveLimpia] ?? {}),
        etiqueta: etiquetaLimpia,
        ...(entrada.colorHex?.trim() ? { colorHex: entrada.colorHex.trim() } : {}),
        ...(typeof entrada.esTinturado === "boolean" ? { esTinturado: entrada.esTinturado } : {}),
      },
    };

    const { error: errUpd } = await db
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .update({
        cfg_detalle_configuracion: {
          ...detPrevio,
          categorias_colores_rosas: nuevasCat,
        },
        cfg_actualizado_en: new Date().toISOString(),
      })
      .eq("cfg_negocio", neg);

    if (errUpd) return { ok: false, error: errUpd.message };

    const categoriasColores = await leerCategoriasColoresRosasConfig(supabase, neg);
    revalidarRutasTienda(neg);
    return { ok: true, categoriasColores };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al actualizar la categoría",
    };
  }
}

export async function guardarVariedadRosaAction(entrada: {
  negocio: string;
  colorClave: string;
  nombre: string;
  imagenUrl?: string;
  esDefecto?: boolean;
  id?: string | null;
}): Promise<{ ok: true; item: VariedadRosaCatalogo; items: VariedadRosaCatalogo[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const init = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    if (!init.ok) return init;
    if (init.migracionPendiente) {
      return {
        ok: false,
        error:
          "Ejecuta la migración 20261119000005_catalogo_variedades_rosas_floraroma.sql en Supabase para guardar cambios del catálogo.",
      };
    }

    const uuidValido =
      entrada.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entrada.id)
        ? entrada.id
        : null;

    const { data, error } = await invocarRpcComercio(supabase, "com_fn_guardar_variedad_rosa", {
      p_negocio: neg,
      p_color_clave: entrada.colorClave,
      p_nombre: entrada.nombre,
      p_imagen_url: entrada.imagenUrl ?? null,
      p_es_defecto: Boolean(entrada.esDefecto),
      p_id: uuidValido,
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo guardar la variedad") };

    const lista = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    revalidarRutasTienda(neg);
    return {
      ok: true,
      item: data.item as VariedadRosaCatalogo,
      items: lista.ok ? lista.items : init.items,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al guardar variedad",
    };
  }
}

export async function definirVariedadDefectoAction(entrada: {
  negocio: string;
  colorClave: string;
  variedadId: string;
}): Promise<{ ok: true; items: VariedadRosaCatalogo[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const init = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    if (!init.ok) return init;
    if (init.migracionPendiente) {
      return {
        ok: false,
        error:
          "Ejecuta la migración 20261119000005_catalogo_variedades_rosas_floraroma.sql en Supabase para guardar la variedad por defecto.",
      };
    }

    const { data, error } = await invocarRpcComercio(supabase, "com_fn_definir_variedad_defecto", {
      p_negocio: neg,
      p_color_clave: entrada.colorClave,
      p_variedad_id: entrada.variedadId,
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo actualizar la variedad por defecto") };
    }

    const lista = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    revalidarRutasTienda(neg);
    return { ok: true, items: lista.ok ? lista.items : init.items };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al definir variedad por defecto",
    };
  }
}

export async function eliminarVariedadRosaAction(entrada: {
  negocio: string;
  variedadId: string;
}): Promise<{ ok: true; items: VariedadRosaCatalogo[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const init = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    if (!init.ok) return init;
    if (init.migracionPendiente) {
      return {
        ok: false,
        error:
          "Ejecuta la migración 20261119000005_catalogo_variedades_rosas_floraroma.sql en Supabase para eliminar variedades.",
      };
    }

    const { data, error } = await invocarRpcComercio(supabase, "com_fn_eliminar_variedad_rosa", {
      p_negocio: neg,
      p_variedad_id: entrada.variedadId,
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo eliminar la variedad") };

    const lista = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    revalidarRutasTienda(neg);
    return { ok: true, items: lista.ok ? lista.items : init.items };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al eliminar variedad",
    };
  }
}

export async function eliminarVariedadesRosaLoteAction(entrada: {
  negocio: string;
  variedadIds: string[];
}): Promise<
  | { ok: true; items: VariedadRosaCatalogo[]; eliminadas: number }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const idsLimpios = Array.from(
      new Set(
        (entrada.variedadIds || []).filter((id) =>
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id || ""))
        )
      )
    );
    if (idsLimpios.length === 0) {
      return { ok: false, error: "Selecciona al menos una variedad guardada para eliminar." };
    }

    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const init = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    if (!init.ok) return init;
    if (init.migracionPendiente) {
      return {
        ok: false,
        error:
          "Ejecuta la migración 20261119000005_catalogo_variedades_rosas_floraroma.sql en Supabase para eliminar variedades.",
      };
    }

    const resultados = await Promise.all(
      idsLimpios.map((variedadId) =>
        invocarRpcComercio(supabase, "com_fn_eliminar_variedad_rosa", {
          p_negocio: neg,
          p_variedad_id: variedadId,
        })
      )
    );

    const primerFallo = resultados.find((r) => r.error || r.data?.ok === false);
    if (primerFallo) {
      return {
        ok: false,
        error: String(
          primerFallo.error?.message ||
            primerFallo.data?.error ||
            "No se pudieron eliminar las variedades seleccionadas."
        ),
      };
    }

    const lista = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    revalidarRutasTienda(neg);
    return {
      ok: true,
      items: lista.ok ? lista.items : init.items,
      eliminadas: idsLimpios.length,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al eliminar variedades",
    };
  }
}

export async function analizarFotoBonchesConAriaAction(
  negocio: string,
  imagenUrl: string
): Promise<
  | {
      ok: true;
      conteoColores: Record<string, number>;
      itemsVariedad: ItemConteoVariedad[];
      notaIa?: string;
    }
  | { ok: false; error: string; fallaIa?: import("./estado-ia").FallaIaResumen }
> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let supabaseFalla: any = null;
  try {
    const neg = normalizarNegocio(negocio);
    const urlLimpia = String(imagenUrl || "").trim();
    if (!/^https?:\/\//i.test(urlLimpia)) {
      return {
        ok: false,
        error: "La imagen debe tener una URL pública o firmada accesible para ARIA.",
      };
    }

    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    supabaseFalla = supabase;
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const catRes = await asegurarCatalogoVariedadesInicializado(supabase, neg);
    const catalogo = catRes.ok ? catRes.items : CATALOGO_SEMILLA_VARIEDADES_ROSAS;

    const defectoTexto = (clave: string) =>
      obtenerVariedadDefectoPorColor(catalogo, clave)?.nombre ?? clave;

    const { invocarAgentePorNegocio } = await import("@eco/agentes-ia");

    const promptVision =
      "[MODO_OPERATIVO_INVENTARIO] NO saludes, NO vendas ni uses herramientas de catálogo.\n" +
      "Eres un contador visual experto en floristería ecuatoriana (rosas estándar Floraroma, girasoles y orquídeas).\n" +
      "PRIMERO identifica qué aparece en la fotografía: paquetes/bonches de ROSAS, GIRASOLES, ORQUÍDEAS o una combinación.\n" +
      "A) SI HAY PAQUETES/BONCHES DE ROSAS (~25 tallos envueltos en cartón, papel o caja):\n" +
      "   1. Recorre la foto fila por fila contando CADA paquete completo (NO tallos sueltos).\n" +
      "   2. Usa ÚNICAMENTE estas 11 claves de color exactas:\n" +
      `      rojo (${defectoTexto("rojo")}), blanco (${defectoTexto("blanco")}), rosado (${defectoTexto("rosado")}), fucsia (${defectoTexto("fucsia")}), amarillo (${defectoTexto("amarillo")}), durazno (${defectoTexto("durazno")}), naranja (${defectoTexto("naranja")}), lavanda (${defectoTexto("lavanda")}), novedad (${defectoTexto("novedad")}), tinturado (${defectoTexto("tinturado")}), verde (${defectoTexto("verde")}).\n` +
      "   3. Si reconoces una variedad exacta (ej. Explorer, Freedom, Mondial, Vendela, Frutteto, Pink Floyd, Kahala, Brighton, Cool Water), indícala en variedad; si no, déjala vacía.\n" +
      "B) SI HAY GIRASOLES:\n" +
      "   1. Cuenta con precisión el número individual de GIRASOLES (flores/unidades visibles) y colócalo en `girasoles`.\n" +
      "C) SI HAY ORQUÍDEAS:\n" +
      "   1. Clasifica su color usando ÚNICAMENTE estas 5 claves: blanco, beige, verde, amarilla, lila.\n" +
      "   2. Cuenta cuántas flores/orquídeas individuales hay en total (`numero_orquideas`) y cuántas varas (`varas`).\n" +
      'Responde ÚNICAMENTE con un objeto JSON válido sin texto extra ni markdown: {"colores": {"rojo": 0}, "girasoles": 0, "variedades": [{"tipo": "rosa", "color": "rojo", "variedad": "", "cantidad": 0}], "orquideas": [{"color": "blanco", "variedad": "Orquídea Blanca", "varas": 1, "numero_orquideas": 9}], "nota": "resumen breve en 1 línea"}. Omite arreglos vacíos o valores 0.';

    const respuesta = await invocarAgentePorNegocio(neg, promptVision, {
      imageUrls: [urlLimpia],
      accessToken: session?.access_token,
      tiempoMaximoMs: 55000,
    });

    const extraido = extraerConteoJsonDesdeRespuestaAria(respuesta.response);

    // Mapear cada detección a una variedad del catálogo (cayendo en la variedad por defecto si no se identificó específicamente)
    const mapaItems = new Map<string, ItemConteoVariedad>();

    if (extraido.variedadesDetectadas && extraido.variedadesDetectadas.length > 0) {
      for (const det of extraido.variedadesDetectadas) {
        if (det.tipoFlor === "girasol") {
          const claveUnica = "girasol::girasol::girasoles";
          const prev = mapaItems.get(claveUnica);
          if (prev) {
            prev.cantidad += det.cantidad;
          } else {
            mapaItems.set(claveUnica, {
              id: `ia-gir-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              tipoFlor: "girasol",
              colorClave: "girasol",
              variedadNombre: "Girasoles",
              cantidad: Math.max(1, det.cantidad),
              origen: "ia",
            });
          }
          continue;
        }
        const esOrq = det.tipoFlor === "orquidea";
        if (esOrq) {
          const nombreOrq =
            det.variedad?.trim() ||
            `Orquídea ${det.colorClave.charAt(0).toUpperCase()}${det.colorClave.slice(1)}`;
          const claveUnica = `orquidea::${det.colorClave}::${nombreOrq.toLowerCase()}`;
          const prev = mapaItems.get(claveUnica);
          if (prev) {
            prev.cantidad += det.cantidad;
            prev.numeroFlores = (prev.numeroFlores ?? 0) + (det.numeroFlores ?? det.cantidad);
          } else {
            mapaItems.set(claveUnica, {
              id: `ia-orq-${det.colorClave}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              tipoFlor: "orquidea",
              colorClave: det.colorClave,
              variedadNombre: nombreOrq,
              cantidad: Math.max(1, det.cantidad),
              numeroFlores: det.numeroFlores ?? Math.max(1, det.cantidad),
              origen: "ia",
            });
          }
          continue;
        }

        const ref = resolverVariedadDesdeCatalogo(catalogo, det.colorClave, det.variedad);
        const nombreFinal = ref?.nombre ?? det.variedad ?? det.colorClave;
        const claveUnica = `rosa::${det.colorClave}::${nombreFinal.toLowerCase()}`;
        const prev = mapaItems.get(claveUnica);
        if (prev) {
          prev.cantidad += det.cantidad;
        } else {
          mapaItems.set(claveUnica, {
            id: `ia-${det.colorClave}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            tipoFlor: "rosa",
            colorClave: det.colorClave,
            variedadId: ref?.id,
            variedadNombre: nombreFinal,
            imagenUrl: ref?.imagenUrl,
            cantidad: det.cantidad,
            origen: "ia",
          });
        }
      }
    } else {
      for (const [colorClave, cantidad] of Object.entries(extraido.conteoColores)) {
        if (cantidad <= 0) continue;
        const ref = obtenerVariedadDefectoPorColor(catalogo, colorClave);
        const nombreFinal = ref?.nombre ?? colorClave;
        mapaItems.set(`rosa::${colorClave}::${nombreFinal.toLowerCase()}`, {
          id: `ia-${colorClave}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          tipoFlor: "rosa",
          colorClave,
          variedadId: ref?.id,
          variedadNombre: nombreFinal,
          imagenUrl: ref?.imagenUrl,
          cantidad,
          origen: "ia",
        });
      }
    }

    const itemsVariedad = Array.from(mapaItems.values());
    // La IA respondió: si había una alerta de falla abierta, se cierra.
    const { marcarIaFuncionandoServidor } = await import("./estado-ia");
    await marcarIaFuncionandoServidor({ supabase, negocio: neg, motivo: "Conteo por foto correcto" });
    return {
      ok: true,
      conteoColores: extraido.conteoColores,
      itemsVariedad,
      notaIa: extraido.notaIa,
    };
  } catch (err) {
    // Traducir el error técnico (ej. «litellm.APIError … available credits») a una alerta clara.
    const { registrarFallaIaServidor, resumirFallaIa } = await import("./estado-ia");
    const reg = await registrarFallaIaServidor({
      supabase: supabaseFalla,
      negocio: normalizarNegocio(negocio),
      error: err,
      origen: "inventario_fotos",
    });
    const falla = resumirFallaIa(reg.falla);
    return {
      ok: false,
      error: `No se pudo contar con IA: ${falla.titulo}. Escribe las flores de esta foto con «Agregar otra flor».`,
      fallaIa: falla,
    };
  }
}

export async function guardarCorteInventarioRosasAction(entrada: {
  negocio: string;
  resumenColores: Record<string, number>;
  fotos: FotoConteoBonches[];
  observaciones?: string;
}): Promise<{ ok: true; corte: CorteInventarioRosas } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_guardar_corte_inventario_rosas",
      {
        p_negocio: neg,
        p_resumen_colores: entrada.resumenColores,
        p_fotos: entrada.fotos,
        p_observaciones: entrada.observaciones ?? null,
      }
    );

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo guardar el inventario") };
    }

    revalidarRutasTienda(neg);
    return { ok: true, corte: data.corte as CorteInventarioRosas };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al guardar inventario",
    };
  }
}

// =============================================================================
// 2. GALERÍA DE DISPONIBLES PARA ENTREGA INMEDIATA (1 A 2 HORAS)
// =============================================================================

export async function listarEntregaInmediataAction(
  negocio: string,
  incluirInactivos = false
): Promise<
  | { ok: true; items: ArregloEntregaInmediata[]; migracionPendiente?: boolean }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_listar_entrega_inmediata",
      {
        p_negocio: neg,
        p_incluir_inactivos: Boolean(incluirInactivos),
      }
    );

    if (!error && data?.ok) {
      const itemsBase = Array.isArray(data.items)
        ? (data.items as ArregloEntregaInmediata[]).map((x) => ({
            ...x,
            precio: Number(x.precio) || 0,
            precioComparacion:
              x.precioComparacion != null ? Number(x.precioComparacion) : null,
            stockDisponible: Number(x.stockDisponible) || 0,
            galeriaUrls: Array.isArray(x.galeriaUrls) ? x.galeriaUrls : [],
            usos: Array.isArray(x.usos)
              ? x.usos.map((u) => String(u).trim()).filter(Boolean)
              : [],
          }))
        : [];

      if (itemsBase.length > 0) {
        const ids = itemsBase.map((it) => it.productoId).filter(Boolean);
        let prodDetallesRows: any[] | null = null;
        try {
          const esquema = supabase.schema("comun_comercio") as any;
          const { data: rowsAuth, error: errAuth } = await esquema
            .from("com_producto")
            .select("pro_id, pro_detalle_producto")
            .in("pro_id", ids);
          if (!errAuth && Array.isArray(rowsAuth) && rowsAuth.length > 0) {
            prodDetallesRows = rowsAuth;
          } else {
            const adminDb: any = crearClienteAdmin();
            if (adminDb) {
              const { data: rowsAdm } = await adminDb
                .schema("comun_comercio")
                .from("com_producto")
                .select("pro_id, pro_detalle_producto")
                .in("pro_id", ids);
              if (Array.isArray(rowsAdm)) {
                prodDetallesRows = rowsAdm;
              }
            }
          }
        } catch {
          // Hidratación opcional no bloqueante
        }

        if (prodDetallesRows && prodDetallesRows.length > 0) {
          const mapaDetalles = new Map<string, Record<string, any>>();
          for (const r of prodDetallesRows) {
            if (r?.pro_id && r?.pro_detalle_producto && typeof r.pro_detalle_producto === "object") {
              mapaDetalles.set(String(r.pro_id), r.pro_detalle_producto as Record<string, any>);
            }
          }

          return {
            ok: true,
            items: itemsBase.map((item) => {
              const det = mapaDetalles.get(item.productoId);
              if (!det) return item;
              const beneficios = normalizarCaracteristicasEntregaInmediata(
                Array.isArray(det.beneficios) ? (det.beneficios as string[]) : []
              );
              const usosDet = Array.isArray(det.usos)
                ? det.usos.map((u: unknown) => String(u || "").trim()).filter(Boolean)
                : [];
              const usosMerged = Array.from(new Set([...(item.usos ?? []), ...usosDet]));
              return {
                ...item,
                beneficios: beneficios.length > 0 ? beneficios : undefined,
                usos: usosMerged,
                categoriaOrigenId:
                  typeof det.categoria_origen_id === "string" ? det.categoria_origen_id : null,
                categoriaOrigenSlug:
                  typeof det.categoria_origen_slug === "string" ? det.categoria_origen_slug : null,
                categoriaOrigenNombre:
                  typeof det.categoria_origen_nombre === "string"
                    ? det.categoria_origen_nombre
                    : null,
                productoOrigenId:
                  typeof det.producto_origen_id === "string" ? det.producto_origen_id : null,
                varianteOrigenId:
                  typeof det.variante_origen_id === "string" ? det.variante_origen_id : null,
              };
            }),
          };
        }
      }

      return { ok: true, items: itemsBase };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    return { ok: true, items: [], migracionPendiente: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "No se pudo consultar la galería de entrega inmediata",
    };
  }
}

export async function publicarEntregaInmediataAction(entrada: {
  negocio: string;
  nombre: string;
  precio: number;
  imagenUrl: string;
  galeriaUrls?: string[];
  stock?: number;
  precioComparacion?: number | null;
  descripcion?: string;
  productoId?: string | null;
  categoriaOrigenId?: string | null;
  categoriaOrigenSlug?: string | null;
  categoriaOrigenNombre?: string | null;
  productoOrigenId?: string | null;
  varianteOrigenId?: string | null;
  beneficios?: string[] | null;
  usos?: string[] | null;
  etiquetas?: string[] | null;
}): Promise<
  | {
      ok: true;
      productoId: string;
      slug: string;
      sku: string;
      usos: string[];
      advertenciaUso?: string;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquema.rpc("com_fn_publicar_entrega_inmediata", {
      p_negocio: neg,
      p_nombre: entrada.nombre,
      p_precio: Number(entrada.precio) || 0,
      p_imagen_url: entrada.imagenUrl,
      p_stock: Math.max(1, Math.round(Number(entrada.stock) || 1)),
      p_precio_comparacion:
        entrada.precioComparacion && Number(entrada.precioComparacion) > 0
          ? Number(entrada.precioComparacion)
          : null,
      p_descripcion: entrada.descripcion ?? null,
      p_galeria:
        Array.isArray(entrada.galeriaUrls) && entrada.galeriaUrls.length > 0
          ? entrada.galeriaUrls
          : [entrada.imagenUrl],
      p_producto_id:
        entrada.productoId && /^[0-9a-f-]{36}$/i.test(entrada.productoId)
          ? entrada.productoId
          : null,
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo publicar el arreglo") };
    }

    const productoId = String(data.productoId);
    const usosInferidos = inferirUsosEntregaInmediata(entrada.nombre);
    let usosConfirmados: string[] = Array.isArray(data.usos)
      ? data.usos.map((u: unknown) => String(u).trim()).filter(Boolean)
      : [];
    let advertenciaUso: string | undefined;

    const faltanUsosInferidos = usosInferidos.some(
      (u) => !usosConfirmados.map((x) => x.toLowerCase()).includes(u.toLowerCase())
    );
    const tieneMetadatosExtendidos =
      entrada.categoriaOrigenId !== undefined ||
      entrada.categoriaOrigenSlug !== undefined ||
      entrada.categoriaOrigenNombre !== undefined ||
      entrada.productoOrigenId !== undefined ||
      entrada.varianteOrigenId !== undefined ||
      entrada.beneficios !== undefined ||
      entrada.usos !== undefined ||
      entrada.etiquetas !== undefined;

    let catSlugRevalidar: string | null = null;

    if (faltanUsosInferidos || tieneMetadatosExtendidos) {
      let dbEscritura: any = esquema;
      let { data: prodRow, error: errRead } = await dbEscritura
        .from("com_producto")
        .select("pro_categoria_principal_id, pro_detalle_producto")
        .eq("pro_id", productoId)
        .maybeSingle();

      if (errRead || !prodRow) {
        const adminDb: any = crearClienteAdmin();
        if (adminDb) {
          dbEscritura = adminDb.schema("comun_comercio");
          const resAdm = await dbEscritura
            .from("com_producto")
            .select("pro_categoria_principal_id, pro_detalle_producto")
            .eq("pro_id", productoId)
            .maybeSingle();
          prodRow = resAdm.data;
          errRead = resAdm.error;
        }
      }

      if (errRead || !prodRow) {
        if (faltanUsosInferidos) {
          advertenciaUso = `Arreglo publicado, pero no se pudo asignar el uso Condolencias / Duelo (${errRead?.message || "permisos insuficientes en tabla"}). Ejecuta la migración 20261121000001_entrega_inmediata_usos_condolencias.sql.`;
        }
      } else {
        const detActual =
          prodRow.pro_detalle_producto && typeof prodRow.pro_detalle_producto === "object"
            ? (prodRow.pro_detalle_producto as Record<string, unknown>)
            : {};

        const prevCatOrigenId =
          typeof detActual.categoria_origen_id === "string"
            ? detActual.categoria_origen_id
            : null;
        const catIdFinal =
          entrada.categoriaOrigenId !== undefined
            ? entrada.categoriaOrigenId?.trim() || null
            : prevCatOrigenId;
        const catSlugFinal =
          entrada.categoriaOrigenSlug !== undefined
            ? entrada.categoriaOrigenSlug?.trim() || null
            : typeof detActual.categoria_origen_slug === "string"
            ? detActual.categoria_origen_slug
            : null;
        const catNombreFinal =
          entrada.categoriaOrigenNombre !== undefined
            ? entrada.categoriaOrigenNombre?.trim() || null
            : typeof detActual.categoria_origen_nombre === "string"
            ? detActual.categoria_origen_nombre
            : null;

        catSlugRevalidar = catSlugFinal;

        const usosBase =
          entrada.usos !== undefined
            ? Array.isArray(entrada.usos)
              ? entrada.usos.map((u) => String(u || "").trim()).filter(Boolean)
              : []
            : Array.isArray(detActual.usos)
            ? detActual.usos.map((u) => String(u || "").trim()).filter(Boolean)
            : [];

        const textoCategoriaCondol = `${catSlugFinal || ""} ${catNombreFinal || ""}`.toLowerCase();
        const usosConCat = textoCategoriaCondol.includes("condol")
          ? [...usosBase, "condolencias"]
          : usosBase;
        const usosCombinados = combinarUsosConInferidos(usosConCat, entrada.nombre);

        const beneficiosFinal =
          entrada.beneficios !== undefined
            ? normalizarCaracteristicasEntregaInmediata(entrada.beneficios ?? [])
            : Array.isArray(detActual.beneficios)
            ? (detActual.beneficios as unknown[])
                .map((b) => String(b || "").trim())
                .filter(Boolean)
            : [];

        const etiquetasFinal =
          Array.isArray(entrada.etiquetas) && entrada.etiquetas.length > 0
            ? entrada.etiquetas.map((et) => String(et || "").trim()).filter(Boolean)
            : Array.isArray(detActual.etiquetas)
            ? (detActual.etiquetas as unknown[])
                .map((et) => String(et || "").trim())
                .filter(Boolean)
            : undefined;

        const personalizacionPrevia =
          detActual.personalizacion_floral && typeof detActual.personalizacion_floral === "object"
            ? (detActual.personalizacion_floral as Record<string, unknown>)
            : {};

        const detActualizado: Record<string, unknown> = {
          ...detActual,
          usos: usosCombinados,
          beneficios: beneficiosFinal,
          categoria_origen_id: catIdFinal,
          categoria_origen_slug: catSlugFinal,
          categoria_origen_nombre: catNombreFinal,
          categorias_secundarias: catSlugFinal ? [catSlugFinal] : [],
          producto_origen_id:
            entrada.productoOrigenId !== undefined
              ? entrada.productoOrigenId?.trim() || null
              : detActual.producto_origen_id ?? null,
          variante_origen_id:
            entrada.varianteOrigenId !== undefined
              ? entrada.varianteOrigenId?.trim() || null
              : detActual.variante_origen_id ?? null,
          personalizacion_floral: {
            ...personalizacionPrevia,
            habilitada: false,
          },
          ...(etiquetasFinal && etiquetasFinal.length > 0 ? { etiquetas: etiquetasFinal } : {}),
        };

        let { data: updRow, error: errUpd } = await dbEscritura
          .from("com_producto")
          .update({
            pro_detalle_producto: detActualizado,
            pro_actualizado_en: new Date().toISOString(),
          })
          .eq("pro_id", productoId)
          .select("pro_id")
          .maybeSingle();

        if ((errUpd || !updRow) && dbEscritura === esquema) {
          const adminDb: any = crearClienteAdmin();
          if (adminDb) {
            dbEscritura = adminDb.schema("comun_comercio");
            const resAdmUpd = await dbEscritura
              .from("com_producto")
              .update({
                pro_detalle_producto: detActualizado,
                pro_actualizado_en: new Date().toISOString(),
              })
              .eq("pro_id", productoId)
              .select("pro_id")
              .maybeSingle();
            updRow = resAdmUpd.data;
            errUpd = resAdmUpd.error;
          }
        }

        if (errUpd || !updRow) {
          if (faltanUsosInferidos) {
            advertenciaUso = `Arreglo publicado, pero no se pudo asignar el uso Condolencias / Duelo (${errUpd?.message || "sin permisos de escritura directa"}). Ejecuta la migración 20261121000001_entrega_inmediata_usos_condolencias.sql.`;
          }
        } else {
          usosConfirmados = usosCombinados;
        }

        // Sincronizar categoría secundaria (N:M) sin afectar la categoría principal de Entrega Inmediata
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        const catPrincipalId =
          typeof prodRow.pro_categoria_principal_id === "string"
            ? prodRow.pro_categoria_principal_id
            : null;
        try {
          if (
            prevCatOrigenId &&
            prevCatOrigenId !== catIdFinal &&
            prevCatOrigenId !== catPrincipalId &&
            uuidRegex.test(prevCatOrigenId)
          ) {
            await dbEscritura
              .from("com_producto_categoria")
              .delete()
              .eq("pct_producto_id", productoId)
              .eq("pct_categoria_id", prevCatOrigenId);
          }

          if (catIdFinal && catIdFinal !== catPrincipalId && uuidRegex.test(catIdFinal)) {
            await dbEscritura
              .from("com_producto_categoria")
              .upsert(
                {
                  pct_negocio: neg,
                  pct_producto_id: productoId,
                  pct_categoria_id: catIdFinal,
                  pct_es_principal: false,
                },
                { onConflict: "pct_producto_id,pct_categoria_id", ignoreDuplicates: true }
              );
          }
        } catch {
          // Sincronización N:M complementaria no bloqueante
        }
      }
    }

    revalidarRutasTienda(neg);
    if (catSlugRevalidar) {
      try {
        revalidatePath(`/categoria/${catSlugRevalidar}`);
      } catch {
        // Ignorar fuera de request Next.js
      }
    }
    return {
      ok: true,
      productoId,
      slug: String(data.slug),
      sku: String(data.sku),
      usos: usosConfirmados,
      ...(advertenciaUso ? { advertenciaUso } : {}),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al publicar arreglo disponible",
    };
  }
}

export async function descartarEntregaInmediataAction(entrada: {
  negocio: string;
  productoId: string;
  motivo: "VENDIDO_TIENDA" | "VENDIDO_WHATSAPP" | "DESCARTADO";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquema.rpc("com_fn_descartar_entrega_inmediata", {
      p_negocio: neg,
      p_producto_id: entrada.productoId,
      p_motivo: entrada.motivo,
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo retirar el arreglo") };
    }

    revalidarRutasTienda(neg);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al retirar arreglo de entrega inmediata",
    };
  }
}

export async function eliminarDefinitivoEntregaInmediataAction(entrada: {
  negocio: string;
  productoId: string;
}): Promise<{ ok: true; modo: "fisico" | "logico" } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquema.rpc("com_fn_eliminar_producto_catalogo", {
      p_negocio: neg,
      p_producto_id: entrada.productoId,
    });

    if (error) {
      return {
        ok: false,
        error: /com_fn_eliminar_producto_catalogo|Could not find the function/i.test(error.message)
          ? "Ejecuta primero la migración 20261120000002_rpc_eliminar_producto_y_entrega_inmediata.sql en el SQL Editor de Supabase."
          : error.message,
      };
    }

    if (!data?.ok) {
      return {
        ok: false,
        error: String(data?.error || "No se pudo eliminar definitivamente el arreglo."),
      };
    }

    revalidarRutasTienda(neg);
    return { ok: true, modo: data.modo === "logico" ? "logico" : "fisico" };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al eliminar definitivamente el arreglo",
    };
  }
}

export async function reactivarEntregaInmediataAction(entrada: {
  negocio: string;
  productoId: string;
  stock?: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquema.rpc("com_fn_reactivar_entrega_inmediata", {
      p_negocio: neg,
      p_producto_id: entrada.productoId,
      p_stock: Math.max(1, Math.round(Number(entrada.stock || 1))),
    });

    if (error) {
      return {
        ok: false,
        error: /com_fn_reactivar_entrega_inmediata|Could not find the function/i.test(error.message)
          ? "Ejecuta primero la migración 20261210000001_rpc_reactivar_entrega_inmediata.sql en Supabase."
          : error.message,
      };
    }

    if (!data?.ok) {
      return {
        ok: false,
        error: String(data?.error || "No se pudo reactivar el arreglo de entrega inmediata."),
      };
    }

    revalidarRutasTienda(neg);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al reactivar el arreglo de entrega inmediata",
    };
  }
}

export async function marcarVendidoEntregaInmediataAction(entrada: {
  negocio: string;
  productoId: string;
  accion: "OCULTAR" | "BORRAR";
}): Promise<
  | { ok: true; accion: "OCULTAR" | "BORRAR"; modo?: "fisico" | "logico" }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const resBaja = await descartarEntregaInmediataAction({
      negocio: neg,
      productoId: entrada.productoId,
      motivo: "VENDIDO_TIENDA",
    });
    if (!resBaja.ok) {
      return { ok: false, error: resBaja.error };
    }

    if (entrada.accion === "OCULTAR") {
      revalidarRutasTienda(neg);
      return { ok: true, accion: "OCULTAR" };
    }

    const resElim = await eliminarDefinitivoEntregaInmediataAction({
      negocio: neg,
      productoId: entrada.productoId,
    });
    if (!resElim.ok) {
      return { ok: false, error: resElim.error };
    }

    revalidarRutasTienda(neg);
    return { ok: true, accion: "BORRAR", modo: resElim.modo };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Error inesperado al procesar la venta del arreglo",
    };
  }
}

// =============================================================================
// 3. ÓRDENES DE TRABAJO (EXEQUIALES IESS), CONFIRMACIÓN DE ENTREGAS & INFORMES
// =============================================================================

export interface DatosTableroEntregas {
  usuarioActualId: string | null;
  usuarioActualNombre: string;
  rolOperativo?: string;
  esAdminOperador: boolean;
  esSubcontratado?: boolean;
  convenios: ConvenioEntregaConfig[];
  coordinadoresIess?: string[];
  entregas: RegistroEntregaEvidencia[];
  informes: InformeQuincenalEntregas[];
  pedidosPendientesTienda: PedidoPendienteConfirmacion[];
  migracionPendiente?: boolean;
}

export async function obtenerTableroEntregasAction(
  negocio: string
): Promise<{ ok: true; datos: DatosTableroEntregas } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquema.rpc("com_fn_obtener_tablero_entregas", {
      p_negocio: neg,
    });

    if (!error && data?.ok) {
      const convenios: ConvenioEntregaConfig[] =
        Array.isArray(data.convenios) && data.convenios.length > 0
          ? data.convenios
          : [
              {
                id: "conv-exequiales-defecto",
                codigo: "EXEQUIALES_IESS",
                nombre: "Exequiales del IESS",
                prefijoInforme: "INF-IESS",
                siguienteNumero: 1,
                datosProveedor: DATOS_PROVEEDOR_TINKAY_DEFECTO,
              },
            ];

      let entregasEnriquecidas: RegistroEntregaEvidencia[] = Array.isArray(data.entregas)
        ? data.entregas
        : [];

      // Enriquecer con ent_detalle_entrega vía RLS para retrocompatibilidad inmediata
      if (entregasEnriquecidas.length > 0) {
        try {
          const ids = entregasEnriquecidas
            .map((e) => e.id)
            .filter((id) => Boolean(id && /^[0-9a-f-]{36}$/i.test(id)));
          if (ids.length > 0) {
            const { data: filasDetalle } = await esquema
              .from("com_entrega_evidencia")
              .select("ent_id, ent_detalle_entrega, ent_foto_url, ent_estado, ent_hora_solicitada")
              .eq("ent_negocio", neg)
              .in("ent_id", ids);

            if (Array.isArray(filasDetalle) && filasDetalle.length > 0) {
              const mapaDetalle = new Map<string, any>();
              for (const row of filasDetalle) {
                if (row?.ent_id) mapaDetalle.set(String(row.ent_id), row);
              }
              entregasEnriquecidas = entregasEnriquecidas.map((ent) => {
                const row = mapaDetalle.get(ent.id);
                if (!row) return ent;
                const det =
                  row.ent_detalle_entrega && typeof row.ent_detalle_entrega === "object"
                    ? (row.ent_detalle_entrega as Record<string, any>)
                    : {};
                const fotoOrig =
                  ent.fotoOriginalUrl ||
                  (typeof det.foto_original_url === "string" && det.foto_original_url.trim()
                    ? det.foto_original_url.trim()
                    : null);
                const imgs =
                  Array.isArray(ent.imagenesEvidencia) && ent.imagenesEvidencia.length > 0
                    ? ent.imagenesEvidencia
                    : Array.isArray(det.imagenes_evidencia)
                      ? (det.imagenes_evidencia as ImagenEvidenciaEntrega[])
                      : undefined;
                const tieneFoto = Boolean(
                  (ent.fotoUrl || row.ent_foto_url || fotoOrig || "").trim() ||
                    (imgs && imgs.length > 0)
                );
                const estadoNormalizado =
                  ent.estado === "PROGRAMADA" && tieneFoto
                    ? ("ENTREGADA_PENDIENTE_INFORME" as const)
                    : ent.estado;

                const pagadoDet = Boolean(det.pagado ?? det.estado_facturacion === "PAGADO");
                const facturadoDet =
                  Boolean(det.facturado) ||
                  pagadoDet ||
                  Boolean(String(ent.facturaReferencia || "").trim());
                const estadoFactDet = pagadoDet
                  ? ("PAGADO" as const)
                  : facturadoDet
                    ? ("FACTURADO" as const)
                    : ("PENDIENTE" as const);

                return {
                  ...ent,
                  fotoUrl: ent.fotoUrl ?? row.ent_foto_url ?? null,
                  fotoOriginalUrl: fotoOrig,
                  imagenesEvidencia: imgs,
                  horaSolicitada:
                    ent.horaSolicitada ||
                    row.ent_hora_solicitada ||
                    (typeof det.hora_solicitada === "string" ? det.hora_solicitada : null),
                  confirmadoOperador:
                    typeof ent.confirmadoOperador === "boolean"
                      ? ent.confirmadoOperador
                      : Boolean(det.confirmado_operador),
                  confirmadoEn:
                    ent.confirmadoEn ||
                    (typeof det.confirmado_en === "string" ? det.confirmado_en : null),
                  confirmadoPorNombre:
                    ent.confirmadoPorNombre ||
                    (typeof det.confirmado_por_nombre === "string"
                      ? det.confirmado_por_nombre
                      : null),
                  ultimoInformeCorreoEn:
                    ent.ultimoInformeCorreoEn ||
                    (typeof det.ultimo_informe_correo_en === "string"
                      ? det.ultimo_informe_correo_en
                      : null),
                  ultimoInformeCorreoPara:
                    ent.ultimoInformeCorreoPara ||
                    (typeof det.ultimo_informe_correo_para === "string"
                      ? det.ultimo_informe_correo_para
                      : null),
                  totalEnviosCorreoInforme:
                    typeof ent.totalEnviosCorreoInforme === "number"
                      ? ent.totalEnviosCorreoInforme
                      : Number(det.total_envios_correo_informe || 0),
                  facturado: facturadoDet,
                  pagado: pagadoDet,
                  fechaPago: typeof det.fecha_pago === "string" ? det.fecha_pago : null,
                  estadoFacturacion: estadoFactDet,
                  ubicacionNombre:
                    ent.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
                      ? UBICACION_FIJA_EXEQUIALES
                      : ent.ubicacionNombre,
                  estado: estadoNormalizado,
                };
              });
            }
          }
        } catch {
          // Continuar con los datos del RPC si el enriquecimiento falla
        }
      }

      // Leer coordinadores configurables y fechaFactura de informes emitidos vía RLS
      let coordinadoresIess: string[] = [...COORDINADORES_IESS_DEFECTO];
      let informesEnriquecidos: InformeQuincenalEntregas[] = Array.isArray(data.informes)
        ? (data.informes as InformeQuincenalEntregas[])
        : [];
      try {
        const [{ data: convDet }, { data: infDet }] = await Promise.all([
          esquema
            .from("com_convenio_entrega")
            .select("cve_detalle_convenio")
            .eq("cve_negocio", neg)
            .eq("cve_codigo", "EXEQUIALES_IESS")
            .is("cve_eliminado_en", null)
            .maybeSingle(),
          informesEnriquecidos.length > 0
            ? esquema
                .from("com_informe_entregas")
                .select("ife_id, ife_factura_referencia, ife_detalle_informe")
                .eq("ife_negocio", neg)
                .in(
                  "ife_id",
                  informesEnriquecidos.map((i) => i.id).filter(Boolean)
                )
            : Promise.resolve({ data: null }),
        ]);

        const listaCoords = convDet?.cve_detalle_convenio?.coordinadores_iess;
        if (Array.isArray(listaCoords) && listaCoords.length > 0) {
          const limpios = listaCoords
            .map((x: any) => String(x || "").trim())
            .filter(Boolean);
          if (limpios.length > 0) coordinadoresIess = limpios;
        }

        if (Array.isArray(infDet) && infDet.length > 0) {
          const mapInf = new Map<string, any>();
          for (const r of infDet) {
            if (r?.ife_id) mapInf.set(String(r.ife_id), r);
          }
          informesEnriquecidos = informesEnriquecidos.map((inf) => {
            const r = mapInf.get(inf.id);
            if (!r) return inf;
            const det =
              r.ife_detalle_informe && typeof r.ife_detalle_informe === "object"
                ? (r.ife_detalle_informe as Record<string, any>)
                : {};
            const factRef = r.ife_factura_referencia ?? inf.facturaReferencia ?? null;
            const pagadoInf = Boolean(det.pagado ?? det.estadoFacturacion === "PAGADO");
            const facturadoInf =
              Boolean(det.facturado) || pagadoInf || Boolean(String(factRef || "").trim());
            const estadoFactInf = pagadoInf
              ? ("PAGADO" as const)
              : facturadoInf
                ? ("FACTURADO" as const)
                : ("PENDIENTE" as const);
            return {
              ...inf,
              facturaReferencia: factRef,
              fechaFactura:
                inf.fechaFactura ||
                (typeof det.fechaFactura === "string" ? det.fechaFactura : null),
              facturado: facturadoInf,
              pagado: pagadoInf,
              fechaPago: typeof det.fechaPago === "string" ? det.fechaPago : null,
              estadoFacturacion: estadoFactInf,
            };
          });

          const mapInfEnr = new Map(informesEnriquecidos.map((x) => [x.id, x]));
          entregasEnriquecidas = entregasEnriquecidas.map((ent) => {
            if (!ent.informeId) return ent;
            const infAsoc = mapInfEnr.get(ent.informeId);
            if (!infAsoc) return ent;
            const pagadoFinal = Boolean(ent.pagado || infAsoc.pagado);
            const facturadoFinal = Boolean(ent.facturado || infAsoc.facturado || pagadoFinal);
            return {
              ...ent,
              facturaReferencia: ent.facturaReferencia ?? infAsoc.facturaReferencia ?? null,
              facturado: facturadoFinal,
              pagado: pagadoFinal,
              fechaPago: ent.fechaPago ?? infAsoc.fechaPago ?? null,
              estadoFacturacion: pagadoFinal
                ? ("PAGADO" as const)
                : facturadoFinal
                  ? ("FACTURADO" as const)
                  : ("PENDIENTE" as const),
            };
          });
        }
      } catch {
        // Ignorar si RLS o columnas aún no están listas
      }

      return {
        ok: true,
        datos: {
          usuarioActualId: data.usuarioActualId ? String(data.usuarioActualId) : null,
          usuarioActualNombre: String(data.usuarioActualNombre || "Colaborador"),
          rolOperativo: data.rolOperativo ? String(data.rolOperativo) : undefined,
          esAdminOperador: Boolean(data.esAdminOperador),
          esSubcontratado: Boolean(data.esSubcontratado),
          convenios,
          coordinadoresIess,
          entregas: entregasEnriquecidas,
          informes: informesEnriquecidos,
          pedidosPendientesTienda: Array.isArray(data.pedidosPendientesTienda)
            ? data.pedidosPendientesTienda
            : [],
        },
      };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "Acceso no autorizado") };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    return {
      ok: true,
      datos: {
        usuarioActualId: user?.id ?? null,
        usuarioActualNombre: user?.email?.split("@")[0] || "Colaborador",
        esAdminOperador: true,
        convenios: [
          {
            id: "conv-exequiales-defecto",
            codigo: "EXEQUIALES_IESS",
            nombre: "Exequiales del IESS",
            prefijoInforme: "INF-IESS",
            siguienteNumero: 1,
            datosProveedor: DATOS_PROVEEDOR_TINKAY_DEFECTO,
          },
        ],
        entregas: [],
        informes: [],
        pedidosPendientesTienda: [],
        migracionPendiente: true,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al cargar el tablero de entregas",
    };
  }
}

export async function registrarOSincronizarEntregaAction(entrada: {
  negocio: string;
  uuidCliente: string;
  entregaId?: string | null;
  tipoOrigen: TipoOrigenEntrega;
  convenioId?: string | null;
  proformaId?: string | null;
  soloProgramarOt?: boolean;
  entregadorNombre?: string;
  fallecidoDestinatario?: string;
  fechaServicio?: string;
  capturadoEn?: string;
  descripcionServicio: string;
  salaServicio?: string;
  horaSolicitada?: string;
  ubicacionNombre?: string;
  coordinadorNombre?: string;
  recursosUtilizados?: string;
  latitud?: number | null;
  longitud?: number | null;
  precisionMetros?: number | null;
  direccionGps?: string | null;
  fotoUrl?: string | null;
  fotoOriginalUrl?: string | null;
  imagenesEvidencia?: ImagenEvidenciaEntrega[];
  mapaUrl?: string | null;
  facturaReferencia?: string | null;
  documentosAdjuntos?: string | null;
  observaciones?: string | null;
  costoDeliveryRealUsd?: number | null;
}): Promise<
  | { ok: true; entregaId: string; codigoOt: string; estado: string }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const detalleExtraPayload: Record<string, any> = {};
    if (entrada.salaServicio) detalleExtraPayload.sala_servicio = entrada.salaServicio;
    if (entrada.horaSolicitada) detalleExtraPayload.hora_solicitada = entrada.horaSolicitada;
    if (entrada.fotoOriginalUrl) detalleExtraPayload.foto_original_url = entrada.fotoOriginalUrl;
    if (Array.isArray(entrada.imagenesEvidencia) && entrada.imagenesEvidencia.length > 0) {
      detalleExtraPayload.imagenes_evidencia = entrada.imagenesEvidencia;
    }
    const costoDeliveryRealNorm =
      entrada.costoDeliveryRealUsd != null &&
      Number.isFinite(Number(entrada.costoDeliveryRealUsd)) &&
      Number(entrada.costoDeliveryRealUsd) >= 0
        ? Math.round(Number(entrada.costoDeliveryRealUsd) * 100) / 100
        : null;
    if (
      entrada.tipoOrigen === "PEDIDO_TIENDA" &&
      !entrada.soloProgramarOt &&
      costoDeliveryRealNorm === null
    ) {
      return {
        ok: false,
        error: "Debes ingresar el valor real pagado al delivery (puede ser 0).",
      };
    }
    if (costoDeliveryRealNorm !== null) {
      detalleExtraPayload.costo_delivery_real_usd = costoDeliveryRealNorm;
      detalleExtraPayload.costo_delivery_real_actualizado_en = new Date().toISOString();
    }

    const { data, error } = await esquema.rpc("com_fn_registrar_o_sincronizar_entrega", {
      p_negocio: neg,
      p_payload: {
        uuidCliente: entrada.uuidCliente,
        entregaId:
          entrada.entregaId && /^[0-9a-f-]{36}$/i.test(entrada.entregaId)
            ? entrada.entregaId
            : null,
        tipoOrigen: entrada.tipoOrigen,
        convenioId:
          entrada.convenioId && /^[0-9a-f-]{36}$/i.test(entrada.convenioId)
            ? entrada.convenioId
            : null,
        proformaId:
          entrada.proformaId && /^[0-9a-f-]{36}$/i.test(entrada.proformaId)
            ? entrada.proformaId
            : null,
        soloProgramarOt: Boolean(entrada.soloProgramarOt),
        entregadorNombre: entrada.entregadorNombre,
        fallecidoDestinatario: entrada.fallecidoDestinatario ?? "",
        fechaServicio: entrada.fechaServicio,
        capturadoEn: entrada.capturadoEn,
        descripcionServicio: entrada.descripcionServicio,
        salaServicio: entrada.salaServicio ?? "",
        horaSolicitada: entrada.horaSolicitada ?? "",
        ubicacionNombre:
          entrada.tipoOrigen === "ORDEN_TRABAJO_CONVENIO"
            ? UBICACION_FIJA_EXEQUIALES
            : entrada.ubicacionNombre ?? "",
        detalleExtra:
          Object.keys(detalleExtraPayload).length > 0 ? detalleExtraPayload : undefined,
        coordinadorNombre: entrada.coordinadorNombre,
        recursosUtilizados: entrada.recursosUtilizados,
        latitud: entrada.latitud != null ? String(entrada.latitud) : null,
        longitud: entrada.longitud != null ? String(entrada.longitud) : null,
        precisionMetros:
          entrada.precisionMetros != null ? String(entrada.precisionMetros) : null,
        direccionGps: entrada.direccionGps,
        fotoUrl: entrada.fotoUrl,
        fotoOriginalUrl: entrada.fotoOriginalUrl ?? null,
        imagenesEvidencia: entrada.imagenesEvidencia ?? undefined,
        mapaUrl: entrada.mapaUrl,
        facturaReferencia: entrada.facturaReferencia,
        documentosAdjuntos: entrada.documentosAdjuntos,
        observaciones: entrada.observaciones,
      },
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo registrar la entrega") };
    }

    const entregaIdGuardada = String(data.entregaId);

    // Respaldo RLS inmediato para fecha solicitada (órdenes con fecha previa), ubicación fija Exequiales, foto original, galería, hora solicitada y estado ENTREGADO
    if (entregaIdGuardada && /^[0-9a-f-]{36}$/i.test(entregaIdGuardada)) {
      try {
        const { data: actual } = await esquema
          .from("com_entrega_evidencia")
          .select("ent_detalle_entrega, ent_estado, ent_foto_url")
          .eq("ent_id", entregaIdGuardada)
          .eq("ent_negocio", neg)
          .maybeSingle();

        const detPrev =
          actual?.ent_detalle_entrega && typeof actual.ent_detalle_entrega === "object"
            ? (actual.ent_detalle_entrega as Record<string, any>)
            : {};

        const imgsNormalizadas = normalizarImagenesEvidenciaEntrega({
          fotoUrl: entrada.fotoUrl ?? actual?.ent_foto_url ?? null,
          fotoOriginalUrl: entrada.fotoOriginalUrl ?? null,
          imagenesEvidencia: entrada.imagenesEvidencia,
        });

        const detNuevo: Record<string, any> = {
          ...detPrev,
          ...(entrada.salaServicio ? { sala_servicio: entrada.salaServicio } : {}),
          ...(entrada.horaSolicitada ? { hora_solicitada: entrada.horaSolicitada } : {}),
          ...(entrada.fotoOriginalUrl ? { foto_original_url: entrada.fotoOriginalUrl } : {}),
          ...(imgsNormalizadas.length > 0 ? { imagenes_evidencia: imgsNormalizadas } : {}),
        };

        const patch: Record<string, any> = {
          ent_detalle_entrega: detNuevo,
          ent_actualizado_en: new Date().toISOString(),
        };
        if (entrada.tipoOrigen === "ORDEN_TRABAJO_CONVENIO") {
          patch.ent_ubicacion_nombre = UBICACION_FIJA_EXEQUIALES;
          patch.ent_direccion_gps = UBICACION_FIJA_EXEQUIALES;
        }
        if (entrada.fechaServicio) {
          patch.ent_fecha_servicio = entrada.fechaServicio;
          patch.ent_capturado_en = entrada.capturadoEn || entrada.fechaServicio;
        }
        if (entrada.horaSolicitada) {
          patch.ent_hora_solicitada = entrada.horaSolicitada;
        }
        if (imgsNormalizadas.length > 0 && actual?.ent_estado === "PROGRAMADA") {
          patch.ent_estado = "ENTREGADA_PENDIENTE_INFORME";
        }

        await esquema
          .from("com_entrega_evidencia")
          .update(patch)
          .eq("ent_id", entregaIdGuardada)
          .eq("ent_negocio", neg);
      } catch {
        // No bloquear si el RPC ya persistió todo
      }
    }

    // Propagar valor real pagado al delivery a la proforma y orden de taller vinculada (para comisiones)
    if (costoDeliveryRealNorm !== null && entrada.proformaId && /^[0-9a-f-]{36}$/i.test(entrada.proformaId)) {
      try {
        const ahoraCostoIso = new Date().toISOString();
        const { data: prfRow } = await esquema
          .from("com_proforma")
          .select("prf_detalle_proforma")
          .eq("prf_id", entrada.proformaId)
          .eq("prf_negocio", neg)
          .maybeSingle();
        if (prfRow) {
          const detPrf = ((prfRow as any).prf_detalle_proforma ?? {}) as Record<string, any>;
          const logPrf = (detPrf.logistica_entrega ?? {}) as Record<string, any>;
          await esquema
            .from("com_proforma")
            .update({
              prf_detalle_proforma: {
                ...detPrf,
                costo_delivery_real_usd: costoDeliveryRealNorm,
                costo_delivery_real_actualizado_en: ahoraCostoIso,
                logistica_entrega: {
                  ...logPrf,
                  costo_delivery_real_usd: costoDeliveryRealNorm,
                },
              },
              prf_actualizado_en: ahoraCostoIso,
            })
            .eq("prf_id", entrada.proformaId)
            .eq("prf_negocio", neg);
        }
        const { data: otaRows } = await esquema
          .from("com_orden_taller")
          .select("ota_id, ota_detalle_orden")
          .eq("ota_proforma_id", entrada.proformaId)
          .eq("ota_negocio", neg)
          .is("ota_eliminado_en", null);
        for (const otaRow of (otaRows ?? []) as any[]) {
          const detOta = (otaRow.ota_detalle_orden ?? {}) as Record<string, any>;
          await esquema
            .from("com_orden_taller")
            .update({
              ota_detalle_orden: {
                ...detOta,
                costo_delivery_real_usd: costoDeliveryRealNorm,
                costo_delivery_real_actualizado_en: ahoraCostoIso,
              },
              ota_actualizado_en: ahoraCostoIso,
            })
            .eq("ota_id", otaRow.ota_id);
        }
      } catch {
        // No bloquear si el RPC ya persistió la entrega
      }
    }

    if (!entrada.soloProgramarOt) {
      const { despacharPushCambioEstadoPedidoTodosLosRoles } = await import(
        "./notificaciones-pedidos-push"
      );
      await despacharPushCambioEstadoPedidoTodosLosRoles({
        supabase,
        negocio: neg,
        pedidoId: entrada.proformaId || entregaIdGuardada,
        codigoOrden: String(data.codigoOt || "PEDIDO"),
        nuevoEstado: "ENTREGADO",
        etiquetaEstado: "Entregado (GPS)",
        compradorNombre: entrada.fallecidoDestinatario || entrada.coordinadorNombre || null,
      });
    }

    revalidarRutasTienda(neg);
    return {
      ok: true,
      entregaId: entregaIdGuardada,
      codigoOt: String(data.codigoOt || "OT"),
      estado: String(data.estado || "ENTREGADA_PENDIENTE_INFORME"),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al sincronizar entrega",
    };
  }
}

function escaparHtmlCorreoExequial(texto?: string | null): string {
  return String(texto || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function enviarCorreoInformeIndividualExequial(params: {
  supabase: any;
  negocio: string;
  entregaId: string;
  esActualizacion: boolean;
}): Promise<{ ok: true; destino: string } | { ok: false; error: string }> {
  try {
    const esquemaCom = params.supabase.schema("comun_comercio") as any;
    const esquemaCfg = params.supabase.schema("comun_configuracion") as any;

    const { data: row, error: errRow } = await esquemaCom
      .from("com_entrega_evidencia")
      .select("*")
      .eq("ent_id", params.entregaId)
      .eq("ent_negocio", params.negocio)
      .maybeSingle();

    if (errRow || !row) {
      return {
        ok: false,
        error: errRow?.message || "No se encontró la entrega para generar el informe.",
      };
    }

    const { data: convenio } = await esquemaCom
      .from("com_convenio_entrega")
      .select("cve_datos_proveedor")
      .eq("cve_negocio", params.negocio)
      .is("cve_eliminado_en", null)
      .order("cve_secuencial", { ascending: true })
      .limit(1)
      .maybeSingle();

    const { data: cfgNeg } = await esquemaCfg
      .from("cfg_negocio")
      .select("cfg_detalle_configuracion")
      .eq("cfg_negocio", params.negocio)
      .maybeSingle();

    const datosProveedor: DatosProveedorInformeIess = {
      ...DATOS_PROVEEDOR_TINKAY_DEFECTO,
      ...(convenio?.cve_datos_proveedor && typeof convenio.cve_datos_proveedor === "object"
        ? convenio.cve_datos_proveedor
        : {}),
    };

    const detCfg =
      cfgNeg?.cfg_detalle_configuracion && typeof cfgNeg.cfg_detalle_configuracion === "object"
        ? (cfgNeg.cfg_detalle_configuracion as Record<string, any>)
        : {};

    const correoDestino = String(
      (typeof detCfg.correoNotificaciones === "string" && detCfg.correoNotificaciones.trim()) ||
        datosProveedor.correoElectronico ||
        DATOS_PROVEEDOR_TINKAY_DEFECTO.correoElectronico ||
        "tinkay.uio@gmail.com"
    )
      .trim()
      .toLowerCase();

    const detEnt =
      row.ent_detalle_entrega && typeof row.ent_detalle_entrega === "object"
        ? (row.ent_detalle_entrega as Record<string, any>)
        : {};

    const codigoOt = String(
      row.ent_codigo_ot || `OT-${String(row.ent_secuencial || 0).padStart(4, "0")}`
    );
    const salaEfectiva = resolverSalaExequialEfectiva(
      row.ent_sala_servicio || detEnt.sala_servicio
    );
    const fechaYmd = obtenerFechaYmdEcuador(row.ent_fecha_servicio) || obtenerFechaHoyEcuadorYmd();
    const fechaHoraLegible = obtenerFechaHoraLocalEcuadorInput(row.ent_fecha_servicio).replace(
      "T",
      " "
    );

    const imagenesLista = normalizarImagenesEvidenciaEntrega({
      fotoUrl: row.ent_foto_url || null,
      fotoOriginalUrl:
        typeof detEnt.foto_original_url === "string" ? detEnt.foto_original_url : null,
      imagenesEvidencia: Array.isArray(detEnt.imagenes_evidencia)
        ? (detEnt.imagenes_evidencia as ImagenEvidenciaEntrega[])
        : [],
    });

    const fotoPrincipalParaPdf =
      row.ent_foto_url ||
      imagenesLista.find((x) => x.tipo === "GPS")?.url ||
      imagenesLista[0]?.url ||
      null;

    const registroParaPdf: RegistroEntregaEvidencia = {
      id: String(row.ent_id),
      uuidCliente: String(row.ent_uuid_cliente || row.ent_id),
      codigoOt,
      tipoOrigen: row.ent_tipo_origen || "ORDEN_TRABAJO_CONVENIO",
      entregadorNombre: String(row.ent_entregador_nombre || RESPONSABLE_ENTREGA_POR_ASIGNAR),
      fallecidoDestinatario: String(row.ent_fallecido_destinatario || ""),
      fechaServicio: String(row.ent_fecha_servicio || new Date().toISOString()),
      capturadoEn: String(
        row.ent_capturado_en || row.ent_fecha_servicio || new Date().toISOString()
      ),
      descripcionServicio: String(row.ent_descripcion_servicio || "Set condolencias (3 arreglos)"),
      salaServicio: salaEfectiva,
      ubicacionNombre:
        row.ent_tipo_origen === "ORDEN_TRABAJO_CONVENIO"
          ? UBICACION_FIJA_EXEQUIALES
          : String(row.ent_ubicacion_nombre || "Exequiales del IESS"),
      coordinadorNombre: row.ent_coordinador_nombre || null,
      recursosUtilizados: row.ent_recursos_utilizados || "Flores, follaje, bases y oasis",
      latitud: row.ent_latitud != null ? Number(row.ent_latitud) : null,
      longitud: row.ent_longitud != null ? Number(row.ent_longitud) : null,
      precisionMetros: row.ent_precision_metros != null ? Number(row.ent_precision_metros) : null,
      direccionGps: row.ent_direccion_gps || null,
      fotoUrl: fotoPrincipalParaPdf,
      fotoOriginalUrl:
        typeof detEnt.foto_original_url === "string" ? detEnt.foto_original_url : null,
      imagenesEvidencia: imagenesLista,
      mapaUrl: row.ent_mapa_url || null,
      facturaReferencia: row.ent_factura_referencia || null,
      documentosAdjuntos: row.ent_documentos_adjuntos || null,
      observaciones: row.ent_observaciones || null,
      estado: row.ent_estado || "ENTREGADA_PENDIENTE_INFORME",
    };

    const { generarPdfInformeQuincenalIess } = await import("./pdf-informe-iess");
    const pdfBytes = await generarPdfInformeQuincenalIess({
      numeroInforme: codigoOt,
      fechaInforme: obtenerFechaHoyEcuadorYmd(),
      fechaInicio: fechaYmd,
      fechaFin: fechaYmd,
      datosProveedor,
      entregas: [registroParaPdf],
      facturaGlobal: row.ent_factura_referencia || undefined,
      documentosAdjuntosGlobal: row.ent_documentos_adjuntos || undefined,
      incluirPortadaResumen: false,
    });

    const salaSlug = salaEfectiva
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const nombrePdf = `Informe-Exequiales-${codigoOt}-${fechaYmd}-${salaSlug || "Sala"}.pdf`;

    const prefijoAsunto = params.esActualizacion ? "[Actualizado] " : "";
    const asunto = `${prefijoAsunto}Informe Exequiales ${codigoOt} · ${fechaYmd} · ${salaEfectiva}`;

    const linksFotosHtml =
      imagenesLista.length > 0
        ? `<div style="margin:14px 0;padding:12px 14px;border-radius:10px;background:#F2F6F3;border:1px solid #CEDDD3;">
            <p style="margin:0 0 8px;font-weight:700;color:#2F4737;font-size:13px;">Imágenes de evidencia (${imagenesLista.length}):</p>
            <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.7;">
              ${imagenesLista
                .map(
                  (img) =>
                    `<li><a href="${escaparHtmlCorreoExequial(img.url)}" style="color:#2F4737;font-weight:600;">${escaparHtmlCorreoExequial(
                      img.etiqueta ||
                        (img.tipo === "ORIGINAL"
                          ? "Foto Original"
                          : img.tipo === "GPS"
                            ? "Foto con Georreferencia"
                            : "Foto Adicional")
                    )}</a></li>`
                )
                .join("")}
            </ul>
          </div>`
        : "";

    const html = `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:620px;margin:0 auto;color:#1F1C19;">
      <div style="background:#2F4737;color:#FFFFFF;padding:18px 22px;border-radius:12px 12px 0 0;">
        <p style="margin:0;font-size:12px;letter-spacing:0.06em;text-transform:uppercase;opacity:0.85;">Tinkay Floristería · Exequiales IESS</p>
        <h2 style="margin:6px 0 0;font-size:20px;">${params.esActualizacion ? "Informe Actualizado" : "Informe de Entrega Confirmada"} · ${escaparHtmlCorreoExequial(codigoOt)}</h2>
      </div>
      <div style="border:1px solid #E6E2DA;border-top:none;border-radius:0 0 12px 12px;padding:18px 22px;background:#FFFFFF;">
        <p style="margin:0 0 14px;font-size:14px;color:#3A3530;">
          Se adjunta el informe PDF oficial correspondiente a la orden <strong>${escaparHtmlCorreoExequial(codigoOt)}</strong>${params.esActualizacion ? " con los cambios actualizados por el operador" : " confirmada con todos los datos completos"}.
        </p>
        <table style="width:100%;border-collapse:collapse;font-size:13.5px;margin-bottom:14px;">
          <tr><td style="padding:6px 0;color:#6E6861;width:165px;"><strong>N.º de Orden:</strong></td><td style="padding:6px 0;">${escaparHtmlCorreoExequial(codigoOt)}</td></tr>
          <tr><td style="padding:6px 0;color:#6E6861;"><strong>Fecha de Entrega:</strong></td><td style="padding:6px 0;">${escaparHtmlCorreoExequial(fechaHoraLegible || fechaYmd)}</td></tr>
          <tr><td style="padding:6px 0;color:#6E6861;"><strong>Sala de Entrega:</strong></td><td style="padding:6px 0;"><strong>${escaparHtmlCorreoExequial(salaEfectiva)}</strong></td></tr>
          <tr><td style="padding:6px 0;color:#6E6861;"><strong>Servicio:</strong></td><td style="padding:6px 0;">${escaparHtmlCorreoExequial(registroParaPdf.descripcionServicio)}</td></tr>
          <tr><td style="padding:6px 0;color:#6E6861;"><strong>Persona Fallecida:</strong></td><td style="padding:6px 0;">${escaparHtmlCorreoExequial(registroParaPdf.fallecidoDestinatario)}</td></tr>
          <tr><td style="padding:6px 0;color:#6E6861;"><strong>Responsable:</strong></td><td style="padding:6px 0;">${escaparHtmlCorreoExequial(registroParaPdf.entregadorNombre)}</td></tr>
          ${registroParaPdf.coordinadorNombre ? `<tr><td style="padding:6px 0;color:#6E6861;"><strong>Coordinador:</strong></td><td style="padding:6px 0;">${escaparHtmlCorreoExequial(registroParaPdf.coordinadorNombre)}</td></tr>` : ""}
          ${registroParaPdf.observaciones ? `<tr><td style="padding:6px 0;color:#6E6861;"><strong>Observaciones:</strong></td><td style="padding:6px 0;">${escaparHtmlCorreoExequial(registroParaPdf.observaciones)}</td></tr>` : ""}
        </table>
        ${linksFotosHtml}
        <p style="margin:14px 0 0;font-size:12px;color:#847D74;">Generado automáticamente desde el Portal Operativo de Tinkay Floristería.</p>
      </div>
    </div>`;

    const { enviarCorreo } = await import("@eco/notificaciones/enviar-correo");
    const resCorreo = await enviarCorreo({
      negocio: params.negocio,
      para: correoDestino,
      asunto,
      html,
      adjuntos: [
        {
          filename: nombrePdf,
          content: Buffer.from(pdfBytes).toString("base64"),
          contentType: "application/pdf",
          encoding: "base64",
        },
      ],
    });

    if (!resCorreo.ok) {
      return { ok: false, error: resCorreo.error };
    }

    const ahoraIso = new Date().toISOString();
    const totalEnvios = Number(detEnt.total_envios_correo_informe || 0) + 1;
    await esquemaCom
      .from("com_entrega_evidencia")
      .update({
        ent_detalle_entrega: {
          ...detEnt,
          ultimo_informe_correo_en: ahoraIso,
          ultimo_informe_correo_para: correoDestino,
          total_envios_correo_informe: totalEnvios,
        },
        ent_actualizado_en: ahoraIso,
      })
      .eq("ent_id", params.entregaId)
      .eq("ent_negocio", params.negocio);

    return { ok: true, destino: correoDestino };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "No se pudo generar o enviar el informe por correo.",
    };
  }
}

export async function actualizarEntregaEvidenciaAction(entrada: {
  negocio: string;
  entregaId: string;
  cambios: {
    fallecidoDestinatario?: string;
    fechaServicio?: string;
    descripcionServicio?: string;
    salaServicio?: string;
    horaSolicitada?: string;
    ubicacionNombre?: string;
    coordinadorNombre?: string;
    recursosUtilizados?: string;
    entregadorNombre?: string;
    facturaReferencia?: string;
    documentosAdjuntos?: string;
    observaciones?: string;
    fotoUrl?: string | null;
    fotoOriginalUrl?: string | null;
    imagenesEvidencia?: ImagenEvidenciaEntrega[];
    mapaUrl?: string;
    confirmadoOperador?: boolean;
    confirmadoPorNombre?: string;
    anular?: boolean;
  };
  enviarCorreoInforme?: boolean;
  esReenvioActualizacion?: boolean;
}): Promise<
  | {
      ok: true;
      correoEnviado?: boolean;
      correoDestino?: string;
      correoError?: string;
      estadoFinal?: string;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const ahoraIso = new Date().toISOString();
    const cambiosRpc: Record<string, any> = {
      ...entrada.cambios,
      ...(entrada.cambios.ubicacionNombre !== undefined
        ? { ubicacionNombre: UBICACION_FIJA_EXEQUIALES }
        : {}),
      ...(entrada.cambios.confirmadoOperador === true ? { confirmadoEn: ahoraIso } : {}),
    };

    const { data, error } = await esquema.rpc("com_fn_actualizar_entrega_evidencia", {
      p_negocio: neg,
      p_entrega_id: entrada.entregaId,
      p_cambios: cambiosRpc,
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo actualizar la entrega") };
    }

    let estadoFinal = String(data.estado || "");
    let yaEstabaConfirmada = false;

    try {
      const { data: rowActual } = await esquema
        .from("com_entrega_evidencia")
        .select("ent_id, ent_tipo_origen, ent_estado, ent_foto_url, ent_orden_taller_id, ent_detalle_entrega")
        .eq("ent_id", entrada.entregaId)
        .eq("ent_negocio", neg)
        .maybeSingle();

      if (rowActual) {
        const detPrev =
          rowActual.ent_detalle_entrega && typeof rowActual.ent_detalle_entrega === "object"
            ? (rowActual.ent_detalle_entrega as Record<string, any>)
            : {};
        yaEstabaConfirmada = Boolean(detPrev.confirmado_operador);

        const detNuevo: Record<string, any> = { ...detPrev };
        if (entrada.cambios.salaServicio !== undefined) {
          detNuevo.sala_servicio = entrada.cambios.salaServicio || null;
        }
        if (entrada.cambios.horaSolicitada !== undefined) {
          detNuevo.hora_solicitada = entrada.cambios.horaSolicitada || null;
        }
        if (entrada.cambios.fotoOriginalUrl !== undefined) {
          detNuevo.foto_original_url = entrada.cambios.fotoOriginalUrl || null;
        }
        if (Array.isArray(entrada.cambios.imagenesEvidencia)) {
          detNuevo.imagenes_evidencia = entrada.cambios.imagenesEvidencia;
        }
        if (typeof entrada.cambios.confirmadoOperador === "boolean") {
          detNuevo.confirmado_operador = entrada.cambios.confirmadoOperador;
          if (entrada.cambios.confirmadoOperador) {
            detNuevo.confirmado_en = ahoraIso;
            if (entrada.cambios.confirmadoPorNombre) {
              detNuevo.confirmado_por_nombre = entrada.cambios.confirmadoPorNombre;
            }
          }
        }

        const imgsLista = Array.isArray(entrada.cambios.imagenesEvidencia)
          ? entrada.cambios.imagenesEvidencia
          : Array.isArray(detNuevo.imagenes_evidencia)
            ? (detNuevo.imagenes_evidencia as ImagenEvidenciaEntrega[])
            : [];

        const fotoPrincipalFinal =
          entrada.cambios.fotoUrl !== undefined
            ? entrada.cambios.fotoUrl || null
            : rowActual.ent_foto_url || null;

        const tieneAlgunaFoto = Boolean(
          (fotoPrincipalFinal || "").trim() ||
            (typeof detNuevo.foto_original_url === "string" &&
              detNuevo.foto_original_url.trim()) ||
            imgsLista.length > 0
        );

        const patch: Record<string, any> = {
          ent_detalle_entrega: detNuevo,
          ent_actualizado_en: ahoraIso,
        };
        if (rowActual.ent_tipo_origen === "ORDEN_TRABAJO_CONVENIO") {
          patch.ent_ubicacion_nombre = UBICACION_FIJA_EXEQUIALES;
          patch.ent_direccion_gps = UBICACION_FIJA_EXEQUIALES;
        }
        if (entrada.cambios.fotoUrl !== undefined) {
          patch.ent_foto_url = fotoPrincipalFinal;
        }
        if (entrada.cambios.observaciones !== undefined) {
          patch.ent_observaciones = entrada.cambios.observaciones || null;
        }
        if (entrada.cambios.horaSolicitada !== undefined) {
          patch.ent_hora_solicitada = entrada.cambios.horaSolicitada || null;
        }

        if (
          !entrada.cambios.anular &&
          tieneAlgunaFoto &&
          rowActual.ent_estado === "PROGRAMADA"
        ) {
          patch.ent_estado = "ENTREGADA_PENDIENTE_INFORME";
          estadoFinal = "ENTREGADA_PENDIENTE_INFORME";
          if (rowActual.ent_orden_taller_id) {
            await invocarRpcComercio(supabase, "com_fn_actualizar_estado_taller", {
              p_negocio: neg,
              p_orden_id: rowActual.ent_orden_taller_id,
              p_nuevo_estado: "ENTREGADO",
              p_notas_taller: null,
            }).catch(() => {});
          }
        } else {
          estadoFinal = String(rowActual.ent_estado || estadoFinal);
        }

        await esquema
          .from("com_entrega_evidencia")
          .update(patch)
          .eq("ent_id", entrada.entregaId)
          .eq("ent_negocio", neg);
      }
    } catch {
      // Continuar con resultado principal del RPC
    }

    const debeEnviarCorreo = Boolean(
      !entrada.cambios.anular &&
        (entrada.enviarCorreoInforme ||
          entrada.cambios.confirmadoOperador === true ||
          yaEstabaConfirmada)
    );

    let correoEnviado = false;
    let correoDestino: string | undefined;
    let correoError: string | undefined;

    if (debeEnviarCorreo) {
      const esAct = Boolean(
        entrada.esReenvioActualizacion ||
          (yaEstabaConfirmada && entrada.cambios.confirmadoOperador !== true)
      );
      const resMail = await enviarCorreoInformeIndividualExequial({
        supabase,
        negocio: neg,
        entregaId: entrada.entregaId,
        esActualizacion: esAct,
      });
      if (resMail.ok) {
        correoEnviado = true;
        correoDestino = resMail.destino;
      } else {
        correoError = resMail.error;
      }
    }

    revalidarRutasTienda(neg);
    return {
      ok: true,
      correoEnviado,
      correoDestino,
      correoError,
      estadoFinal: estadoFinal || undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al actualizar entrega",
    };
  }
}

export async function emitirInformeQuincenalAction(entrada: {
  negocio: string;
  convenioId?: string | null;
  numeroInforme: string;
  fechaInforme: string;
  fechaInicio: string;
  fechaFin: string;
  entregasIds: string[];
  datosProveedor: DatosProveedorInformeIess;
  facturaReferencia?: string;
  fechaFactura?: string;
  documentosAdjuntos?: string;
  pdfUrl?: string | null;
}): Promise<
  | { ok: true; informeId: string; numeroInforme: string }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const { data, error } = await esquema.rpc("com_fn_emitir_informe_quincenal", {
      p_negocio: neg,
      p_payload: {
        convenioId:
          entrada.convenioId && /^[0-9a-f-]{36}$/i.test(entrada.convenioId)
            ? entrada.convenioId
            : null,
        numeroInforme: entrada.numeroInforme,
        fechaInforme: entrada.fechaInforme,
        fechaInicio: entrada.fechaInicio,
        fechaFin: entrada.fechaFin,
        entregasIds: entrada.entregasIds,
        datosProveedor: entrada.datosProveedor,
        facturaReferencia: entrada.facturaReferencia ?? "",
        documentosAdjuntos: entrada.documentosAdjuntos ?? "",
        pdfUrl: entrada.pdfUrl ?? null,
      },
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo emitir el informe quincenal") };
    }

    const informeId = String(data.informeId);
    if (entrada.fechaFactura && /^[0-9a-f-]{36}$/i.test(informeId)) {
      try {
        const { data: rowInf } = await esquema
          .from("com_informe_entregas")
          .select("ife_detalle_informe")
          .eq("ife_id", informeId)
          .eq("ife_negocio", neg)
          .maybeSingle();
        const detPrev =
          rowInf?.ife_detalle_informe && typeof rowInf.ife_detalle_informe === "object"
            ? (rowInf.ife_detalle_informe as Record<string, any>)
            : {};
        await esquema
          .from("com_informe_entregas")
          .update({
            ife_detalle_informe: { ...detPrev, fechaFactura: entrada.fechaFactura },
            ife_actualizado_en: new Date().toISOString(),
          })
          .eq("ife_id", informeId)
          .eq("ife_negocio", neg);
      } catch {
        // Ignorar si no tiene detalle aún
      }
    }

    revalidarRutasTienda(neg);
    return {
      ok: true,
      informeId,
      numeroInforme: String(data.numeroInforme),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al guardar informe quincenal",
    };
  }
}

export async function eliminarEntregaExequialAction(entrada: {
  negocio: string;
  entregaId: string;
}): Promise<{ ok: true; codigoOt: string } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_eliminar_entrega_exequial",
      {
        p_negocio: neg,
        p_entrega_id: entrada.entregaId,
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      return { ok: true, codigoOt: String(data.codigoOt || "OT") };
    }
    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo eliminar la orden.") };
    }

    // Respaldo RLS mientras se ejecuta la migración 20261208000002
    const ahora = new Date().toISOString();
    const { data: rowElim, error: errDel } = await esquema
      .from("com_entrega_evidencia")
      .update({
        ent_estado: "ANULADA",
        ent_eliminado_en: ahora,
        ent_actualizado_en: ahora,
      })
      .eq("ent_id", entrada.entregaId)
      .eq("ent_negocio", neg)
      .select("ent_codigo_ot, ent_orden_taller_id")
      .maybeSingle();

    if (errDel) return { ok: false, error: errDel.message };
    if (rowElim?.ent_orden_taller_id) {
      await esquema
        .from("com_orden_taller")
        .update({ ota_estado_taller: "ANULADO", ota_eliminado_en: ahora, ota_actualizado_en: ahora })
        .eq("ota_id", rowElim.ent_orden_taller_id)
        .eq("ota_negocio", neg);
    }

    revalidarRutasTienda(neg);
    return { ok: true, codigoOt: String(rowElim?.ent_codigo_ot || "OT") };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al eliminar la orden exequial",
    };
  }
}

export async function actualizarFacturaInformeAction(entrada: {
  negocio: string;
  informeId: string;
  facturaReferencia: string;
  fechaFactura?: string | null;
  pagado?: boolean;
  fechaPago?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const facturaLimpia = entrada.facturaReferencia.trim() || null;
    const fechaLimpia = entrada.fechaFactura?.trim() || null;
    const fechaPagoLimpia = entrada.fechaPago?.trim() || null;
    const pagadoBool = typeof entrada.pagado === "boolean" ? entrada.pagado : undefined;

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_actualizar_factura_informe",
      {
        p_negocio: neg,
        p_informe_id: entrada.informeId,
        p_factura_referencia: facturaLimpia ?? "",
        p_fecha_factura: fechaLimpia,
        p_pagado: pagadoBool ?? null,
        p_fecha_pago: fechaPagoLimpia,
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      return { ok: true };
    }
    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo actualizar la factura.") };
    }

    const { data: rowInf } = await esquema
      .from("com_informe_entregas")
      .select("ife_detalle_informe")
      .eq("ife_id", entrada.informeId)
      .eq("ife_negocio", neg)
      .maybeSingle();

    const detPrev =
      rowInf?.ife_detalle_informe && typeof rowInf.ife_detalle_informe === "object"
        ? (rowInf.ife_detalle_informe as Record<string, any>)
        : {};

    const pagadoFinal = pagadoBool ?? Boolean(detPrev.pagado);
    const facturadoFinal = Boolean(facturaLimpia) || pagadoFinal;
    const estadoFactFinal = pagadoFinal ? "PAGADO" : facturadoFinal ? "FACTURADO" : "PENDIENTE";

    const ahora = new Date().toISOString();
    const { error: errUp } = await esquema
      .from("com_informe_entregas")
      .update({
        ife_factura_referencia: facturaLimpia,
        ife_detalle_informe: {
          ...detPrev,
          fechaFactura: fechaLimpia,
          facturado: facturadoFinal,
          pagado: pagadoFinal,
          fechaPago: fechaPagoLimpia,
          estadoFacturacion: estadoFactFinal,
        },
        ife_actualizado_en: ahora,
      })
      .eq("ife_id", entrada.informeId)
      .eq("ife_negocio", neg);

    if (errUp) return { ok: false, error: errUp.message };

    await esquema
      .from("com_entrega_evidencia")
      .update({ ent_factura_referencia: facturaLimpia, ent_actualizado_en: ahora })
      .eq("ent_informe_id", entrada.informeId)
      .eq("ent_negocio", neg);

    revalidarRutasTienda(neg);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al actualizar factura del informe",
    };
  }
}

export async function guardarCoordinadoresConvenioAction(entrada: {
  negocio: string;
  coordinadores: string[];
}): Promise<{ ok: true; coordinadores: string[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const esquema = supabase.schema("comun_comercio") as any;

    const listaLimpia = Array.from(
      new Set(entrada.coordinadores.map((c) => c.trim()).filter(Boolean))
    );

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_guardar_coordinadores_convenio",
      {
        p_negocio: neg,
        p_coordinadores: listaLimpia,
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      return { ok: true, coordinadores: listaLimpia };
    }
    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    const { data: rowConv } = await esquema
      .from("com_convenio_entrega")
      .select("cve_detalle_convenio")
      .eq("cve_negocio", neg)
      .eq("cve_codigo", "EXEQUIALES_IESS")
      .is("cve_eliminado_en", null)
      .maybeSingle();

    const detPrev =
      rowConv?.cve_detalle_convenio && typeof rowConv.cve_detalle_convenio === "object"
        ? (rowConv.cve_detalle_convenio as Record<string, any>)
        : {};

    const { error: errUp } = await esquema
      .from("com_convenio_entrega")
      .update({
        cve_detalle_convenio: { ...detPrev, coordinadores_iess: listaLimpia },
        cve_actualizado_en: new Date().toISOString(),
      })
      .eq("cve_negocio", neg)
      .eq("cve_codigo", "EXEQUIALES_IESS");

    if (errUp) return { ok: false, error: errUp.message };

    revalidarRutasTienda(neg);
    return { ok: true, coordinadores: listaLimpia };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al guardar lista de coordinadores",
    };
  }
}

// =============================================================================
// 4. PROGRAMACIÓN, ENVÍO DIARIO DE PEDIDOS Y CONSOLA DE TALLER FLORAL
// =============================================================================

export interface DatosConsolaTallerYDespacho {
  rolOperativo?: string;
  esAdminEstricto?: boolean;
  puedeEliminarLogico?: boolean;
  usuarioActualNombre: string;
  ordenes: OrdenTrabajoTaller[];
  ordenesEliminadas?: OrdenTrabajoTaller[];
  productosCatalogo: ProductoLigeroSelectorTaller[];
  repartidoresNegocio?: RepartidorDisponibleNegocio[];
  estadosConfig?: EstadoPedidoConfig[];
  migracionPendiente?: boolean;
}

async function notificarPersonalTallerODespacho(params: {
  negocio: string;
  titulo: string;
  contenidoHtml: string;
  urlAccion: string;
  roles: readonly string[];
  claveReferencia?: string;
}) {
  try {
    const {
      obtenerDestinatariosStaffNegocio,
      persistirNotificacionesInternasResiliente,
    } = await import("@eco/notificaciones/notificar-usuario");

    const destinatarios = await obtenerDestinatariosStaffNegocio(
      params.negocio,
      undefined,
      params.roles
    );
    const conId = destinatarios.filter((d) => Boolean(d.id));
    if (conId.length === 0) return;

    const codigoNeg =
      params.negocio === "tinkay"
        ? "TNK"
        : params.negocio === "margaritas"
          ? "MRG"
          : params.negocio === "fastfix"
            ? "FFH"
            : "TRQ";

    const itemsNotif = conId.flatMap((d) => [
      {
        usuarioId: String(d.id),
        negocioCode: codigoNeg,
        canal: "IN_APP" as const,
        titulo: params.titulo,
        contenidoHtml: params.contenidoHtml,
        urlAccion: params.urlAccion,
        claveReferencia: params.claveReferencia,
      },
      {
        usuarioId: String(d.id),
        negocioCode: codigoNeg,
        canal: "PUSH" as const,
        titulo: params.titulo,
        contenidoHtml: params.contenidoHtml,
        urlAccion: params.urlAccion,
        claveReferencia: params.claveReferencia ? `${params.claveReferencia}:push` : undefined,
      },
    ]);

    await persistirNotificacionesInternasResiliente(params.negocio, itemsNotif);
  } catch {
    // No interrumpir flujo operativo si el canal de notificación falla
  }
}

export async function obtenerConsolaTallerYDespachoAction(
  negocio: string
): Promise<
  | { ok: true; datos: DatosConsolaTallerYDespacho }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const { leerEstadosPedidosConfig, obtenerConfiguracionLogisticaAction } = await import(
      "./acciones-logistica"
    );
    const { clasificarSectorReparto, extraerCoordenadasDeTexto } = await import("./logistica");
    const [estadosConfig, cfgLog] = await Promise.all([
      leerEstadosPedidosConfig(neg, supabase),
      obtenerConfiguracionLogisticaAction(neg).catch(() => null),
    ]);
    const sectoresRepartoCfg = cfgLog?.sectoresReparto ?? [];
    const resolverSectorOrden = (o: {
      sectorReparto?: string | null;
      retiroEnLocal?: boolean;
      enlaceMapa?: string | null;
      ubicacionEntrega?: string | null;
      salaServicio?: string | null;
    }): string | null => {
      if (o.retiroEnLocal) return null;
      const explicito = String(o.sectorReparto ?? "").trim();
      if (explicito) return explicito;
      return (
        clasificarSectorReparto(
          sectoresRepartoCfg,
          extraerCoordenadasDeTexto(o.enlaceMapa),
          [o.ubicacionEntrega, o.salaServicio].filter(Boolean).join(" ")
        )?.nombre ?? null
      );
    };

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_obtener_consola_taller_y_despacho",
      { p_negocio: neg }
    );

    if (!error && data?.ok) {
      const ordenes: OrdenTrabajoTaller[] = Array.isArray(data.ordenes)
        ? (data.ordenes as any[]).map((o) => {
            const itemsNorm: ItemOrdenTaller[] = Array.isArray(o.items)
              ? (o.items as any[]).map((it) => {
                  const pers = it.personalizacion_floral ?? it.personalizacionFloral;
                  const fotoRef =
                    pers?.fotoReferenciaUrl ||
                    it.foto_referencia_url ||
                    it.fotoReferenciaUrl ||
                    it.imagen ||
                    it.imagenUrl ||
                    undefined;
                  return {
                    ...it,
                    descripcion: String(it.descripcion || it.producto_nombre || it.nombre || "Arreglo"),
                    cantidad: Number(it.cantidad ?? 1),
                    imagenUrl: fotoRef ? String(fotoRef) : undefined,
                    fotoReferenciaUrl: fotoRef ? String(fotoRef) : undefined,
                    mismosColoresFoto: Boolean(pers?.mismosColoresFoto || it.mismosColoresFoto),
                  };
                })
              : [];
            return {
              ...o,
              clasificacionPedido: inferirClasificacionPedido({
                clasificacionExplicita: o.clasificacionPedido,
                origenTipo: o.origenTipo,
                retiroEnLocal: Boolean(o.retiroEnLocal),
                salaServicio: o.salaServicio,
                productoResumen: o.productoResumen,
                ubicacionEntrega: o.ubicacionEntrega,
                metodoPago: o.metodoPago,
                items: itemsNorm,
              }),
              totalUsd: Number(o.totalUsd ?? 0),
              items: itemsNorm,
              franjaHoraria: o.franjaHoraria
                ? normalizarFranjaHorariaTienda(String(o.franjaHoraria))
                : null,
            };
          })
        : [];
      const productosCatalogo: ProductoLigeroSelectorTaller[] = Array.isArray(
        data.productosCatalogo
      )
        ? (data.productosCatalogo as any[]).map((p) => ({
            productoId: String(p.productoId),
            productoNombre: String(p.productoNombre),
            tipoProducto: p.tipoProducto ? String(p.tipoProducto) : undefined,
            esRenta: Boolean(p.esRenta),
            varianteId: p.varianteId ? String(p.varianteId) : undefined,
            sku: String(p.sku || ""),
            varianteNombre: String(p.varianteNombre || "Estándar"),
            pvp: Number(p.pvp ?? 0),
            portadaUrl: p.portadaUrl ? String(p.portadaUrl) : undefined,
          }))
        : [];

      const repartidoresNegocio: RepartidorDisponibleNegocio[] = Array.isArray(
        data.repartidoresNegocio
      )
        ? (data.repartidoresNegocio as any[]).map((r) => ({
            usuarioId: String(r.usuarioId),
            nombre: String(r.nombre || "Repartidor"),
            correo: r.correo ? String(r.correo) : undefined,
            modalidad: r.modalidad === "EXTERNO" ? "EXTERNO" : "INTERNO",
          }))
        : [];

      const dbMetaConsola: any = crearClienteAdmin() ?? supabase;
      const mapaExtraOta = new Map<
        string,
        {
          conversacionId: string | null;
          detalleOrden: Record<string, any>;
          totalUsdReal: number | null;
          mostrarValorEnTaller: boolean;
        }
      >();
      const idsOtaConsola = ordenes
        .map((o) => String(o.id || ""))
        .filter((id) => /^[0-9a-f-]{36}$/i.test(id));
      if (idsOtaConsola.length > 0) {
        try {
          const { data: filasExtraOta } = await dbMetaConsola
            .schema("comun_comercio")
            .from("com_orden_taller")
            .select("ota_id, ota_conversacion_id, ota_total_usd, ota_detalle_orden")
            .in("ota_id", idsOtaConsola);
          if (Array.isArray(filasExtraOta)) {
            for (const f of filasExtraOta as any[]) {
              const detF =
                f.ota_detalle_orden && typeof f.ota_detalle_orden === "object"
                  ? (f.ota_detalle_orden as Record<string, any>)
                  : {};
              const convF =
                (f.ota_conversacion_id ? String(f.ota_conversacion_id).trim() : "") ||
                (detF.conversacion_id ? String(detF.conversacion_id).trim() : "") ||
                null;
              mapaExtraOta.set(String(f.ota_id), {
                conversacionId: convF,
                detalleOrden: detF,
                totalUsdReal: f.ota_total_usd != null ? Number(f.ota_total_usd) : null,
                mostrarValorEnTaller: Boolean(detF.mostrar_valor_en_taller),
              });
            }
          }
        } catch {
          // Respaldo seguro si falla la consulta auxiliar
        }
      }

      const rolStrTmp = String(data.rolOperativo || "").toUpperCase();
      const esSoloTallerSrv = rolStrTmp === "TALLER";

      const ordenesEnriquecidas = ordenes.map((o) => {
        const tokVista = String(o.tarjetaToken || o.proformaId || o.id);
        const esCondolOta = o.tarjetaTipo === "CONDOLENCIAS_PLANA";
        const extraOta = mapaExtraOta.get(String(o.id));
        const detOrd =
          extraOta?.detalleOrden ?? (o as any).detalleOrden ?? (o as any).ota_detalle_orden;
        const sectorExplicito =
          o.sectorReparto ??
          (detOrd && typeof detOrd === "object" ? detOrd.sector_reparto : null) ??
          null;
        const mostrarValTaller = Boolean(
          extraOta?.mostrarValorEnTaller ??
            (detOrd && typeof detOrd === "object" ? detOrd.mostrar_valor_en_taller : false)
        );
        const totalResuelto =
          esSoloTallerSrv && mostrarValTaller && extraOta?.totalUsdReal != null
            ? extraOta.totalUsdReal
            : o.totalUsd;
        const fotoRefDet =
          detOrd && typeof detOrd === "object" && detOrd.foto_referencia_url
            ? String(detOrd.foto_referencia_url).trim()
            : null;
        const fotoRefItem =
          o.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl)?.fotoReferenciaUrl ||
          o.items.find((it) => it.fotoReferenciaUrl || it.imagenUrl)?.imagenUrl ||
          null;
        const fotoRefFinal = fotoRefItem || fotoRefDet || null;
        const itemsFinal =
          fotoRefFinal && o.items.length > 0 && !fotoRefItem
            ? o.items.map((it, idx) =>
                idx === 0
                  ? { ...it, imagenUrl: fotoRefFinal, fotoReferenciaUrl: fotoRefFinal }
                  : it
              )
            : o.items;
        return {
          ...o,
          items: itemsFinal,
          totalUsd: totalResuelto,
          conversacionId: extraOta?.conversacionId ?? o.conversacionId ?? null,
          fotoReferenciaUrl: fotoRefFinal,
          fotosTaller: normalizarFotosTallerPedido(
            detOrd && typeof detOrd === "object" ? detOrd.fotos_taller : null
          ),
          mostrarValorEnTaller: mostrarValTaller,
          sectorReparto: resolverSectorOrden({
            sectorReparto: sectorExplicito ? String(sectorExplicito) : null,
            retiroEnLocal: o.retiroEnLocal,
            enlaceMapa: o.enlaceMapa,
            ubicacionEntrega: o.ubicacionEntrega,
            salaServicio: o.salaServicio,
          }),
          tarjetaToken: tokVista,
          tarjetaTokenEdicion: generarTokenEdicionTarjetaServidor(tokVista),
          tarjetaConfidencial: esCondolOta
            ? false
            : Boolean(o.tarjetaConfidencial ?? o.tarjetaMetadata?.confidencial_solo_qr),
          tarjetaDiseno: o.tarjetaDiseno ?? o.tarjetaMetadata?.diseno,
        };
      });

      const rolStr = data.rolOperativo ? String(data.rolOperativo) : undefined;
      const esAdminEstricto =
        typeof data.esAdminEstricto === "boolean"
          ? data.esAdminEstricto
          : rolStr === "SUPERADMIN" || rolStr === "ADMINISTRADOR";
      const puedeEliminarLogico =
        typeof data.puedeEliminarLogico === "boolean"
          ? data.puedeEliminarLogico
          : esAdminEstricto || rolStr === "OPERADOR" || rolStr === "VENTAS";

      const ordenesEliminadas: OrdenTrabajoTaller[] =
        esAdminEstricto && Array.isArray(data.ordenesEliminadas)
          ? (data.ordenesEliminadas as any[]).map((o) => {
              const itemsNorm = Array.isArray(o.items) ? o.items : [];
              return {
                ...o,
                clasificacionPedido: inferirClasificacionPedido({
                  clasificacionExplicita: o.clasificacionPedido,
                  origenTipo: o.origenTipo,
                  retiroEnLocal: Boolean(o.retiroEnLocal),
                  salaServicio: o.salaServicio,
                  productoResumen: o.productoResumen,
                  ubicacionEntrega: o.ubicacionEntrega,
                  metodoPago: o.metodoPago,
                  items: itemsNorm,
                }),
                totalUsd: Number(o.totalUsd ?? 0),
                items: itemsNorm,
                franjaHoraria: o.franjaHoraria
                  ? normalizarFranjaHorariaTienda(String(o.franjaHoraria))
                  : null,
              };
            })
          : [];

      return {
        ok: true,
        datos: {
          rolOperativo: rolStr,
          esAdminEstricto,
          puedeEliminarLogico,
          usuarioActualNombre: String(data.usuarioActualNombre || "Operador"),
          ordenes: ordenesEnriquecidas,
          ordenesEliminadas,
          productosCatalogo,
          repartidoresNegocio,
          estadosConfig,
        },
      };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "Acceso no autorizado") };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    // Respaldo híbrido sobre tablas existentes (com_proforma + com_entrega_evidencia + com_producto)
    // si la migración 20261116000001 aún no ha sido ejecutada en Supabase remoto.
    const db: any = crearClienteAdmin() ?? supabase;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const hoyYmd = obtenerFechaHoyEcuadorYmd();

    const [resPrf, resEnt, resProd] = await Promise.all([
      db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("*")
        .eq("prf_negocio", neg)
        .is("prf_eliminado_en", null)
        .order("prf_creado_en", { ascending: false })
        .limit(250),
      db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select("*")
        .eq("ent_negocio", neg)
        .is("ent_eliminado_en", null)
        .order("ent_creado_en", { ascending: false })
        .limit(200),
      db
        .schema("comun_comercio")
        .from("com_variante")
        .select("var_id, var_producto_id, var_sku, var_nombre, var_precio, var_detalle_variante, com_producto!inner(pro_id, pro_nombre, pro_activo, pro_eliminado_en, pro_detalle_producto)")
        .eq("var_negocio", neg)
        .eq("var_activo", true)
        .is("var_eliminado_en", null)
        .limit(200),
    ]);

    const ordenesRespaldo: OrdenTrabajoTaller[] = [];

    for (const f of resPrf.data ?? []) {
      const estadoPrf = String(f.prf_estado || "").toUpperCase();
      if (["CANCELADO", "ANULADO", "NO_ACEPTADA"].includes(estadoPrf)) continue;
      const det = (f.prf_detalle_proforma ?? {}) as Record<string, any>;
      const tipoOrig = String(det.tipo_origen || "");
      if (
        tipoOrig === "PROFORMA_EVENTO" &&
        ![
          "ORDEN_CONFIRMADA",
          "RESERVADA_70",
          "APROBADA",
          "EN_PREPARACION",
          "LISTO_TALLER",
          "EN_RUTA",
          "ENTREGADO",
          "ENTREGADO_CONFIRMADO",
          "CERRADO",
        ].includes(estadoPrf)
      ) {
        continue;
      }

      const log = (det.logistica_entrega ?? {}) as Record<string, any>;
      const itemsRaw = Array.isArray(det.items) ? det.items : [];
      const items: ItemOrdenTaller[] = itemsRaw.map((it: any) => {
        const pers = it.personalizacion_floral ?? it.personalizacionFloral;
        const resumenPers =
          pers && typeof pers === "object" && pers.resumenTexto
            ? String(pers.resumenTexto)
            : "";
        const descBase = String(it.producto_nombre || it.descripcion || it.nombre || "Arreglo");
        const fotoRef =
          pers?.fotoReferenciaUrl ||
          it.foto_referencia_url ||
          it.fotoReferenciaUrl ||
          it.imagen ||
          it.imagenUrl ||
          undefined;
        return {
          sku: it.sku ? String(it.sku) : undefined,
          descripcion: resumenPers ? `${descBase} [${resumenPers}]` : descBase,
          cantidad: Number(it.cantidad ?? 1),
          precioUnitario: Number(it.pvp_unitario ?? it.precio_unitario ?? 0),
          imagenUrl: fotoRef ? String(fotoRef) : undefined,
          fotoReferenciaUrl: fotoRef ? String(fotoRef) : undefined,
          mismosColoresFoto: Boolean(pers?.mismosColoresFoto),
          dedicatoria: it.dedicatoria?.mensaje
            ? `Para: ${it.dedicatoria.para || "-"} | De: ${it.dedicatoria.de || "-"} — "${it.dedicatoria.mensaje}"`
            : undefined,
        };
      });

      const estTaller: EstadoOrdenTaller = (det.estado_taller as EstadoOrdenTaller) ||
        (estadoPrf === "CERRADO"
          ? "CERRADO"
          : estadoPrf === "ENTREGADO_CONFIRMADO"
            ? "CONFIRMADO"
            : estadoPrf === "ENTREGADO" || det.entrega_confirmada
              ? "ENTREGADO"
              : estadoPrf === "EN_RUTA"
                ? "EN_RUTA"
                : estadoPrf === "LISTO_TALLER"
                  ? "LISTO_ENTREGA"
                  : estadoPrf === "EN_PREPARACION"
                    ? "EN_PREPARACION"
                    : "PENDIENTE_ENVIO");

      const resumenProdPrf =
        items.map((i) => `${i.cantidad}x ${i.descripcion}`).join(" + ") || "Pedido floral";
      const ubicacionPrf = String(log.direccion || det.ubicacion?.direccion || "");
      const retiroPrf = Boolean(log.retiro_en_local);

      ordenesRespaldo.push({
        id: String(f.prf_id),
        codigo: String(
          det.codigo_orden || det.codigo_proforma || `TNK-ORD-${String(f.prf_secuencial ?? 1).padStart(4, "0")}`
        ),
        origenTipo:
          tipoOrig === "PROFORMA_EVENTO"
            ? "PROFORMA_EVENTO"
            : tipoOrig === "MANUAL_ADMIN"
              ? "MANUAL_ADMIN"
              : "VENTA_TIENDA",
        clasificacionPedido: inferirClasificacionPedido({
          clasificacionExplicita: det.clasificacion_pedido ? String(det.clasificacion_pedido) : null,
          origenTipo: tipoOrig,
          retiroEnLocal: retiroPrf,
          salaServicio: log.sala_servicio || det.sala_servicio || null,
          productoResumen: resumenProdPrf,
          ubicacionEntrega: ubicacionPrf,
          tieneEvento: Boolean(det.evento),
          items,
        }),
        proformaId: String(f.prf_id),
        estadoTaller: estTaller,
        estadoPago: estadoPrf,
        metodoPago: det.metodo_pago ? String(det.metodo_pago) : "web",
        fechaPedido: String(f.prf_creado_en),
        fechaEntrega: String(
          log.fecha_entrega || log.fechaEntrega || det.evento?.fechaEvento || hoyYmd
        ).slice(0, 10),
        fechaElaboracion: det.fecha_elaboracion ? String(det.fecha_elaboracion).slice(0, 10) : undefined,
        franjaHoraria: normalizarFranjaHorariaTienda(
          String(log.franja_horaria || log.franjaHoraria || "A) 09:00 - 13:00")
        ),
        horaEspecifica: log.hora_exacta || det.evento?.horaEvento || null,
        productoResumen: resumenProdPrf,
        items,
        clienteSolicita: String(
          det.comprador?.nombreCompleto || det.comprador?.nombre || "Cliente Tienda"
        ),
        clienteTelefono: String(det.comprador?.whatsapp || det.comprador?.telefono || ""),
        destinatarioFallecido: String(
          log.destinatario_nombre || log.destinatarioNombre || det.comprador?.nombreCompleto || ""
        ),
        salaServicio: log.sala_servicio || det.sala_servicio || null,
        ubicacionEntrega: ubicacionPrf,
        sectorReparto: resolverSectorOrden({
          sectorReparto: log.sector_reparto ? String(log.sector_reparto) : null,
          retiroEnLocal: retiroPrf,
          enlaceMapa: log.enlace_mapa || log.enlaceMapa || null,
          ubicacionEntrega: ubicacionPrf,
          salaServicio: log.sala_servicio || det.sala_servicio || null,
        }),
        enlaceMapa: log.enlace_mapa || log.enlaceMapa || null,
        retiroEnLocal: retiroPrf,
        dedicatoria:
          det.tarjeta?.mensaje ||
          items.map((i) => i.dedicatoria).filter(Boolean).join(" || ") ||
          undefined,
        tarjetaToken: String(det.tarjeta?.token || f.prf_token_aprobacion || f.prf_id),
        tarjetaTipo:
          det.tarjeta?.tipo === "CONDOLENCIAS_PLANA" ||
          det.tarjeta?.tipo === "SOLO_DIGITAL" ||
          det.tarjeta?.tipo === "DIPTICO"
            ? det.tarjeta.tipo
            : resumenProdPrf.toLowerCase().includes("condolen")
              ? "CONDOLENCIAS_PLANA"
              : "DIPTICO",
        tarjetaMusicaUrl: det.tarjeta?.musica_url || det.tarjeta?.musicaUrl || null,
        tarjetaMusicaTitulo: det.tarjeta?.musica_titulo || det.tarjeta?.musicaTitulo || null,
        tarjetaLyrics: Array.isArray(det.tarjeta?.lyrics) ? det.tarjeta.lyrics : [],
        tarjetaMetadata:
          det.tarjeta?.metadata && typeof det.tarjeta.metadata === "object"
            ? det.tarjeta.metadata
            : {},
        observaciones: det.notas_taller || det.evento?.notasEvento || undefined,
        totalUsd: Number(f.prf_total ?? 0),
        enviadoTallerEn: det.enviado_taller_en || null,
        entregadoEn: det.entrega_capturado_en || null,
        evidenciaFotoUrl: det.entrega_foto_url || null,
        evidenciaMapaUrl: det.entrega_mapa_url || null,
        evidenciaLatitud: det.entrega_latitud != null ? Number(det.entrega_latitud) : null,
        evidenciaLongitud: det.entrega_longitud != null ? Number(det.entrega_longitud) : null,
        entregadoPorNombre: det.entrega_entregador_nombre || null,
        actualizadoTallerNombre: det.actualizado_taller_por || null,
      });
    }

    for (const e of resEnt.data ?? []) {
      if (e.ent_tipo_origen !== "ORDEN_TRABAJO_CONVENIO" || e.ent_estado === "ANULADA") continue;
      const detEnt = (e.ent_detalle_entrega ?? {}) as Record<string, any>;
      const estTaller: EstadoOrdenTaller =
        e.ent_estado !== "PROGRAMADA"
          ? "ENTREGADO"
          : (detEnt.estado_taller as EstadoOrdenTaller) || "ENVIADO_TALLER";

      ordenesRespaldo.push({
        id: String(e.ent_id),
        codigo: String(e.ent_codigo_ot || `OT-${String(e.ent_secuencial ?? 1).padStart(4, "0")}`),
        origenTipo: "EXEQUIALES_LLAMADA",
        clasificacionPedido: "EXEQUIALES",
        entregaId: String(e.ent_id),
        estadoTaller: estTaller,
        estadoPago: "CONVENIO_IESS",
        metodoPago: "convenio",
        fechaPedido: String(e.ent_creado_en),
        fechaEntrega: String(e.ent_fecha_servicio || hoyYmd).slice(0, 10),
        fechaElaboracion: String(e.ent_fecha_servicio || hoyYmd).slice(0, 10),
        horaEspecifica: e.ent_hora_solicitada || detEnt.hora_solicitada || null,
        productoResumen: String(e.ent_descripcion_servicio || "Set condolencias (3 arreglos)"),
        items: [
          {
            descripcion: String(e.ent_descripcion_servicio || "Set condolencias (3 arreglos)"),
            cantidad: 1,
          },
        ],
        clienteSolicita: String(e.ent_coordinador_nombre || detEnt.quien_solicita || "Exequiales IESS"),
        destinatarioFallecido: String(e.ent_fallecido_destinatario || ""),
        salaServicio: e.ent_sala_servicio || detEnt.sala_servicio || null,
        ubicacionEntrega: String(e.ent_ubicacion_nombre || "Exequiales del IESS"),
        dedicatoria: detEnt.tarjeta?.mensaje || detEnt.dedicatoria || undefined,
        tarjetaToken: String(detEnt.tarjeta?.token || e.ent_id),
        tarjetaTipo:
          detEnt.tarjeta?.tipo === "DIPTICO" ||
          detEnt.tarjeta?.tipo === "SOLO_DIGITAL" ||
          detEnt.tarjeta?.tipo === "CONDOLENCIAS_PLANA"
            ? detEnt.tarjeta.tipo
            : "CONDOLENCIAS_PLANA",
        tarjetaMusicaUrl: detEnt.tarjeta?.musica_url || detEnt.tarjeta?.musicaUrl || null,
        tarjetaMusicaTitulo: detEnt.tarjeta?.musica_titulo || detEnt.tarjeta?.musicaTitulo || null,
        tarjetaLyrics: Array.isArray(detEnt.tarjeta?.lyrics) ? detEnt.tarjeta.lyrics : [],
        tarjetaMetadata:
          detEnt.tarjeta?.metadata && typeof detEnt.tarjeta.metadata === "object"
            ? detEnt.tarjeta.metadata
            : {},
        observaciones: e.ent_observaciones || undefined,
        enviadoTallerEn: String(e.ent_creado_en),
        entregadoEn: e.ent_estado !== "PROGRAMADA" ? String(e.ent_capturado_en || "") : null,
        evidenciaFotoUrl: e.ent_foto_url ? String(e.ent_foto_url) : null,
        evidenciaMapaUrl: e.ent_mapa_url ? String(e.ent_mapa_url) : null,
        evidenciaLatitud: e.ent_latitud != null ? Number(e.ent_latitud) : null,
        evidenciaLongitud: e.ent_longitud != null ? Number(e.ent_longitud) : null,
        evidenciaDireccionGps: e.ent_direccion_gps ? String(e.ent_direccion_gps) : null,
        entregadoPorNombre: e.ent_entregador_nombre ? String(e.ent_entregador_nombre) : null,
        estadoEvidencia: e.ent_estado ? String(e.ent_estado) : null,
      });
    }

    const productosCatalogo: ProductoLigeroSelectorTaller[] = (resProd.data ?? []).map((v: any) => {
      const prod = Array.isArray(v.com_producto) ? v.com_producto[0] : v.com_producto;
      return {
        productoId: String(v.var_producto_id),
        productoNombre: String(prod?.pro_nombre || "Arreglo"),
        varianteId: String(v.var_id),
        sku: String(v.var_sku || ""),
        varianteNombre: String(v.var_nombre || "Estándar"),
        pvp: Number(v.var_precio ?? 0),
        portadaUrl:
          v.var_detalle_variante?.portada_url || prod?.pro_detalle_producto?.portada_url || undefined,
      };
    });

    const ordenesRespaldoEnriquecidas = ordenesRespaldo.map((o) => {
      const tokVista = String(o.tarjetaToken || o.proformaId || o.id);
      const esCondolOta = o.tarjetaTipo === "CONDOLENCIAS_PLANA";
      return {
        ...o,
        tarjetaToken: tokVista,
        tarjetaTokenEdicion: generarTokenEdicionTarjetaServidor(tokVista),
        tarjetaConfidencial: esCondolOta
          ? false
          : Boolean(o.tarjetaConfidencial ?? o.tarjetaMetadata?.confidencial_solo_qr),
        tarjetaDiseno: o.tarjetaDiseno ?? o.tarjetaMetadata?.diseno,
      };
    });

    return {
      ok: true,
      datos: {
        usuarioActualNombre: user?.email?.split("@")[0] || "Operador",
        ordenes: ordenesRespaldoEnriquecidas,
        productosCatalogo,
        estadosConfig,
        migracionPendiente: true,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error cargando consola de Pedidos y Taller",
    };
  }
}

const ESTADOS_PEDIDO_CERRADO = new Set(["ENTREGADO", "CONFIRMADO", "CERRADO", "ANULADO"]);

function normalizarTextoPedidoServidor(v: unknown): string {
  return String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Pedido abierto que el chat ya trabaja (para actualizarlo en vez de crear un duplicado):
 *  1) el de datos_venta.codigoPedido del chat (o `codigoPedidoChat`), si no está cerrado;
 *  2) uno del mismo chat creado hace menos de 90 s con la misma fecha y arreglo (doble clic).
 */
async function resolverPedidoExistenteDelChat(
  db: any,
  negocio: string,
  entrada: {
    ordenId?: string | null;
    conversacionId?: string | null;
    codigoPedidoChat?: string | null;
    fechaEntrega: string;
    productoResumen: string;
    ubicacionEntrega?: string;
  }
): Promise<{
  ordenId: string | null;
  codigo: string | null;
  estadoPrevio: string | null;
  itemsConservar: ItemOrdenTaller[] | null;
}> {
  const sinVinculo = { ordenId: null, codigo: null, estadoPrevio: null, itemsConservar: null };
  if (entrada.ordenId && /^[0-9a-f-]{36}$/i.test(String(entrada.ordenId))) {
    return { ...sinVinculo, ordenId: String(entrada.ordenId) };
  }
  const convId = String(entrada.conversacionId ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(convId)) return sinVinculo;
  const conItems = (fila: any) => {
    const items = Array.isArray(fila?.ota_items) ? (fila.ota_items as ItemOrdenTaller[]) : [];
    return items.length > 1 ? items : null;
  };
  try {
    let codigoChat = String(entrada.codigoPedidoChat ?? "").trim().toUpperCase();
    if (!codigoChat && entrada.codigoPedidoChat === undefined) {
      const { data: cnv } = await db
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select("cnv_detalle_conversacion")
        .eq("cnv_id", convId)
        .maybeSingle();
      codigoChat = String(cnv?.cnv_detalle_conversacion?.datos_venta?.codigoPedido ?? "")
        .trim()
        .toUpperCase();
    }
    if (codigoChat) {
      const { data: ord } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("ota_id, ota_codigo, ota_estado_taller, ota_items, ota_conversacion_id")
        .eq("ota_negocio", negocio)
        .eq("ota_codigo", codigoChat)
        .is("ota_eliminado_en", null)
        .maybeSingle();
      const estado = String(ord?.ota_estado_taller ?? "").toUpperCase();
      if (
        ord?.ota_id &&
        !ESTADOS_PEDIDO_CERRADO.has(estado) &&
        (!ord.ota_conversacion_id || String(ord.ota_conversacion_id) === convId)
      ) {
        return {
          ordenId: String(ord.ota_id),
          codigo: String(ord.ota_codigo),
          estadoPrevio: estado || null,
          itemsConservar: conItems(ord),
        };
      }
    }
    const desde = new Date(Date.now() - 90 * 1000).toISOString();
    const { data: recientes } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select(
        "ota_id, ota_codigo, ota_estado_taller, ota_items, ota_fecha_entrega, ota_producto_resumen, ota_ubicacion_entrega"
      )
      .eq("ota_negocio", negocio)
      .eq("ota_conversacion_id", convId)
      .is("ota_eliminado_en", null)
      .gte("ota_creado_en", desde)
      .order("ota_creado_en", { ascending: false })
      .limit(3);
    const prodN = normalizarTextoPedidoServidor(entrada.productoResumen);
    const ubicN = normalizarTextoPedidoServidor(entrada.ubicacionEntrega);
    const igual = (Array.isArray(recientes) ? recientes : []).find((o: any) => {
      const prodE = normalizarTextoPedidoServidor(o.ota_producto_resumen);
      const ubicE = normalizarTextoPedidoServidor(o.ota_ubicacion_entrega);
      return (
        String(o.ota_fecha_entrega ?? "").slice(0, 10) === String(entrada.fechaEntrega ?? "").slice(0, 10) &&
        Boolean(prodN) &&
        (prodN === prodE || prodN.startsWith(prodE) || prodE.startsWith(prodN)) &&
        (!ubicN || !ubicE || ubicN === ubicE) &&
        !ESTADOS_PEDIDO_CERRADO.has(String(o.ota_estado_taller ?? "").toUpperCase())
      );
    });
    if (igual?.ota_id) {
      return {
        ordenId: String(igual.ota_id),
        codigo: String(igual.ota_codigo),
        estadoPrevio: String(igual.ota_estado_taller ?? "").toUpperCase() || null,
        itemsConservar: conItems(igual),
      };
    }
  } catch {
    // Sin vínculo: se crea normalmente
  }
  return sinVinculo;
}

/** Pedidos de la misma fecha parecidos al indicado (lectura en servidor). */
async function listarPedidosSimilaresServidor(
  db: any,
  negocio: string,
  nuevo: DatosComparacionPedido
): Promise<PedidoSimilarEncontrado[]> {
  const fecha = String(nuevo.fechaEntrega ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return [];
  const { data } = await db
    .schema("comun_comercio")
    .from("com_orden_taller")
    .select(
      "ota_id, ota_codigo, ota_estado_taller, ota_fecha_entrega, ota_franja_horaria, ota_hora_especifica, ota_ubicacion_entrega, ota_enlace_mapa, ota_dedicatoria, ota_cliente_telefono, ota_conversacion_id, ota_producto_resumen"
    )
    .eq("ota_negocio", negocio)
    .eq("ota_fecha_entrega", fecha)
    .is("ota_eliminado_en", null)
    .neq("ota_estado_taller", "ANULADO")
    .limit(200);
  const lista: DatosComparacionPedido[] = (Array.isArray(data) ? data : []).map((o: any) => ({
    ordenId: o.ota_id ? String(o.ota_id) : null,
    codigo: o.ota_codigo ? String(o.ota_codigo) : null,
    estadoTaller: o.ota_estado_taller ?? null,
    fechaEntrega: o.ota_fecha_entrega ? String(o.ota_fecha_entrega) : null,
    franjaHoraria: o.ota_franja_horaria ?? null,
    horaEspecifica: o.ota_hora_especifica ?? null,
    ubicacion: o.ota_ubicacion_entrega ?? null,
    enlaceMapa: o.ota_enlace_mapa ?? null,
    dedicatoria: o.ota_dedicatoria ?? null,
    telefono: o.ota_cliente_telefono ?? null,
    conversacionId: o.ota_conversacion_id ? String(o.ota_conversacion_id) : null,
    producto: o.ota_producto_resumen ?? null,
  }));
  return buscarPedidosSimilaresEnLista(
    nuevo,
    lista.filter((e) => !nuevo.ordenId || e.ordenId !== nuevo.ordenId)
  );
}

/**
 * Antes de crear un pedido: pedidos de la misma fecha con la misma hora, ubicación o tarjeta
 * (posible duplicado). Si el chat ya trabaja un pedido abierto, se informa para actualizarlo.
 */
export async function buscarPedidosSimilaresAction(entrada: {
  negocio: string;
  conversacionId?: string | null;
  codigoPedidoChat?: string | null;
  excluirOrdenId?: string | null;
  fechaEntrega: string;
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  ubicacion?: string | null;
  enlaceMapa?: string | null;
  dedicatoria?: string | null;
  telefono?: string | null;
  producto?: string | null;
}): Promise<
  | { ok: true; similares: PedidoSimilarEncontrado[]; pedidoAbiertoDelChat: string | null }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const rol = await resolverRolOperativoUsuarioServidor(supabase, neg);
    if (!["SUPERADMIN", "ADMINISTRADOR", "OPERADOR", "VENTAS"].includes(rol)) {
      return { ok: false, error: "No autorizado." };
    }
    const db: any = crearClienteAdmin() ?? supabase;
    const vinculo = entrada.conversacionId
      ? await resolverPedidoExistenteDelChat(db, neg, {
          conversacionId: entrada.conversacionId,
          codigoPedidoChat: entrada.codigoPedidoChat,
          fechaEntrega: entrada.fechaEntrega,
          productoResumen: String(entrada.producto ?? ""),
          ubicacionEntrega: entrada.ubicacion ?? undefined,
        })
      : null;
    const similares = await listarPedidosSimilaresServidor(db, neg, {
      ordenId: entrada.excluirOrdenId || vinculo?.ordenId || null,
      fechaEntrega: entrada.fechaEntrega,
      franjaHoraria: entrada.franjaHoraria,
      horaEspecifica: entrada.horaEspecifica,
      ubicacion: entrada.ubicacion,
      enlaceMapa: entrada.enlaceMapa,
      dedicatoria: entrada.dedicatoria,
      telefono: entrada.telefono,
      conversacionId: entrada.conversacionId,
      producto: entrada.producto,
    });
    return { ok: true, similares, pedidoAbiertoDelChat: vinculo?.codigo ?? null };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message ?? e) };
  }
}

export async function crearOActualizarPedidoOperadorAction(entrada: {
  negocio: string;
  ordenId?: string | null;
  /**
   * Pedido que el chat está trabajando (datos_venta.codigoPedido). Si existe y no está cerrado,
   * se actualiza ese pedido en vez de crear otro. Sin este dato se lee del chat (conversacionId).
   */
  codigoPedidoChat?: string | null;
  /** La persona ya vio el aviso de pedidos parecidos y confirmó que es un pedido distinto. */
  similaresConfirmados?: boolean;
  origenTipo: OrigenOrdenTaller;
  clasificacionPedido?: ClasificacionOperativaPedido;
  conversacionId?: string | null;
  enviarATaller?: boolean;
  /**
   * Con `enviarATaller: true`, va al taller solo si hoy es la fecha de elaboración (día de entrega,
   * o el día anterior si es Rango A). Si la fecha es futura queda como "Reserva Confirmada".
   */
  enviarSegunFecha?: boolean;
  fechaEntrega: string;
  fechaElaboracion?: string;
  franjaHoraria?: string;
  horaEspecifica?: string;
  productoResumen: string;
  fotoReferenciaUrl?: string;
  items?: ItemOrdenTaller[];
  colores?: string;
  extras?: string;
  prioridadOrden?: number | null;
  clienteSolicita: string;
  clienteTelefono?: string;
  destinatarioFallecido?: string;
  salaServicio?: string;
  ubicacionEntrega?: string;
  sectorReparto?: string;
  enlaceMapa?: string;
  retiroEnLocal?: boolean;
  dedicatoria?: string;
  tarjetaTipo?: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL";
  tarjetaConfidencial?: boolean;
  tarjetaMusicaUrl?: string;
  tarjetaMusicaTitulo?: string;
  tarjetaLyrics?: any;
  observaciones?: string;
  /** Notas de la entrega para el repartidor (logistica_entrega.instrucciones_entrega). */
  instruccionesEntrega?: string;
  precioProductoUsd?: number;
  precioExtrasUsd?: number;
  costoEnvioUsd?: number;
  totalUsd?: number;
  clienteId?: string | null;
  estadoPago?: string;
  metodoPago?: string;
  comprobanteTransferencia?: {
    url: string;
    nombreArchivo: string;
    mimeType: string;
    subidoEn?: string;
    referenciaOpcional?: string;
  } | null;
}): Promise<
  | {
      ok: true;
      ordenId: string;
      codigo: string;
      estadoTaller: EstadoOrdenTaller;
      clasificacionPedido?: ClasificacionOperativaPedido;
      /** true si se creó un pedido nuevo; false si se actualizó uno existente. */
      creado?: boolean;
      /** Pedido existente del chat que se actualizó en lugar de crear un duplicado. */
      vinculadoA?: string | null;
      /** Pedidos parecidos (misma fecha + hora/ubicación/tarjeta) al pedido recién creado. */
      similares?: PedidoSimilarEncontrado[];
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const clasifResuelta = inferirClasificacionPedido({
      clasificacionExplicita: entrada.clasificacionPedido,
      origenTipo: entrada.origenTipo,
      retiroEnLocal: entrada.retiroEnLocal,
      salaServicio: entrada.salaServicio,
      productoResumen: entrada.productoResumen,
      ubicacionEntrega: entrada.ubicacionEntrega,
      metodoPago: entrada.metodoPago,
      tarjetaTipo: entrada.tarjetaTipo,
      items: entrada.items,
    });

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const dbMeta: any = crearClienteAdmin() ?? supabase;

    // Evitar pedidos duplicados desde un chat: si el chat ya trabaja un pedido abierto
    // (datos_venta.codigoPedido), o hace segundos se creó uno igual (doble clic), se actualiza ese.
    const vinculo = await resolverPedidoExistenteDelChat(dbMeta, neg, entrada);
    const ordenIdEfectivo = vinculo.ordenId;

    // Al actualizar desde el chat un pedido cuya tarjeta escribió el cliente en su enlace, se
    // conserva su tarjeta (mensaje, "de" y "para"): los campos del chat pueden estar desactualizados.
    let tarjetaClienteConservar: { dedicatoria: string; de: string; para: string } | null = null;
    if (ordenIdEfectivo && (vinculo.codigo || entrada.similaresConfirmados)) {
      try {
        const { data: ordT } = await dbMeta
          .schema("comun_comercio")
          .from("com_orden_taller")
          .select("ota_dedicatoria, ota_cliente_solicita, ota_destinatario_fallecido, ota_tarjeta_metadata")
          .eq("ota_id", ordenIdEfectivo)
          .maybeSingle();
        const metaT =
          ordT?.ota_tarjeta_metadata && typeof ordT.ota_tarjeta_metadata === "object"
            ? (ordT.ota_tarjeta_metadata as Record<string, unknown>)
            : {};
        if (metaT.editado_por_cliente && String(ordT?.ota_dedicatoria ?? "").trim()) {
          tarjetaClienteConservar = {
            dedicatoria: String(ordT!.ota_dedicatoria),
            de: String(ordT!.ota_cliente_solicita ?? "").trim(),
            para: String(ordT!.ota_destinatario_fallecido ?? "").trim(),
          };
        }
      } catch {
        // Sin datos de la tarjeta: se actualiza con lo que llegó
      }
    }

    // Resolver siempre quién creó el pedido manual / operador para auditoría y trazabilidad
    let creadorPedidoSnap: {
      usuario_id: string | null;
      nombre: string;
      correo: string | null;
      origen: string;
      creado_en: string;
    } = {
      usuario_id: null,
      nombre: "Operador",
      correo: null,
      origen: entrada.origenTipo || "MANUAL_ADMIN",
      creado_en: new Date().toISOString(),
    };
    try {
      const { data: authRes } = await supabase.auth.getUser();
      const usr = authRes?.user;
      if (usr?.id) {
        let nomUsr = usr.email || "Operador";
        const { data: segUsu } = await dbMeta
          .schema("comun_seguridad")
          .from("seg_usuario")
          .select("usu_nombres, usu_apellidos, usu_correo")
          .eq("usu_id", usr.id)
          .maybeSingle();
        const full = [segUsu?.usu_nombres, segUsu?.usu_apellidos].filter(Boolean).join(" ").trim();
        if (full) nomUsr = full;
        else if (segUsu?.usu_correo) nomUsr = String(segUsu.usu_correo);
        creadorPedidoSnap = {
          usuario_id: usr.id,
          nombre: nomUsr,
          correo: (segUsu?.usu_correo ? String(segUsu.usu_correo) : usr.email) || null,
          origen: entrada.origenTipo || "MANUAL_ADMIN",
          creado_en: new Date().toISOString(),
        };
      }
    } catch {
      // Continuar con respaldo seguro
    }

    const comprobanteManualSnap = entrada.comprobanteTransferencia?.url
      ? {
          url: entrada.comprobanteTransferencia.url,
          nombre_archivo: entrada.comprobanteTransferencia.nombreArchivo || "comprobante",
          mime_type: entrada.comprobanteTransferencia.mimeType || "image/jpeg",
          subido_en: entrada.comprobanteTransferencia.subidoEn || new Date().toISOString(),
          referencia_opcional: entrada.comprobanteTransferencia.referenciaOpcional || "",
          subido_por_id: creadorPedidoSnap.usuario_id,
          subido_por_nombre: creadorPedidoSnap.nombre,
        }
      : null;

    const esExeqEntrada = entrada.origenTipo === "EXEQUIALES_LLAMADA";
    const fechaElabSegunEntrega = calcularFechaElaboracionTaller(
      entrada.fechaEntrega,
      entrada.franjaHoraria
    );
    const aplicaReglaFecha = Boolean(entrada.enviarSegunFecha && entrada.enviarATaller && !esExeqEntrada);
    const enviar = aplicaReglaFecha
      ? esPedidoParaTallerHoy(entrada.fechaEntrega, entrada.franjaHoraria, obtenerFechaHoyEcuadorYmd())
      : entrada.enviarATaller ?? esExeqEntrada;
    // Pagado con fecha futura: se guarda como Reserva Confirmada y pasa al taller en su fecha de elaboración.
    const esReservaConfirmada = aplicaReglaFecha && !enviar;

    const fotoRefEntrada = entrada.fotoReferenciaUrl?.trim() || null;
    const itemsParaRpc: ItemOrdenTaller[] | undefined = (() => {
      if (Array.isArray(entrada.items) && entrada.items.length > 0) {
        if (!fotoRefEntrada) return entrada.items;
        return entrada.items.map((it, idx) =>
          idx === 0 && !it.fotoReferenciaUrl && !it.imagenUrl
            ? { ...it, imagenUrl: fotoRefEntrada, fotoReferenciaUrl: fotoRefEntrada }
            : it
        );
      }
      if (fotoRefEntrada) {
        return [
          {
            descripcion: entrada.productoResumen.trim() || "Arreglo floral",
            cantidad: 1,
            ...(entrada.precioProductoUsd != null && Number.isFinite(Number(entrada.precioProductoUsd))
              ? { precioUnitario: Number(entrada.precioProductoUsd) }
              : entrada.totalUsd != null && Number.isFinite(Number(entrada.totalUsd))
                ? { precioUnitario: Number(entrada.totalUsd) }
                : {}),
            imagenUrl: fotoRefEntrada,
            fotoReferenciaUrl: fotoRefEntrada,
          },
        ];
      }
      return undefined;
    })();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_crear_o_actualizar_pedido_operador",
      {
        p_negocio: neg,
        p_payload: {
          ...entrada,
          ...(itemsParaRpc ? { items: itemsParaRpc } : {}),
          // Pedido con varios arreglos (ej. carrito web): no reemplazar sus ítems por uno solo
          ...(vinculo.itemsConservar ? { items: vinculo.itemsConservar } : {}),
          ...(ordenIdEfectivo ? { ordenId: ordenIdEfectivo } : {}),
          ...(tarjetaClienteConservar
            ? {
                dedicatoria: tarjetaClienteConservar.dedicatoria,
                ...(tarjetaClienteConservar.de ? { clienteSolicita: tarjetaClienteConservar.de } : {}),
                ...(tarjetaClienteConservar.para
                  ? { destinatarioFallecido: tarjetaClienteConservar.para }
                  : {}),
              }
            : {}),
          enviarATaller: enviar,
          ...(esReservaConfirmada && fechaElabSegunEntrega && !entrada.fechaElaboracion
            ? { fechaElaboracion: fechaElabSegunEntrega }
            : {}),
        },
      }
    );

    if (!error && data?.ok) {
      // Persistir siempre quién creó el pedido (y comprobante manual si aplica) en ota_detalle_orden
      try {
        const otaIdCreado = String(data.ordenId || "");
        if (otaIdCreado && /^[0-9a-f-]{36}$/i.test(otaIdCreado)) {
          const { data: otaActual } = await dbMeta
            .schema("comun_comercio")
            .from("com_orden_taller")
            .select("ota_id, ota_detalle_orden")
            .eq("ota_id", otaIdCreado)
            .maybeSingle();
          if (otaActual?.ota_id) {
            const detPrev =
              otaActual.ota_detalle_orden && typeof otaActual.ota_detalle_orden === "object"
                ? otaActual.ota_detalle_orden
                : {};
            const convIdValido =
              entrada.conversacionId && /^[0-9a-f-]{36}$/i.test(entrada.conversacionId.trim())
                ? entrada.conversacionId.trim()
                : null;
            // Datos de facturación que el cliente llenó desde el chat antes de existir el pedido, y
            // alerta "Sin pedido" (entrega confirmada sin registrar) que se resuelve al registrarlo.
            let facturacionChat: Record<string, string | null> | null = null;
            if (convIdValido) {
              const { data: cnvFac } = await dbMeta
                .schema("comun_agentes")
                .from("agc_conversacion")
                .select("cnv_detalle_conversacion")
                .eq("cnv_id", convIdValido)
                .maybeSingle();
              const detCnvFac = (cnvFac?.cnv_detalle_conversacion ?? {}) as Record<string, any>;
              const dvFac = (detCnvFac.datos_venta ?? {}) as Record<string, any>;
              if (!detPrev.facturacion && dvFac.facturaSolicitada) {
                const { normalizarDatosFacturacionCliente, facturacionParaPedido } = await import(
                  "./facturacion-cliente"
                );
                const datosFac = normalizarDatosFacturacionCliente(dvFac.datosFacturacion);
                if (datosFac?.identificacion) {
                  facturacionChat = facturacionParaPedido(datosFac, "FORMULARIO_CLIENTE");
                }
              }
              if (dvFac.alertaAtencionHumanaTipo === "VENTA_SIN_PEDIDO" && !dvFac.alertaAtencionHumanaRevisada) {
                await dbMeta
                  .schema("comun_agentes")
                  .from("agc_conversacion")
                  .update({
                    cnv_detalle_conversacion: {
                      ...detCnvFac,
                      datos_venta: { ...dvFac, alertaAtencionHumanaRevisada: true },
                    },
                    cnv_actualizado_en: new Date().toISOString(),
                  })
                  .eq("cnv_id", convIdValido);
              }
            }
            const tieneDesgloseEntrada =
              entrada.precioProductoUsd !== undefined ||
              entrada.precioExtrasUsd !== undefined ||
              entrada.costoEnvioUsd !== undefined;
            const detNuevo: Record<string, any> = {
              ...detPrev,
              creado_por: detPrev.creado_por || creadorPedidoSnap,
              ...(convIdValido ? { conversacion_id: convIdValido } : {}),
              ...(facturacionChat ? { facturacion: facturacionChat } : {}),
              ...(fotoRefEntrada ? { foto_referencia_url: fotoRefEntrada } : {}),
              ...(entrada.sectorReparto !== undefined
                ? { sector_reparto: entrada.sectorReparto.trim() || null }
                : {}),
              ...(tieneDesgloseEntrada
                ? {
                    desglose_valores: {
                      ...(detPrev.desglose_valores && typeof detPrev.desglose_valores === "object"
                        ? detPrev.desglose_valores
                        : {}),
                      ...(entrada.precioProductoUsd !== undefined
                        ? { precioProductoUsd: Number(entrada.precioProductoUsd) }
                        : {}),
                      ...(entrada.precioExtrasUsd !== undefined
                        ? { precioExtrasUsd: Number(entrada.precioExtrasUsd) }
                        : {}),
                      ...(entrada.costoEnvioUsd !== undefined
                        ? { costoEnvioUsd: Number(entrada.costoEnvioUsd) }
                        : {}),
                      ...(entrada.totalUsd !== undefined
                        ? { totalUsd: Number(entrada.totalUsd) }
                        : {}),
                    },
                  }
                : {}),
              ...(entrada.estadoPago === "CREDITO_PENDIENTE" || entrada.metodoPago === "CREDITO"
                ? { es_cliente_credito: true }
                : {}),
              ...(comprobanteManualSnap
                ? {
                    comprobante_transferencia: comprobanteManualSnap,
                    evidencias: {
                      ...(detPrev.evidencias && typeof detPrev.evidencias === "object"
                        ? detPrev.evidencias
                        : {}),
                      comprobante_pago: comprobanteManualSnap,
                    },
                  }
                : {}),
            };
            const patchMeta: Record<string, any> = {
              ota_detalle_orden: detNuevo,
              ota_actualizado_en: new Date().toISOString(),
            };
            if (convIdValido) {
              patchMeta.ota_conversacion_id = convIdValido;
            }
            if (entrada.clienteId && /^[0-9a-f-]{36}$/i.test(entrada.clienteId)) {
              patchMeta.ota_cliente_id = entrada.clienteId;
            }
            if (entrada.estadoPago === "CREDITO_PENDIENTE") {
              patchMeta.ota_estado_pago = "CREDITO_PENDIENTE";
            }
            // Pedido del chat que ya existía (creado antes del pago): al confirmarse el pago
            // se actualiza ese mismo pedido, que debe quedar como pagado.
            if (vinculo.codigo && entrada.estadoPago === "PAGADO") {
              patchMeta.ota_estado_pago = "PAGADO";
            }
            if (entrada.metodoPago) {
              patchMeta.ota_metodo_pago = entrada.metodoPago;
            }
            await dbMeta
              .schema("comun_comercio")
              .from("com_orden_taller")
              .update(patchMeta)
              .eq("ota_id", otaIdCreado);
          }
        }
      } catch {
        // No bloquear el guardado principal si falla el enriquecimiento de metadata
      }
      const creadoNuevo = !ordenIdEfectivo;
      // Pedido nuevo parecido a otro de la misma fecha (hora, ubicación, tarjeta): avisar.
      let similares: PedidoSimilarEncontrado[] = [];
      if (creadoNuevo) {
        try {
          similares = (
            await listarPedidosSimilaresServidor(dbMeta, neg, {
              ordenId: String(data.ordenId),
              codigo: String(data.codigo),
              fechaEntrega: entrada.fechaEntrega,
              franjaHoraria: entrada.franjaHoraria,
              horaEspecifica: entrada.horaEspecifica,
              ubicacion: entrada.ubicacionEntrega,
              enlaceMapa: entrada.enlaceMapa,
              dedicatoria: entrada.dedicatoria,
              telefono: entrada.clienteTelefono,
              conversacionId: entrada.conversacionId,
              producto: entrada.productoResumen,
            })
          ).filter((x) => x.codigo !== String(data.codigo));
          const convNota =
            entrada.conversacionId && /^[0-9a-f-]{36}$/i.test(entrada.conversacionId.trim())
              ? entrada.conversacionId.trim()
              : null;
          if (similares.length > 0 && convNota && !entrada.similaresConfirmados) {
            await dbMeta
              .schema("comun_agentes")
              .from("agc_mensaje")
              .insert({
                msg_negocio: neg,
                msg_conversacion_id: convNota,
                msg_origen: "NOTA_INTERNA",
                msg_autor_nombre: "Control de pedidos",
                msg_contenido: `⚠️ El pedido ${String(data.codigo)} se parece a ${similares
                  .slice(0, 3)
                  .map((x) => x.resumen)
                  .join("; ")}. Revise que no esté duplicado.`,
                msg_tipo_contenido: "TEXTO",
                msg_estado_entrega: "ENTREGADO",
                msg_detalle_mensaje: {
                  tipo_nota: "PEDIDO_PARECIDO",
                  codigo: String(data.codigo),
                  similares: similares.slice(0, 3).map((x) => x.codigo),
                },
              });
          }
        } catch {
          // El aviso es opcional: no bloquea el pedido
        }
      }
      if (enviar && !(vinculo.estadoPrevio && vinculo.estadoPrevio !== "PENDIENTE_ENVIO")) {
        const esExeq = entrada.origenTipo === "EXEQUIALES_LLAMADA";
        const { despacharPushCambioEstadoPedidoTodosLosRoles } = await import(
          "./notificaciones-pedidos-push"
        );
        await despacharPushCambioEstadoPedidoTodosLosRoles({
          supabase,
          negocio: neg,
          pedidoId: String(data.ordenId),
          codigoOrden: String(data.codigo),
          nuevoEstado: "ENVIADO_TALLER",
          etiquetaEstado: esExeq ? "Urgente Exequiales · En Taller" : "Enviado a Taller",
          compradorNombre: entrada.destinatarioFallecido || entrada.clienteSolicita,
          tituloPersonalizado: esExeq
            ? `🕯️ URGENTE Exequiales (${entrada.salaServicio || "Sala"}): ${data.codigo}`
            : `🌸 Pedido enviado a Taller (${entrada.fechaEntrega}): ${data.codigo}`,
          cuerpoPlanoPersonalizado: `${data.codigo} · ${entrada.productoResumen} (${entrada.destinatarioFallecido || entrada.clienteSolicita})`,
          contenidoHtmlPersonalizado: esExeq
            ? `<p><strong>Orden Exequiales:</strong> ${data.codigo}</p>
               <p><strong>Producto:</strong> ${entrada.productoResumen}</p>
               <p><strong>Fecha / Hora:</strong> ${entrada.fechaEntrega}${entrada.horaEspecifica ? ` · ${entrada.horaEspecifica}` : ""}</p>
               <p><strong>Solicita:</strong> ${entrada.clienteSolicita} · <strong>Sala:</strong> ${entrada.salaServicio || "Por confirmar"}</p>
               <p><strong>Fallecido:</strong> ${entrada.destinatarioFallecido || "Por confirmar"}</p>`
            : `<p><strong>Pedido:</strong> ${data.codigo}</p>
               <p><strong>Detalle:</strong> ${entrada.productoResumen}</p>
               <p><strong>Entrega:</strong> ${entrada.fechaEntrega} (${entrada.franjaHoraria || "Horario estándar"})</p>
               <p><strong>Destinatario:</strong> ${entrada.destinatarioFallecido || entrada.clienteSolicita}</p>`,
        });
      }

      revalidarRutasTienda(neg);
      return {
        ok: true,
        ordenId: String(data.ordenId),
        codigo: String(data.codigo),
        estadoTaller: (data.estadoTaller as EstadoOrdenTaller) || "ENVIADO_TALLER",
        creado: creadoNuevo,
        vinculadoA: vinculo.codigo,
        similares,
      };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    const msgErrorRpc = String(data?.error || "");
    const esFalloFallecidoLegacy =
      (clasifResuelta === "EXEQUIALES" || entrada.origenTipo === "EXEQUIALES_LLAMADA") &&
      /Persona Fallecida|Destinatario.*obligatorio/i.test(msgErrorRpc);

    if (data && data.ok === false && !esFalloFallecidoLegacy) {
      return { ok: false, error: msgErrorRpc || "No se pudo guardar el pedido" };
    }

    // Respaldo resiliente sobre com_entrega_evidencia (si es Exequiales o el RPC aún exige fallecido)
    if (entrada.origenTipo === "EXEQUIALES_LLAMADA" || clasifResuelta === "EXEQUIALES") {
      const uuidCli = crypto.randomUUID();
      const resOt = await registrarOSincronizarEntregaAction({
        negocio: neg,
        uuidCliente: uuidCli,
        tipoOrigen: "ORDEN_TRABAJO_CONVENIO",
        soloProgramarOt: true,
        entregadorNombre: RESPONSABLE_ENTREGA_POR_ASIGNAR,
        fallecidoDestinatario:
          entrada.destinatarioFallecido?.trim() ||
          `Por confirmar (${entrada.salaServicio || "Capilla / Oficina"})`,
        fechaServicio: construirIsoFechaEcuador(
          entrada.fechaEntrega,
          entrada.horaEspecifica || "12:00"
        ),
        horaSolicitada: entrada.horaEspecifica || entrada.franjaHoraria || undefined,
        descripcionServicio: entrada.productoResumen || "Set condolencias (3 arreglos)",
        salaServicio: entrada.salaServicio,
        ubicacionNombre: entrada.ubicacionEntrega || "Exequiales del IESS",
        coordinadorNombre: entrada.clienteSolicita || "Exequiales IESS",
        observaciones: entrada.observaciones,
      });
      if (!resOt.ok) return { ok: false, error: resOt.error };
      revalidarRutasTienda(neg);
      return {
        ok: true,
        ordenId: resOt.entregaId,
        codigo: resOt.codigoOt,
        estadoTaller: "ENVIADO_TALLER",
      };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const estTaller: EstadoOrdenTaller = enviar ? "ENVIADO_TALLER" : "PENDIENTE_ENVIO";
    const nombreClienteLimpio = (
      entrada.clienteSolicita ||
      entrada.destinatarioFallecido ||
      "Cliente"
    ).trim();
    const montoTotal = Number(entrada.totalUsd ?? 0);
    const itemsMapeados = (
      entrada.items && entrada.items.length > 0
        ? entrada.items
        : [{ descripcion: entrada.productoResumen, cantidad: 1 }]
    ).map((it) => ({
      producto_nombre: it.descripcion,
      descripcion: it.descripcion,
      sku: it.sku || "MANUAL",
      cantidad: it.cantidad,
      pvp_unitario: it.precioUnitario ?? 0,
      total_linea: (it.precioUnitario ?? 0) * it.cantidad,
      dedicatoria: entrada.dedicatoria
        ? {
            para: entrada.destinatarioFallecido || "",
            de: nombreClienteLimpio,
            mensaje: entrada.dedicatoria,
          }
        : undefined,
    }));

    // Si es edición de una proforma existente en modo híbrido
    if (entrada.ordenId && /^[0-9a-f-]{36}$/i.test(entrada.ordenId)) {
      const { data: previa } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("prf_id, prf_detalle_proforma")
        .eq("prf_id", entrada.ordenId)
        .maybeSingle();

      if (previa?.prf_id) {
        const detPrevio = (previa.prf_detalle_proforma ?? {}) as Record<string, any>;
        const codigoExistente = String(
          detPrevio.codigo_orden || `PED-${entrada.ordenId.slice(0, 5).toUpperCase()}`
        );
        const { error: errUpd } = await db
          .schema("comun_comercio")
          .from("com_proforma")
          .update({
            prf_cliente_nombre: nombreClienteLimpio,
            prf_cliente_contacto: {
              nombre: nombreClienteLimpio,
              telefono: entrada.clienteTelefono || "",
            },
            prf_estado: enviar
              ? "EN_PREPARACION"
              : esReservaConfirmada
                ? "RESERVA_CONFIRMADA"
                : entrada.estadoPago || String(detPrevio.estado_pago || "APROBADA"),
            prf_observaciones: entrada.observaciones || null,
            prf_detalle_proforma: {
              ...detPrevio,
              codigo_orden: codigoExistente,
              estado_taller: enviar ? "ENVIADO_TALLER" : detPrevio.estado_taller || "PENDIENTE_ENVIO",
              fecha_elaboracion: enviar
                ? obtenerFechaHoyEcuadorYmd()
                : entrada.fechaElaboracion ||
                  (esReservaConfirmada ? fechaElabSegunEntrega : null) ||
                  detPrevio.fecha_elaboracion,
              enviado_taller_en: enviar
                ? detPrevio.enviado_taller_en || new Date().toISOString()
                : detPrevio.enviado_taller_en || null,
              comprador: {
                ...(detPrevio.comprador ?? {}),
                nombreCompleto: nombreClienteLimpio,
                whatsapp: entrada.clienteTelefono || "",
              },
              logistica_entrega: {
                ...(detPrevio.logistica_entrega ?? {}),
                destinatario_nombre: entrada.destinatarioFallecido || nombreClienteLimpio,
                direccion: entrada.ubicacionEntrega || "",
                ...(entrada.sectorReparto !== undefined
                  ? { sector_reparto: entrada.sectorReparto.trim() || null }
                  : {}),
                enlace_mapa: entrada.enlaceMapa || "",
                retiro_en_local: Boolean(entrada.retiroEnLocal),
                fecha_entrega: entrada.fechaEntrega,
                franja_horaria: normalizarFranjaHorariaTienda(entrada.franjaHoraria),
                ...(entrada.instruccionesEntrega !== undefined
                  ? { instrucciones_entrega: entrada.instruccionesEntrega.trim() || null }
                  : {}),
              },
              items: itemsMapeados,
              notas_taller: entrada.observaciones || "",
            },
            prf_actualizado_en: new Date().toISOString(),
          })
          .eq("prf_id", previa.prf_id);

        if (errUpd) {
          return { ok: false, error: errUpd.message };
        }

        revalidarRutasTienda(neg);
        return {
          ok: true,
          ordenId: String(previa.prf_id),
          codigo: codigoExistente,
          estadoTaller: estTaller,
        };
      }
    }

    const codigoManual = `PED-${Date.now().toString().slice(-5)}`;
    const tokenTarjetaNuevo = crypto.randomUUID();
    const tipoTarjetaInicial =
      entrada.tarjetaTipo ||
      (entrada.clasificacionPedido === "EXEQUIALES" ||
      entrada.productoResumen.toLowerCase().includes("condolen")
        ? "CONDOLENCIAS_PLANA"
        : "DIPTICO");
    const { data: insPrf, error: errPrf } = await db
      .schema("comun_comercio")
      .from("com_proforma")
      .insert({
        prf_negocio: neg,
        prf_cliente_nombre: nombreClienteLimpio,
        prf_estado: enviar
          ? "EN_PREPARACION"
          : esReservaConfirmada
            ? "RESERVA_CONFIRMADA"
            : entrada.estadoPago || "APROBADA",
        prf_subtotal: montoTotal,
        prf_descuento: 0,
        prf_iva: 0,
        prf_total: montoTotal,
        prf_token_aprobacion: tokenTarjetaNuevo,
        prf_observaciones: entrada.observaciones || null,
        prf_cliente_contacto: {
          nombre: nombreClienteLimpio,
          telefono: entrada.clienteTelefono || "",
        },
        prf_detalle_proforma: {
          tipo_origen: "MANUAL_ADMIN",
          clasificacion_pedido: entrada.clasificacionPedido,
          codigo_orden: codigoManual,
          creado_por: creadorPedidoSnap,
          ...(comprobanteManualSnap
            ? {
                comprobante_transferencia: comprobanteManualSnap,
                evidencias: { comprobante_pago: comprobanteManualSnap },
              }
            : {}),
          estado_taller: estTaller,
          fecha_elaboracion: enviar
            ? obtenerFechaHoyEcuadorYmd()
            : entrada.fechaElaboracion || (esReservaConfirmada ? fechaElabSegunEntrega : undefined),
          enviado_taller_en: enviar ? new Date().toISOString() : null,
          metodo_pago: entrada.metodoPago || "manual",
          comprador: {
            nombreCompleto: nombreClienteLimpio,
            whatsapp: entrada.clienteTelefono || "",
          },
          logistica_entrega: {
            destinatario_nombre: entrada.destinatarioFallecido || nombreClienteLimpio,
            direccion: entrada.ubicacionEntrega || "",
            enlace_mapa: entrada.enlaceMapa || "",
            retiro_en_local: Boolean(entrada.retiroEnLocal),
            fecha_entrega: entrada.fechaEntrega,
            franja_horaria: normalizarFranjaHorariaTienda(entrada.franjaHoraria),
            sala_servicio: entrada.salaServicio || undefined,
            ...(entrada.instruccionesEntrega?.trim()
              ? { instrucciones_entrega: entrada.instruccionesEntrega.trim() }
              : {}),
          },
          items: itemsMapeados,
          notas_taller: entrada.observaciones || "",
          tarjeta: {
            token: tokenTarjetaNuevo,
            tipo: tipoTarjetaInicial,
            confidencial: Boolean(entrada.tarjetaConfidencial),
            mensaje: entrada.dedicatoria?.trim() || "",
            para: entrada.destinatarioFallecido || "",
            de: nombreClienteLimpio,
            musica_url:
              tipoTarjetaInicial === "CONDOLENCIAS_PLANA"
                ? null
                : entrada.tarjetaMusicaUrl || null,
            musica_titulo:
              tipoTarjetaInicial === "CONDOLENCIAS_PLANA"
                ? null
                : entrada.tarjetaMusicaTitulo || null,
            lyrics:
              tipoTarjetaInicial === "CONDOLENCIAS_PLANA"
                ? []
                : entrada.tarjetaLyrics ?? [],
            metadata: {
              origen: "AUTOMATICO_SISTEMA",
              confidencial_solo_qr: Boolean(entrada.tarjetaConfidencial),
              vistas_cliente: 0,
              impresiones: 0,
              historial_cambios: [],
            },
          },
        },
      })
      .select("prf_id")
      .single();

    if (errPrf || !insPrf?.prf_id) {
      return { ok: false, error: errPrf?.message || "No se pudo registrar el pedido manual" };
    }

    if (enviar) {
      try {
        const { despacharPushCambioEstadoPedidoTodosLosRoles } = await import(
          "./notificaciones-pedidos-push"
        );
        await despacharPushCambioEstadoPedidoTodosLosRoles({
          supabase,
          negocio: neg,
          pedidoId: String(insPrf.prf_id),
          codigoOrden: codigoManual,
          nuevoEstado: "ENVIADO_TALLER",
          etiquetaEstado: "Enviado a Taller",
          compradorNombre: entrada.destinatarioFallecido || nombreClienteLimpio,
          tituloPersonalizado: `🌸 Pedido enviado a Taller (${entrada.fechaEntrega}): ${codigoManual}`,
          cuerpoPlanoPersonalizado: `${codigoManual} · ${entrada.productoResumen} (${entrada.destinatarioFallecido || nombreClienteLimpio})`,
        });
      } catch {
        // No interrumpir guardado si falla push secundario
      }
    }

    revalidarRutasTienda(neg);
    return {
      ok: true,
      ordenId: String(insPrf.prf_id),
      codigo: codigoManual,
      estadoTaller: estTaller,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al guardar y programar pedido",
    };
  }
}

export async function enviarPedidosATallerAction(entrada: {
  negocio: string;
  ordenesIds: string[];
}): Promise<{ ok: true; enviados: number; codigos: string[] } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const ids = Array.from(
      new Set((entrada.ordenesIds || []).filter((x) => /^[0-9a-f-]{36}$/i.test(x)))
    );
    if (ids.length === 0) {
      return { ok: false, error: "Selecciona al menos un pedido válido para enviar a Taller." };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const rol = await resolverRolOperativoUsuarioServidor(supabase, neg);
    if (!["SUPERADMIN", "ADMINISTRADOR", "OPERADOR"].includes(rol)) {
      return {
        ok: false,
        error: "Solo un Administrador u Operador puede enviar pedidos a Taller.",
      };
    }

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_enviar_pedidos_a_taller",
      {
        p_negocio: neg,
        p_ids: ids,
      }
    );

    if (!error && data?.ok) {
      const codigos: string[] = Array.isArray(data.codigos) ? data.codigos.map(String) : [];
      const codigoPrincipal = codigos[0] || "PEDIDO";
      const { despacharPushCambioEstadoPedidoTodosLosRoles } = await import(
        "./notificaciones-pedidos-push"
      );
      await despacharPushCambioEstadoPedidoTodosLosRoles({
        supabase,
        negocio: neg,
        pedidoId: ids[0] ?? null,
        codigoOrden: codigoPrincipal,
        nuevoEstado: "ENVIADO_TALLER",
        etiquetaEstado: "Enviado a Taller",
        tituloPersonalizado:
          codigos.length === 1
            ? `🌸 Pedido ${codigoPrincipal} · Enviado a Taller`
            : `🌸 ${Number(data.enviados || ids.length)} pedidos enviados a Taller (${codigos.join(", ")})`,
        cuerpoPlanoPersonalizado: `Pedidos enviados a elaboración en Taller: ${codigos.join(", ")}. Toca para ver detalle.`,
        contenidoHtmlPersonalizado: `<p>Se enviaron <strong>${Number(
          data.enviados || ids.length
        )}</strong> pedido(s) para elaboración en Taller: <strong>${codigos.join(", ")}</strong>.</p>`,
      });

      revalidarRutasTienda(neg);
      return {
        ok: true,
        enviados: Number(data.enviados || ids.length),
        codigos,
      };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    // Respaldo híbrido sobre com_proforma
    const db: any = crearClienteAdmin() ?? supabase;
    const codigos: string[] = [];
    for (const id of ids) {
      const { data: fila } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("prf_id, prf_detalle_proforma")
        .eq("prf_id", id)
        .maybeSingle();
      if (fila?.prf_id) {
        const det = (fila.prf_detalle_proforma ?? {}) as Record<string, any>;
        codigos.push(String(det.codigo_orden || id.slice(0, 8)));
        await db
          .schema("comun_comercio")
          .from("com_proforma")
          .update({
            prf_estado: "EN_PREPARACION",
            prf_detalle_proforma: {
              ...det,
              estado_taller: "ENVIADO_TALLER",
              fecha_elaboracion: obtenerFechaHoyEcuadorYmd(),
              enviado_taller_en: new Date().toISOString(),
            },
            prf_actualizado_en: new Date().toISOString(),
          })
          .eq("prf_id", id);
      }
    }

    revalidarRutasTienda(neg);
    return { ok: true, enviados: codigos.length, codigos };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error enviando pedidos a Taller",
    };
  }
}

export async function actualizarEstadoOrdenTallerAction(entrada: {
  negocio: string;
  ordenId: string;
  nuevoEstado: EstadoOrdenTaller;
  notasTaller?: string;
}): Promise<{ ok: true; estadoTaller: EstadoOrdenTaller } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_actualizar_estado_taller",
      {
        p_negocio: neg,
        p_orden_id: entrada.ordenId,
        p_nuevo_estado: entrada.nuevoEstado,
        p_notas_taller: entrada.notasTaller ?? null,
      }
    );

    if (!error && data?.ok) {
      const { despacharPushCambioEstadoPedidoTodosLosRoles } = await import(
        "./notificaciones-pedidos-push"
      );
      await despacharPushCambioEstadoPedidoTodosLosRoles({
        supabase,
        negocio: neg,
        pedidoId: entrada.ordenId,
        codigoOrden: String(data.codigo || "PEDIDO"),
        nuevoEstado: entrada.nuevoEstado,
        compradorNombre: data.productoResumen ? String(data.productoResumen) : null,
      });

      revalidarRutasTienda(neg);
      return {
        ok: true,
        estadoTaller: (data.estadoTaller as EstadoOrdenTaller) || entrada.nuevoEstado,
      };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    // Respaldo sobre com_proforma o com_entrega_evidencia
    const db: any = crearClienteAdmin() ?? supabase;
    const { data: filaPrf } = await db
      .schema("comun_comercio")
      .from("com_proforma")
      .select("prf_id, prf_detalle_proforma")
      .eq("prf_id", entrada.ordenId)
      .maybeSingle();

    if (filaPrf?.prf_id) {
      const det = (filaPrf.prf_detalle_proforma ?? {}) as Record<string, any>;
      await db
        .schema("comun_comercio")
        .from("com_proforma")
        .update({
          prf_estado:
            entrada.nuevoEstado === "LISTO_ENTREGA"
              ? "LISTO_TALLER"
              : entrada.nuevoEstado === "EN_RUTA"
                ? "EN_RUTA"
                : entrada.nuevoEstado === "ENTREGADO"
                  ? "ENTREGADO"
                  : entrada.nuevoEstado === "CONFIRMADO"
                    ? "ENTREGADO_CONFIRMADO"
                    : entrada.nuevoEstado === "CERRADO"
                      ? "CERRADO"
                      : "EN_PREPARACION",
          prf_detalle_proforma: {
            ...det,
            estado_taller: entrada.nuevoEstado,
            notas_taller: entrada.notasTaller ?? det.notas_taller,
          },
          prf_actualizado_en: new Date().toISOString(),
        })
        .eq("prf_id", entrada.ordenId);
    } else {
      const { data: filaEnt } = await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select("ent_id, ent_detalle_entrega")
        .eq("ent_id", entrada.ordenId)
        .maybeSingle();
      if (filaEnt?.ent_id) {
        const detE = (filaEnt.ent_detalle_entrega ?? {}) as Record<string, any>;
        await db
          .schema("comun_comercio")
          .from("com_entrega_evidencia")
          .update({
            ent_detalle_entrega: {
              ...detE,
              estado_taller: entrada.nuevoEstado,
            },
            ent_actualizado_en: new Date().toISOString(),
          })
          .eq("ent_id", entrada.ordenId);
      }
    }

    revalidarRutasTienda(neg);
    return { ok: true, estadoTaller: entrada.nuevoEstado };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al actualizar estado en Taller",
    };
  }
}

export async function asignarRepartidorEntregaAction(entrada: {
  negocio: string;
  ordenTallerId?: string | null;
  entregaId?: string | null;
  repartidorId: string | null;
  repartidorNombre?: string | null;
  repartidorTipo?: "INTERNO" | "EXTERNO" | null;
}): Promise<
  | {
      ok: true;
      repartidorId: string | null;
      repartidorNombre: string | null;
      repartidorTipo: string | null;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_asignar_repartidor_entrega",
      {
        p_negocio: neg,
        p_orden_taller_id: entrada.ordenTallerId ?? null,
        p_entrega_id: entrada.entregaId ?? null,
        p_repartidor_id: entrada.repartidorId ?? null,
        p_repartidor_nombre: entrada.repartidorNombre ?? null,
        p_repartidor_tipo: entrada.repartidorTipo ?? "INTERNO",
      }
    );

    if (!error && data?.ok) {
      if (entrada.repartidorId) {
        await notificarPersonalTallerODespacho({
          negocio: neg,
          titulo: `🛵 Entrega asignada: ${entrada.repartidorNombre || "Delivery"}`,
          contenidoHtml: `<p>Tienes un pedido asignado para entrega en tu consola de Entregas GPS.</p>`,
          urlAccion: "/panel/entregas",
          roles: ["DELIVERY", "DELIVERY_EXTERNO", "REPARTIDOR"],
          claveReferencia: `delivery-asignado:${entrada.ordenTallerId || entrada.entregaId || Date.now()}`,
        });
      }
      revalidarRutasTienda(neg);
      return {
        ok: true,
        repartidorId: data.repartidorId ? String(data.repartidorId) : null,
        repartidorNombre: data.repartidorNombre ? String(data.repartidorNombre) : null,
        repartidorTipo: data.repartidorTipo ? String(data.repartidorTipo) : null,
      };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo asignar el repartidor") };
    }

    return {
      ok: true,
      repartidorId: entrada.repartidorId,
      repartidorNombre: entrada.repartidorNombre ?? null,
      repartidorTipo: entrada.repartidorTipo ?? null,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error asignando repartidor",
    };
  }
}

export async function actualizarUbicacionRutaDeliveryAction(entrada: {
  negocio: string;
  ordenTallerId?: string | null;
  entregaId?: string | null;
  proformaId?: string | null;
  enRuta: boolean;
  latitud?: number | null;
  longitud?: number | null;
  precision?: number | null;
}): Promise<{ ok: true; enRuta: boolean } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_actualizar_ubicacion_ruta_delivery",
      {
        p_negocio: neg,
        p_orden_taller_id: entrada.ordenTallerId ?? null,
        p_entrega_id: entrada.entregaId ?? null,
        p_proforma_id: entrada.proformaId ?? null,
        p_en_ruta: entrada.enRuta,
        p_latitud: entrada.latitud ?? null,
        p_longitud: entrada.longitud ?? null,
        p_precision: entrada.precision ?? null,
      }
    );

    if (!error && data?.ok) {
      return { ok: true, enRuta: Boolean(data.enRuta) };
    }
    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }
    return { ok: true, enRuta: entrada.enRuta };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error reportando ubicación en ruta",
    };
  }
}

function parsearLrcSincronizado(lrcTexto: string): Array<{ tiempo: number; texto: string }> {
  const lineas = lrcTexto.split(/\r?\n/);
  const resultado: Array<{ tiempo: number; texto: string }> = [];
  const regexTiempo = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const linea of lineas) {
    const matches = [...linea.matchAll(regexTiempo)];
    if (matches.length === 0) continue;
    const textoLimpio = linea.replace(regexTiempo, "").trim();
    if (!textoLimpio) continue;
    for (const m of matches) {
      const min = Number(m[1] || 0);
      const seg = Number(m[2] || 0);
      const fracStr = m[3] || "0";
      const frac = Number(fracStr) / Math.pow(10, fracStr.length);
      resultado.push({
        tiempo: Math.round((min * 60 + seg + frac) * 100) / 100,
        texto: textoLimpio,
      });
    }
  }
  return resultado.sort((a, b) => a.tiempo - b.tiempo);
}

export async function buscarLyricsCancionAction(entrada: {
  musicaUrl?: string | null;
  musicaTitulo?: string | null;
}): Promise<{
  ok: boolean;
  tituloDetectado?: string;
  lyrics?: Array<{ tiempo?: number; texto: string }>;
  sincronizado?: boolean;
  error?: string;
}> {
  try {
    let tituloBase = (entrada.musicaTitulo || "").trim();
    const url = (entrada.musicaUrl || "").trim();

    if (url && (!tituloBase || /youtube\.com|youtu\.be/i.test(url))) {
      try {
        const resOembed = await fetch(
          `https://noembed.com/embed?url=${encodeURIComponent(url)}`,
          { signal: AbortSignal.timeout(4500) }
        );
        if (resOembed.ok) {
          const info = (await resOembed.json()) as { title?: string; author_name?: string };
          if (!tituloBase && info?.title) {
            tituloBase = info.title.trim();
          }
        }
      } catch {
        // Ignorar si noembed no responde
      }
    }

    const queryLimpia = tituloBase
      .replace(/\((official|video|lyric|lyrics|letra|audio|hd|4k|live|en vivo|remastered)[^)]*\)/gi, "")
      .replace(/\[(official|video|lyric|lyrics|letra|audio|hd|4k|live|en vivo)[^\]]*\]/gi, "")
      .replace(/\b(official music video|video oficial|letra oficial|lyrics)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!queryLimpia) {
      return {
        ok: false,
        error: "Ingresa el nombre de la canción (ej. Ed Sheeran - Perfect) o un link válido de YouTube.",
      };
    }

    const resLrc = await fetch(
      `https://lrclib.net/api/search?q=${encodeURIComponent(queryLimpia)}`,
      {
        headers: { "User-Agent": "TinkayFloristeria/1.0 (https://tinkay-web.vercel.app)" },
        signal: AbortSignal.timeout(6000),
      }
    );

    if (!resLrc.ok) {
      return {
        ok: false,
        tituloDetectado: tituloBase || queryLimpia,
        error: "No se pudo consultar el catálogo de letras en este momento. Puedes pegar la letra manualmente.",
      };
    }

    const resultados = (await resLrc.json()) as Array<{
      trackName?: string;
      artistName?: string;
      syncedLyrics?: string | null;
      plainLyrics?: string | null;
    }>;

    if (!Array.isArray(resultados) || resultados.length === 0) {
      return {
        ok: false,
        tituloDetectado: tituloBase || queryLimpia,
        error: `No se encontró letra automática para "${queryLimpia}". Prueba con "Artista - Canción" o pégala abajo.`,
      };
    }

    const conSync = resultados.find((r) => r.syncedLyrics && r.syncedLyrics.trim().length > 20);
    const elegido = conSync || resultados.find((r) => r.plainLyrics && r.plainLyrics.trim().length > 10) || resultados[0];
    const etiquetaCancion =
      elegido?.artistName && elegido?.trackName
        ? `${elegido.artistName} — ${elegido.trackName}`
        : tituloBase || queryLimpia;

    if (elegido?.syncedLyrics) {
      const parsed = parsearLrcSincronizado(elegido.syncedLyrics);
      if (parsed.length > 0) {
        return {
          ok: true,
          tituloDetectado: etiquetaCancion,
          lyrics: parsed,
          sincronizado: true,
        };
      }
    }

    if (elegido?.plainLyrics) {
      const lineasPlanas = elegido.plainLyrics
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((texto, idx) => ({
          tiempo: Math.round((4 + idx * 4.2) * 10) / 10,
          texto,
        }));
      if (lineasPlanas.length > 0) {
        return {
          ok: true,
          tituloDetectado: etiquetaCancion,
          lyrics: lineasPlanas,
          sincronizado: false,
        };
      }
    }

    return {
      ok: false,
      tituloDetectado: etiquetaCancion,
      error: "La canción encontrada es instrumental o no dispone de letra registrada.",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al buscar la letra de la canción",
    };
  }
}

export async function subirAudioTarjetaAction(entrada: {
  negocio: string;
  dataUrl: string;
  nombreArchivo?: string;
}): Promise<{ ok: true; publicUrl: string; nombreLimpio: string } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio || "tinkay");
    const coma = entrada.dataUrl.indexOf(",");
    if (coma < 0) {
      return { ok: false, error: "Archivo de audio inválido." };
    }
    const meta = entrada.dataUrl.slice(5, coma);
    const contentType = meta.split(";")[0] || "audio/mpeg";
    if (!contentType.startsWith("audio/") && !contentType.includes("mpeg") && !contentType.includes("mp4")) {
      return { ok: false, error: "Solo se permiten archivos de audio (MP3, M4A, WAV, OGG)." };
    }
    const base64 = entrada.dataUrl.slice(coma + 1);
    const buffer = Buffer.from(base64, "base64");
    if (buffer.byteLength > 15 * 1024 * 1024) {
      return { ok: false, error: "El archivo de audio supera el límite máximo de 15 MB." };
    }

    const ext = contentType.includes("wav")
      ? "wav"
      : contentType.includes("ogg")
        ? "ogg"
        : contentType.includes("mp4") || contentType.includes("m4a")
          ? "m4a"
          : "mp3";
    const fechaCarpeta = new Date().toISOString().slice(0, 7);
    const ruta = `tarjetas-audio/${neg}/${fechaCarpeta}/${crypto.randomUUID()}.${ext}`;

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const db: any = crearClienteAdmin() ?? supabase;

    const { error } = await db.storage.from("comun-publico").upload(ruta, buffer, {
      contentType,
      upsert: false,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const { data } = db.storage.from("comun-publico").getPublicUrl(ruta);
    const nombreLimpio = (entrada.nombreArchivo || "Melodía personalizada")
      .replace(/\.[a-z0-9]{2,4}$/i, "")
      .trim();

    return {
      ok: true,
      publicUrl: String(data?.publicUrl || ""),
      nombreLimpio,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al subir archivo de audio",
    };
  }
}

export async function subirImagenTarjetaAction(entrada: {
  negocio: string;
  dataUrl: string;
  nombreArchivo?: string;
}): Promise<{ ok: true; publicUrl: string; nombreLimpio: string } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio || "tinkay");
    const coma = entrada.dataUrl.indexOf(",");
    if (coma < 0) {
      return { ok: false, error: "Archivo de imagen inválido." };
    }
    const meta = entrada.dataUrl.slice(5, coma);
    const contentType = meta.split(";")[0] || "image/png";
    if (!contentType.startsWith("image/")) {
      return { ok: false, error: "Solo se permiten imágenes (PNG, JPG, WEBP)." };
    }
    const base64 = entrada.dataUrl.slice(coma + 1);
    const buffer = Buffer.from(base64, "base64");
    if (buffer.byteLength > 8 * 1024 * 1024) {
      return { ok: false, error: "La imagen supera el tamaño máximo de 8 MB." };
    }

    const ext = contentType.includes("png")
      ? "png"
      : contentType.includes("webp")
        ? "webp"
        : contentType.includes("gif")
          ? "gif"
          : "jpg";
    const fechaCarpeta = new Date().toISOString().slice(0, 7);
    const ruta = `tarjetas-imagenes/${neg}/${fechaCarpeta}/${crypto.randomUUID()}.${ext}`;
    const nombreLimpio = (entrada.nombreArchivo || "Imagen tarjeta")
      .replace(/\.[a-z0-9]{2,4}$/i, "")
      .trim();

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const db: any = crearClienteAdmin() ?? supabase;

    const { error } = await db.storage.from("comun-publico").upload(ruta, buffer, {
      contentType,
      upsert: false,
    });

    if (error) {
      // Respaldo resiliente si el usuario no está autenticado y aún no corre la política de storage 000009
      if (entrada.dataUrl.length <= 420000) {
        return {
          ok: true,
          publicUrl: entrada.dataUrl,
          nombreLimpio,
        };
      }
      return { ok: false, error: error.message };
    }

    const { data } = db.storage.from("comun-publico").getPublicUrl(ruta);
    return {
      ok: true,
      publicUrl: String(data?.publicUrl || ""),
      nombreLimpio,
    };
  } catch (err) {
    if (entrada.dataUrl && entrada.dataUrl.startsWith("data:image/") && entrada.dataUrl.length <= 420000) {
      return {
        ok: true,
        publicUrl: entrada.dataUrl,
        nombreLimpio: "Imagen tarjeta",
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al subir la imagen de la tarjeta",
    };
  }
}

export async function obtenerDetalleCompletoPedidoAction(entrada: {
  negocio: string;
  pedidoId: string;
  ordenTallerId?: string | null;
}): Promise<{
  ok: boolean;
  conversacionId?: string | null;
  fotoReferenciaUrl?: string | null;
  mostrarValorEnTaller?: boolean;
  colores?: string | null;
  extras?: string | null;
  sectorReparto?: string | null;
  destinatarioTelefono?: string | null;
  instruccionesEntrega?: string | null;
  enlaceMapa?: string | null;
  desgloseValores?: {
    precioProductoUsd?: number | null;
    precioExtrasUsd?: number | null;
    costoEnvioUsd?: number | null;
    recargoHorarioExactoUsd?: number | null;
    descuentoUsd?: number | null;
    ivaUsd?: number | null;
    totalUsd?: number | null;
  } | null;
  historialCambios?: Array<{
    fecha: string;
    responsableNombre: string;
    responsableRol?: string | null;
    responsableCorreo?: string | null;
    nota?: string | null;
    cambios: Array<{ campo: string; antes: string; despues: string }>;
  }>;
  error?: string;
}> {
  try {
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { ok: false, error: "Sesión requerida." };

    const db: any = crearClienteAdmin() ?? supabase;
    const idOta = entrada.ordenTallerId || entrada.pedidoId;
    let detOta: Record<string, any> = {};
    let otaRow: Record<string, any> | null = null;
    let detPrf: Record<string, any> = {};
    let prfRow: Record<string, any> | null = null;

    if (/^[0-9a-f-]{36}$/i.test(idOta)) {
      const { data: ota } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select(
          "ota_id, ota_proforma_id, ota_conversacion_id, ota_items, ota_colores, ota_extras, ota_enlace_mapa, ota_total_usd, ota_detalle_orden"
        )
        .or(`ota_id.eq.${idOta},ota_proforma_id.eq.${entrada.pedidoId}`)
        .limit(1)
        .maybeSingle();
      if (ota?.ota_id) {
        otaRow = ota;
        detOta = (ota.ota_detalle_orden && typeof ota.ota_detalle_orden === "object"
          ? ota.ota_detalle_orden
          : {}) as Record<string, any>;
      }
    }

    const prfIdBuscar =
      (otaRow?.ota_proforma_id && /^[0-9a-f-]{36}$/i.test(String(otaRow.ota_proforma_id))
        ? String(otaRow.ota_proforma_id)
        : null) || (/^[0-9a-f-]{36}$/i.test(entrada.pedidoId) ? entrada.pedidoId : null);

    if (prfIdBuscar) {
      const { data: prf } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("prf_id, prf_subtotal, prf_iva, prf_total, prf_detalle_proforma")
        .eq("prf_id", prfIdBuscar)
        .maybeSingle();
      if (prf?.prf_id) {
        prfRow = prf;
        detPrf = (prf.prf_detalle_proforma && typeof prf.prf_detalle_proforma === "object"
          ? prf.prf_detalle_proforma
          : {}) as Record<string, any>;
      }
    }

    const logPrf = (detPrf.logistica_entrega ?? {}) as Record<string, any>;
    const desgRaw = detOta.desglose_valores ?? detPrf.desglose_valores ?? null;
    const histRaw = Array.isArray(detOta.historial_cambios_pedido)
      ? detOta.historial_cambios_pedido
      : Array.isArray(detPrf.historial_cambios_pedido)
        ? detPrf.historial_cambios_pedido
        : [];

    const numOpt = (v: unknown) =>
      v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null;

    const desgloseValores =
      desgRaw && typeof desgRaw === "object"
        ? {
            precioProductoUsd: numOpt(desgRaw.precioProductoUsd ?? desgRaw.precio_producto_usd),
            precioExtrasUsd: numOpt(desgRaw.precioExtrasUsd ?? desgRaw.precio_extras_usd),
            costoEnvioUsd: numOpt(desgRaw.costoEnvioUsd ?? desgRaw.costo_envio_usd),
            recargoHorarioExactoUsd: numOpt(
              desgRaw.recargoHorarioExactoUsd ?? desgRaw.recargo_horario_exacto_usd
            ),
            descuentoUsd: numOpt(desgRaw.descuentoUsd ?? desgRaw.descuento_usd),
            ivaUsd: numOpt(desgRaw.ivaUsd ?? desgRaw.iva_usd),
            totalUsd: numOpt(desgRaw.totalUsd ?? desgRaw.total_usd),
          }
        : prfRow
          ? {
              precioProductoUsd: numOpt(prfRow.prf_subtotal),
              precioExtrasUsd: null,
              costoEnvioUsd: numOpt(logPrf.costo_envio_usd ?? detPrf.total_flete),
              recargoHorarioExactoUsd: numOpt(detPrf.total_recargo_horario_exacto),
              descuentoUsd: numOpt(detPrf.descuento),
              ivaUsd: numOpt(prfRow.prf_iva),
              totalUsd: numOpt(prfRow.prf_total),
            }
          : null;

    const otaItemsArr = Array.isArray(otaRow?.ota_items) ? (otaRow!.ota_items as any[]) : [];
    const prfItemsArr = Array.isArray(detPrf.items) ? (detPrf.items as any[]) : [];
    const fotoDeItemOta = otaItemsArr
      .map(
        (it) =>
          it?.personalizacion_floral?.fotoReferenciaUrl ||
          it?.personalizacionFloral?.fotoReferenciaUrl ||
          it?.fotoReferenciaUrl ||
          it?.foto_referencia_url ||
          it?.imagenUrl ||
          it?.imagen ||
          ""
      )
      .find((u) => String(u || "").trim());
    const fotoDeItemPrf = prfItemsArr
      .map(
        (it) =>
          it?.personalizacion_floral?.fotoReferenciaUrl ||
          it?.personalizacionFloral?.fotoReferenciaUrl ||
          it?.foto_referencia_url ||
          it?.fotoReferenciaUrl ||
          it?.imagen ||
          it?.imagenUrl ||
          ""
      )
      .find((u) => String(u || "").trim());

    const conversacionIdRes =
      String(
        otaRow?.ota_conversacion_id ||
          detOta.conversacion_id ||
          detPrf.conversacion_id ||
          detPrf.conversacion_web_id ||
          ""
      ).trim() || null;

    const fotoReferenciaRes =
      String(
        fotoDeItemOta ||
          detOta.foto_referencia_url ||
          fotoDeItemPrf ||
          detPrf.foto_referencia_url ||
          ""
      ).trim() || null;

    return {
      ok: true,
      conversacionId: conversacionIdRes,
      fotoReferenciaUrl: fotoReferenciaRes,
      mostrarValorEnTaller: Boolean(
        detOta.mostrar_valor_en_taller ?? detPrf.mostrar_valor_en_taller ?? false
      ),
      colores: String(otaRow?.ota_colores || detPrf.colores || "").trim() || null,
      extras: String(otaRow?.ota_extras || detPrf.extras || "").trim() || null,
      sectorReparto: String(detOta.sector_reparto || logPrf.sector_reparto || "").trim() || null,
      destinatarioTelefono:
        String(detOta.destinatario_telefono || logPrf.destinatario_telefono || "").trim() || null,
      instruccionesEntrega:
        String(detOta.instrucciones_entrega || logPrf.instrucciones_entrega || "").trim() || null,
      enlaceMapa:
        String(otaRow?.ota_enlace_mapa || logPrf.enlace_mapa || logPrf.ubicacion_url || "").trim() ||
        null,
      desgloseValores,
      historialCambios: histRaw
        .filter((x: any) => x && typeof x === "object")
        .map((x: any) => ({
          fecha: String(x.fecha || ""),
          responsableNombre: String(x.responsableNombre || x.responsable_nombre || x.autor || "Staff"),
          responsableRol: x.responsableRol || x.responsable_rol || x.rol || null,
          responsableCorreo: x.responsableCorreo || x.responsable_correo || null,
          nota: x.nota ? String(x.nota) : null,
          cambios: Array.isArray(x.cambios)
            ? x.cambios.map((c: any) => ({
                campo: String(c?.campo || ""),
                antes: String(c?.antes ?? ""),
                despues: String(c?.despues ?? ""),
              }))
            : [],
        })),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo consultar el detalle del pedido.",
    };
  }
}

export async function guardarEdicionPedidoYTarjetaAction(entrada: {
  negocio: string;
  pedidoId: string;
  ordenTallerId?: string | null;
  entregaId?: string | null;
  clasificacionPedido?: ClasificacionOperativaPedido;
  compradorNombre?: string;
  compradorTelefono?: string;
  destinatarioNombre?: string;
  destinatarioTelefono?: string;
  instruccionesEntrega?: string;
  direccionEntrega?: string;
  sectorReparto?: string;
  enlaceMapa?: string;
  retiroEnLocal?: boolean;
  salaServicio?: string | null;
  fechaEntrega?: string;
  franjaHoraria?: string | null;
  horaEspecifica?: string | null;
  productoResumen?: string;
  items?: Array<{
    descripcion: string;
    varianteNombre?: string | null;
    cantidad: number;
    precioUnitario: number;
    totalLinea: number;
    imagenUrl?: string | null;
    sku?: string | null;
    productoId?: string | null;
    varianteId?: string | null;
  }>;
  fotoReferenciaUrl?: string;
  colores?: string;
  extras?: string;
  observaciones?: string;
  precioProductoUsd?: number | null;
  precioExtrasUsd?: number | null;
  costoEnvioUsd?: number | null;
  recargoHorarioExactoUsd?: number | null;
  descuentoUsd?: number | null;
  ivaUsd?: number | null;
  totalUsd?: number | null;
  mostrarValorEnTaller?: boolean;
  notaCambio?: string;
  dedicatoria?: string;
  tarjetaTipo?: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL";
  tarjetaConfidencial?: boolean;
  tarjetaDiseno?: DisenoVisualTarjeta;
  tarjetaMusicaUrl?: string | null;
  tarjetaMusicaTitulo?: string | null;
  tarjetaLyrics?: Array<{ tiempo?: number; texto: string }>;
}): Promise<{
  ok: boolean;
  tarjetaToken?: string;
  tarjetaTokenEdicion?: string;
  tarjetaConfidencial?: boolean;
  tarjetaMetadata?: Record<string, any>;
  historialCambios?: Array<{
    fecha: string;
    responsableNombre: string;
    responsableRol?: string | null;
    responsableCorreo?: string | null;
    nota?: string | null;
    cambios: Array<{ campo: string; antes: string; despues: string }>;
  }>;
  error?: string;
}> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    if (
      entrada.clasificacionPedido === "EXEQUIALES" &&
      entrada.destinatarioNombre !== undefined &&
      esNombreFallecidoPendiente(entrada.destinatarioNombre)
    ) {
      return {
        ok: false,
        error:
          "En pedidos de Exequiales, el nombre de la Persona Fallecida (Destinatario) es obligatorio.",
      };
    }
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Debes iniciar sesión para editar el pedido o la tarjeta." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    let autorNombre = user.email?.split("@")[0] || "Staff Tinkay";
    let autorRol = "STAFF_TINKAY";

    try {
      const { data: usu } = await db
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma")
        .eq("usu_id", user.id)
        .maybeSingle();
      if (usu) {
        const completo = `${usu.usu_nombres || ""} ${usu.usu_apellidos || ""}`.trim();
        if (completo) autorNombre = completo;
        if (usu.usu_superadmin_plataforma) autorRol = "SUPERADMIN";
      }
      if (autorRol === "STAFF_TINKAY") {
        const { data: mem } = await db
          .schema("comun_seguridad")
          .from("seg_membresia")
          .select("mem_rol")
          .eq("mem_usuario_id", user.id)
          .eq("mem_estado", "ACTIVO")
          .limit(1)
          .maybeSingle();
        if (mem?.mem_rol) autorRol = String(mem.mem_rol).toUpperCase();
      }
    } catch {
      // Conservar nombre de respaldo
    }

    const esSoloEdicionTarjeta =
      entrada.clasificacionPedido === undefined &&
      entrada.direccionEntrega === undefined &&
      entrada.sectorReparto === undefined &&
      entrada.destinatarioTelefono === undefined &&
      entrada.instruccionesEntrega === undefined &&
      entrada.enlaceMapa === undefined &&
      entrada.retiroEnLocal === undefined &&
      entrada.salaServicio === undefined &&
      entrada.fechaEntrega === undefined &&
      entrada.franjaHoraria === undefined &&
      entrada.horaEspecifica === undefined &&
      entrada.productoResumen === undefined &&
      entrada.items === undefined &&
      entrada.fotoReferenciaUrl === undefined &&
      entrada.colores === undefined &&
      entrada.extras === undefined &&
      entrada.observaciones === undefined &&
      entrada.precioProductoUsd === undefined &&
      entrada.precioExtrasUsd === undefined &&
      entrada.costoEnvioUsd === undefined &&
      entrada.recargoHorarioExactoUsd === undefined &&
      entrada.descuentoUsd === undefined &&
      entrada.totalUsd === undefined &&
      entrada.mostrarValorEnTaller === undefined;

    const tieneCambioValores =
      entrada.precioProductoUsd !== undefined ||
      entrada.precioExtrasUsd !== undefined ||
      entrada.costoEnvioUsd !== undefined ||
      entrada.recargoHorarioExactoUsd !== undefined ||
      entrada.descuentoUsd !== undefined ||
      entrada.ivaUsd !== undefined ||
      entrada.totalUsd !== undefined;

    const fmtVal = (v: unknown): string => {
      if (v === null || v === undefined || String(v).trim() === "") return "—";
      return String(v).trim();
    };
    const fmtUsd = (v: unknown): string => {
      if (v === null || v === undefined || v === "" || !Number.isFinite(Number(v))) return "—";
      return `$${Number(v).toFixed(2)}`;
    };
    const numSeguro = (v: unknown): number | null =>
      v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))
        ? Number(Number(v).toFixed(2))
        : null;

    let historialFinal: Array<{
      fecha: string;
      responsableNombre: string;
      responsableRol?: string | null;
      responsableCorreo?: string | null;
      nota?: string | null;
      cambios: Array<{ campo: string; antes: string; despues: string }>;
    }> | undefined;

    // 0. Vía principal transaccional SECURITY DEFINER para guardar diseño completo de tarjeta sin depender de GRANT UPDATE
    if (esSoloEdicionTarjeta) {
      const { data: resStaff, error: errStaff } = await invocarRpcComercio(
        supabase,
        "com_fn_guardar_tarjeta_staff",
        {
          p_negocio: neg,
          p_payload: {
            pedidoId: entrada.pedidoId,
            ordenTallerId: entrada.ordenTallerId ?? null,
            entregaId: entrada.entregaId ?? null,
            compradorNombre: entrada.compradorNombre,
            destinatarioNombre: entrada.destinatarioNombre,
            dedicatoria: entrada.dedicatoria,
            tarjetaTipo: entrada.tarjetaTipo,
            tarjetaConfidencial: entrada.tarjetaConfidencial,
            tarjetaDiseno: entrada.tarjetaDiseno ?? null,
            tarjetaMusicaUrl: entrada.tarjetaMusicaUrl ?? null,
            tarjetaMusicaTitulo: entrada.tarjetaMusicaTitulo ?? null,
            tarjetaLyrics: entrada.tarjetaLyrics ?? [],
          },
        }
      );

      if (!errStaff && resStaff?.ok) {
        const tokRes = resStaff.tarjetaToken ? String(resStaff.tarjetaToken) : undefined;
        const tokEdRes = tokRes ? generarTokenEdicionTarjetaServidor(tokRes) : undefined;
        revalidarRutasTienda(neg);
        if (tokRes) {
          try {
            revalidatePath(`/dedicatoria/${tokRes}`);
            if (tokEdRes) revalidatePath(`/tarjeta-editar/${tokEdRes}`);
          } catch {}
        }
        return {
          ok: true,
          tarjetaToken: tokRes,
          tarjetaTokenEdicion: tokEdRes,
          tarjetaConfidencial: Boolean(resStaff.tarjetaConfidencial),
          tarjetaMetadata:
            resStaff.tarjetaMetadata && typeof resStaff.tarjetaMetadata === "object"
              ? resStaff.tarjetaMetadata
              : undefined,
        };
      }

      if (!errStaff && resStaff && resStaff.ok === false) {
        return {
          ok: false,
          error: String(resStaff.error || "No se pudo guardar la tarjeta."),
        };
      }
    }

    const ahoraIso = new Date().toISOString();
    let tokenFinal: string | undefined;
    let metaFinal: Record<string, any> | undefined;
    let actualizadoEnBdd = false;
    let ultimoErrorDb: string | null = null;
    let conversacionIdSync: string | null = null;

    // 1. Intentar actualizar com_orden_taller si existe la tabla y la fila vinculada
    try {
      const idCandidatoOta = entrada.ordenTallerId || entrada.pedidoId;
      const { data: filaOta } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("*")
        .or(`ota_id.eq.${idCandidatoOta},ota_proforma_id.eq.${entrada.pedidoId}`)
        .limit(1)
        .maybeSingle();

      if (filaOta?.ota_id) {
        const metaPrevia =
          filaOta.ota_tarjeta_metadata && typeof filaOta.ota_tarjeta_metadata === "object"
            ? { ...filaOta.ota_tarjeta_metadata }
            : { origen: "AUTOMATICO_SISTEMA", historial_cambios: [], vistas_cliente: 0, impresiones: 0 };

        const histPrevio = Array.isArray(metaPrevia.historial_cambios)
          ? [...metaPrevia.historial_cambios]
          : [];

        const tipoResueltoOta =
          entrada.tarjetaTipo || filaOta.ota_tarjeta_tipo || "DIPTICO";
        const esCondolOta = tipoResueltoOta === "CONDOLENCIAS_PLANA";
        const dedNueva =
          entrada.dedicatoria !== undefined ? entrada.dedicatoria.trim() : filaOta.ota_dedicatoria;
        const musNueva = esCondolOta
          ? null
          : entrada.tarjetaMusicaUrl !== undefined
            ? entrada.tarjetaMusicaUrl?.trim() || null
            : filaOta.ota_tarjeta_musica_url;
        const confOta = esCondolOta
          ? false
          : entrada.tarjetaConfidencial !== undefined
            ? Boolean(entrada.tarjetaConfidencial)
            : Boolean(metaPrevia.confidencial_solo_qr);
        const disenoOta =
          entrada.tarjetaDiseno !== undefined ? entrada.tarjetaDiseno : metaPrevia.diseno;

        if (dedNueva !== filaOta.ota_dedicatoria || musNueva !== filaOta.ota_tarjeta_musica_url) {
          histPrevio.push({
            autor: autorNombre,
            rol: autorRol,
            fecha: ahoraIso,
            dedicatoria_anterior: filaOta.ota_dedicatoria || "",
            dedicatoria_nueva: dedNueva || "",
            musica_url_anterior: filaOta.ota_tarjeta_musica_url || null,
            musica_url_nueva: musNueva,
          });
        }

        const nuevaMeta = {
          ...metaPrevia,
          confidencial_solo_qr: confOta,
          ...(disenoOta ? { diseno: disenoOta } : {}),
          editado_por_staff: true,
          ultimo_editor_nombre: autorNombre,
          ultimo_editor_rol: autorRol,
          ultima_edicion_staff_en: ahoraIso,
          historial_cambios: histPrevio,
        };

        const tokenOta =
          filaOta.ota_tarjeta_token || crypto.randomUUID().replace(/-/g, "").slice(0, 18);

        const detOtaPrev =
          filaOta.ota_detalle_orden && typeof filaOta.ota_detalle_orden === "object"
            ? { ...filaOta.ota_detalle_orden }
            : {};
        const desgPrevOta =
          detOtaPrev.desglose_valores && typeof detOtaPrev.desglose_valores === "object"
            ? { ...detOtaPrev.desglose_valores }
            : {};

        const cambiosOta: Array<{ campo: string; antes: string; despues: string }> = [];
        const diffCampo = (campo: string, antes: unknown, despues: unknown, esMonto = false) => {
          const a = esMonto ? fmtUsd(antes) : fmtVal(antes);
          const d = esMonto ? fmtUsd(despues) : fmtVal(despues);
          if (a !== d) cambiosOta.push({ campo, antes: a, despues: d });
        };

        const itemsEditadosEntrada =
          Array.isArray(entrada.items) && entrada.items.length > 0
            ? entrada.items
                .map((it) => {
                  const cant = Math.max(1, Math.round(Number(it.cantidad || 1)));
                  const precioU = Number.isFinite(Number(it.precioUnitario))
                    ? Number(Number(it.precioUnitario).toFixed(2))
                    : 0;
                  const totalL = Number.isFinite(Number(it.totalLinea))
                    ? Number(Number(it.totalLinea).toFixed(2))
                    : Number((precioU * cant).toFixed(2));
                  return {
                    descripcion: String(it.descripcion || "").trim() || "Arreglo floral",
                    ...(it.varianteNombre ? { varianteNombre: String(it.varianteNombre).trim() } : {}),
                    cantidad: cant,
                    precioUnitario: precioU,
                    totalLinea: totalL,
                    ...(it.imagenUrl ? { imagenUrl: String(it.imagenUrl).trim() } : {}),
                    ...(it.sku ? { sku: String(it.sku).trim() } : {}),
                    ...(it.productoId ? { productoId: String(it.productoId).trim() } : {}),
                    ...(it.varianteId ? { varianteId: String(it.varianteId).trim() } : {}),
                  };
                })
                .filter((it) => Boolean(it.descripcion))
            : null;
        const resumenDesdeItems = itemsEditadosEntrada
          ? itemsEditadosEntrada
              .map((it) => (it.cantidad > 1 ? `${it.cantidad}× ${it.descripcion}` : it.descripcion))
              .join(" + ")
          : null;
        const prodNuevoOta =
          entrada.productoResumen?.trim() || resumenDesdeItems || filaOta.ota_producto_resumen;
        const itemsPrevOta = Array.isArray(filaOta.ota_items) ? [...filaOta.ota_items] : [];
        const fotoPrevOta =
          String(
            itemsPrevOta[0]?.fotoReferenciaUrl ||
              itemsPrevOta[0]?.imagenUrl ||
              detOtaPrev.foto_referencia_url ||
              ""
          ).trim() || null;
        const fotoNuevaOta =
          entrada.fotoReferenciaUrl !== undefined
            ? entrada.fotoReferenciaUrl.trim() || null
            : fotoPrevOta;
        const itemsNuevoOta = itemsEditadosEntrada
          ? itemsEditadosEntrada.map((it, idx) =>
              idx === 0 && fotoNuevaOta
                ? {
                    ...it,
                    imagenUrl: it.imagenUrl || fotoNuevaOta,
                    fotoReferenciaUrl: fotoNuevaOta,
                  }
                : it
            )
          : entrada.fotoReferenciaUrl !== undefined
            ? itemsPrevOta.length > 0
              ? itemsPrevOta.map((it: any, idx: number) =>
                  idx === 0
                    ? {
                        ...it,
                        imagenUrl: fotoNuevaOta || undefined,
                        fotoReferenciaUrl: fotoNuevaOta || undefined,
                      }
                    : it
                )
              : [
                  {
                    descripcion: prodNuevoOta || "Arreglo floral",
                    cantidad: 1,
                    ...(fotoNuevaOta
                      ? { imagenUrl: fotoNuevaOta, fotoReferenciaUrl: fotoNuevaOta }
                      : {}),
                  },
                ]
            : undefined;
        const coloresNuevoOta =
          entrada.colores !== undefined ? entrada.colores.trim() || null : filaOta.ota_colores;
        const extrasNuevoOta =
          entrada.extras !== undefined ? entrada.extras.trim() || null : filaOta.ota_extras;
        const dirNuevaOta =
          entrada.clasificacionPedido === "EXEQUIALES"
            ? "Exequiales"
            : entrada.direccionEntrega !== undefined
              ? entrada.direccionEntrega.trim()
              : filaOta.ota_ubicacion_entrega;
        const mapaNuevoOta =
          entrada.clasificacionPedido === "EXEQUIALES"
            ? null
            : entrada.enlaceMapa !== undefined
              ? entrada.enlaceMapa.trim() || null
              : filaOta.ota_enlace_mapa;
        const sectorNuevoOta =
          entrada.clasificacionPedido === "EXEQUIALES" || entrada.retiroEnLocal
            ? null
            : entrada.sectorReparto !== undefined
              ? entrada.sectorReparto.trim() || null
              : detOtaPrev.sector_reparto ?? null;
        const destTelNuevoOta =
          entrada.destinatarioTelefono !== undefined
            ? entrada.destinatarioTelefono.trim() || null
            : detOtaPrev.destinatario_telefono ?? null;
        const instrNuevaOta =
          entrada.instruccionesEntrega !== undefined
            ? entrada.instruccionesEntrega.trim() || null
            : detOtaPrev.instrucciones_entrega ?? null;
        const fechaNuevaOta =
          entrada.fechaEntrega?.slice(0, 10) || String(filaOta.ota_fecha_entrega || "").slice(0, 10);
        const franjaNuevaOta =
          entrada.franjaHoraria !== undefined
            ? entrada.franjaHoraria
              ? normalizarFranjaHorariaTienda(entrada.franjaHoraria)
              : null
            : filaOta.ota_franja_horaria;
        const horaNuevaOta =
          entrada.horaEspecifica !== undefined
            ? entrada.horaEspecifica || null
            : filaOta.ota_hora_especifica;
        const compNombreNuevoOta =
          entrada.compradorNombre?.trim() || filaOta.ota_cliente_solicita;
        const compTelNuevoOta =
          entrada.clasificacionPedido === "EXEQUIALES"
            ? null
            : entrada.compradorTelefono !== undefined
              ? entrada.compradorTelefono.trim() || null
              : filaOta.ota_cliente_telefono;
        const destNombreNuevoOta =
          entrada.destinatarioNombre !== undefined
            ? entrada.destinatarioNombre.trim()
            : filaOta.ota_destinatario_fallecido;
        const obsNuevaOta =
          entrada.observaciones !== undefined
            ? entrada.observaciones.trim() || null
            : filaOta.ota_observaciones;

        if (entrada.clasificacionPedido) {
          diffCampo("Tipo de pedido", filaOta.ota_clasificacion_pedido, entrada.clasificacionPedido);
        }
        if (entrada.productoResumen !== undefined) {
          diffCampo("Producto", filaOta.ota_producto_resumen, prodNuevoOta);
        }
        if (itemsEditadosEntrada) {
          const fmtListaItems = (arr: any[]) =>
            arr
              .map(
                (x) =>
                  `${Math.max(1, Number(x?.cantidad ?? 1))}× ${String(
                    x?.descripcion || x?.producto_nombre || "Producto"
                  ).trim()}`
              )
              .join(" + ");
          diffCampo("Productos del pedido", fmtListaItems(itemsPrevOta), fmtListaItems(itemsEditadosEntrada));
        }
        if (entrada.fotoReferenciaUrl !== undefined) {
          diffCampo("Foto referencia", fotoPrevOta, fotoNuevaOta);
        }
        if (entrada.colores !== undefined) diffCampo("Colores", filaOta.ota_colores, coloresNuevoOta);
        if (entrada.extras !== undefined) diffCampo("Extras", filaOta.ota_extras, extrasNuevoOta);
        if (entrada.fechaEntrega !== undefined) {
          diffCampo("Fecha entrega", String(filaOta.ota_fecha_entrega || "").slice(0, 10), fechaNuevaOta);
        }
        if (entrada.franjaHoraria !== undefined) {
          diffCampo("Rango horario", filaOta.ota_franja_horaria, franjaNuevaOta);
        }
        if (entrada.horaEspecifica !== undefined) {
          diffCampo("Hora exacta", filaOta.ota_hora_especifica, horaNuevaOta);
        }
        if (entrada.compradorNombre !== undefined) {
          diffCampo("Comprador", filaOta.ota_cliente_solicita, compNombreNuevoOta);
        }
        if (entrada.compradorTelefono !== undefined) {
          diffCampo("Tel. comprador", filaOta.ota_cliente_telefono, compTelNuevoOta);
        }
        if (entrada.destinatarioNombre !== undefined) {
          diffCampo("Destinatario", filaOta.ota_destinatario_fallecido, destNombreNuevoOta);
        }
        if (entrada.destinatarioTelefono !== undefined) {
          diffCampo("Tel. destinatario", detOtaPrev.destinatario_telefono, destTelNuevoOta);
        }
        if (entrada.sectorReparto !== undefined) {
          diffCampo("Sector reparto", detOtaPrev.sector_reparto, sectorNuevoOta);
        }
        if (entrada.direccionEntrega !== undefined) {
          diffCampo("Dirección", filaOta.ota_ubicacion_entrega, dirNuevaOta);
        }
        if (entrada.enlaceMapa !== undefined) {
          diffCampo("Link Maps", filaOta.ota_enlace_mapa, mapaNuevoOta);
        }
        if (entrada.instruccionesEntrega !== undefined) {
          diffCampo("Indicaciones entrega", detOtaPrev.instrucciones_entrega, instrNuevaOta);
        }
        if (entrada.observaciones !== undefined) {
          diffCampo("Notas taller", filaOta.ota_observaciones, obsNuevaOta);
        }
        if (entrada.dedicatoria !== undefined) {
          diffCampo("Tarjeta", filaOta.ota_dedicatoria, dedNueva);
        }

        const desgNuevoOta = tieneCambioValores
          ? {
              ...desgPrevOta,
              ...(entrada.precioProductoUsd !== undefined
                ? { precioProductoUsd: numSeguro(entrada.precioProductoUsd) }
                : {}),
              ...(entrada.precioExtrasUsd !== undefined
                ? { precioExtrasUsd: numSeguro(entrada.precioExtrasUsd) }
                : {}),
              ...(entrada.costoEnvioUsd !== undefined
                ? { costoEnvioUsd: numSeguro(entrada.costoEnvioUsd) }
                : {}),
              ...(entrada.recargoHorarioExactoUsd !== undefined
                ? { recargoHorarioExactoUsd: numSeguro(entrada.recargoHorarioExactoUsd) }
                : {}),
              ...(entrada.descuentoUsd !== undefined
                ? { descuentoUsd: numSeguro(entrada.descuentoUsd) }
                : {}),
              ...(entrada.ivaUsd !== undefined ? { ivaUsd: numSeguro(entrada.ivaUsd) } : {}),
              ...(entrada.totalUsd !== undefined ? { totalUsd: numSeguro(entrada.totalUsd) } : {}),
            }
          : desgPrevOta;

        const totalNuevoOta =
          entrada.totalUsd !== undefined && numSeguro(entrada.totalUsd) !== null
            ? numSeguro(entrada.totalUsd)!
            : Number(filaOta.ota_total_usd ?? 0);

        if (entrada.precioProductoUsd !== undefined) {
          diffCampo("Valor producto", desgPrevOta.precioProductoUsd, desgNuevoOta.precioProductoUsd, true);
        }
        if (entrada.precioExtrasUsd !== undefined) {
          diffCampo("Valor extras", desgPrevOta.precioExtrasUsd, desgNuevoOta.precioExtrasUsd, true);
        }
        if (entrada.costoEnvioUsd !== undefined) {
          diffCampo("Delivery", desgPrevOta.costoEnvioUsd, desgNuevoOta.costoEnvioUsd, true);
        }
        if (entrada.recargoHorarioExactoUsd !== undefined) {
          diffCampo(
            "Recargo hora exacta",
            desgPrevOta.recargoHorarioExactoUsd,
            desgNuevoOta.recargoHorarioExactoUsd,
            true
          );
        }
        if (entrada.descuentoUsd !== undefined) {
          diffCampo("Descuento", desgPrevOta.descuentoUsd, desgNuevoOta.descuentoUsd, true);
        }
        if (entrada.totalUsd !== undefined) {
          diffCampo("Total pedido", filaOta.ota_total_usd, totalNuevoOta, true);
        }
        if (entrada.mostrarValorEnTaller !== undefined) {
          diffCampo(
            "Valor visible en Taller",
            detOtaPrev.mostrar_valor_en_taller ? "Sí" : "No",
            entrada.mostrarValorEnTaller ? "Sí" : "No"
          );
        }

        const histPedidoPrevOta = Array.isArray(detOtaPrev.historial_cambios_pedido)
          ? [...detOtaPrev.historial_cambios_pedido]
          : [];
        if (cambiosOta.length > 0 || entrada.notaCambio?.trim()) {
          histPedidoPrevOta.unshift({
            fecha: ahoraIso,
            responsableNombre: autorNombre,
            responsableRol: autorRol,
            responsableCorreo: user.email || null,
            nota: entrada.notaCambio?.trim() || null,
            cambios: cambiosOta,
          });
        }

        const clasifOtaNormalizada = (() => {
          const c = String(entrada.clasificacionPedido || "").trim().toUpperCase();
          if (!c) return undefined;
          if (
            c === "EXEQUIALES" ||
            c === "EVENTOS" ||
            c === "DOMICILIO" ||
            c === "LOCAL" ||
            c === "MOBILIARIO"
          ) {
            return c;
          }
          if (c === "FLORISTERIA_OCASIONES" || c === "CONDOLENCIAS") {
            const esRetiro =
              entrada.retiroEnLocal !== undefined
                ? Boolean(entrada.retiroEnLocal)
                : Boolean(filaOta.ota_retiro_en_local);
            return esRetiro ? "LOCAL" : "DOMICILIO";
          }
          return undefined;
        })();

        const detOtaNuevo = {
          ...detOtaPrev,
          ...(entrada.clasificacionPedido
            ? { clasificacion_operativa: entrada.clasificacionPedido }
            : {}),
          ...(entrada.fotoReferenciaUrl !== undefined ? { foto_referencia_url: fotoNuevaOta } : {}),
          ...(entrada.mostrarValorEnTaller !== undefined
            ? { mostrar_valor_en_taller: Boolean(entrada.mostrarValorEnTaller) }
            : {}),
          ...(entrada.sectorReparto !== undefined || entrada.retiroEnLocal !== undefined
            ? { sector_reparto: sectorNuevoOta }
            : {}),
          ...(entrada.destinatarioTelefono !== undefined
            ? { destinatario_telefono: destTelNuevoOta }
            : {}),
          ...(entrada.instruccionesEntrega !== undefined
            ? { instrucciones_entrega: instrNuevaOta }
            : {}),
          ...(tieneCambioValores ? { desglose_valores: desgNuevoOta } : {}),
          historial_cambios_pedido: histPedidoPrevOta.slice(0, 60),
          ultimo_editor_nombre: autorNombre,
          ultimo_editor_rol: autorRol,
          ultima_edicion_en: ahoraIso,
        };

        const { error: errOta } = await db
          .schema("comun_comercio")
          .from("com_orden_taller")
          .update({
            ...(clasifOtaNormalizada
              ? { ota_clasificacion_pedido: clasifOtaNormalizada }
              : {}),
            ota_cliente_solicita: compNombreNuevoOta,
            ota_cliente_telefono: compTelNuevoOta,
            ota_destinatario_fallecido: destNombreNuevoOta,
            ota_ubicacion_entrega: dirNuevaOta,
            ota_enlace_mapa: mapaNuevoOta,
            ota_retiro_en_local:
              entrada.clasificacionPedido === "EXEQUIALES"
                ? false
                : entrada.retiroEnLocal !== undefined
                  ? Boolean(entrada.retiroEnLocal)
                  : filaOta.ota_retiro_en_local,
            ota_sala_servicio:
              entrada.salaServicio !== undefined
                ? entrada.salaServicio || null
                : filaOta.ota_sala_servicio,
            ota_fecha_entrega: fechaNuevaOta,
            ota_franja_horaria: franjaNuevaOta,
            ota_hora_especifica: horaNuevaOta,
            ota_producto_resumen: prodNuevoOta,
            ...(itemsNuevoOta ? { ota_items: itemsNuevoOta } : {}),
            ota_colores: coloresNuevoOta,
            ota_extras: extrasNuevoOta,
            ota_total_usd: totalNuevoOta,
            ota_observaciones: obsNuevaOta,
            ota_detalle_orden: detOtaNuevo,
            ota_dedicatoria:
              entrada.clasificacionPedido === "EXEQUIALES" ? null : dedNueva || null,
            ota_tarjeta_token: tokenOta,
            ota_tarjeta_tipo: tipoResueltoOta,
            ota_tarjeta_musica_url: musNueva,
            ota_tarjeta_musica_titulo: esCondolOta
              ? null
              : entrada.tarjetaMusicaTitulo !== undefined
                ? entrada.tarjetaMusicaTitulo?.trim() || null
                : filaOta.ota_tarjeta_musica_titulo,
            ota_tarjeta_lyrics: esCondolOta
              ? []
              : entrada.tarjetaLyrics !== undefined
                ? entrada.tarjetaLyrics
                : filaOta.ota_tarjeta_lyrics ?? [],
            ota_tarjeta_metadata: nuevaMeta,
            ota_actualizado_en: ahoraIso,
          })
          .eq("ota_id", filaOta.ota_id);

        if (!errOta) {
          actualizadoEnBdd = true;
          tokenFinal = tokenOta;
          metaFinal = nuevaMeta;
          historialFinal = detOtaNuevo.historial_cambios_pedido;
          const convCandOta = String(
            filaOta.ota_conversacion_id || detOtaNuevo?.conversacion_id || ""
          ).trim();
          if (/^[0-9a-f-]{36}$/i.test(convCandOta)) {
            conversacionIdSync = convCandOta;
          }
        } else {
          ultimoErrorDb = errOta.message;
          // El respaldo RPC solo aplica a ediciones exclusivas de tarjeta; nunca debe ocultar fallos de campos del pedido (horario, fecha, valores, etc.)
          if (esSoloEdicionTarjeta) {
            const { data: resPubFb, error: errPubFb } = await invocarRpcComercio(
              supabase,
              "com_fn_editar_tarjeta_publica",
              {
                p_token: filaOta.ota_tarjeta_token || filaOta.ota_id,
                p_payload: {
                  dedicatoria: dedNueva || "",
                  para:
                    entrada.destinatarioNombre !== undefined
                      ? entrada.destinatarioNombre.trim()
                      : filaOta.ota_destinatario_fallecido,
                  de: entrada.compradorNombre?.trim() || filaOta.ota_cliente_solicita,
                  confidencial: confOta,
                  diseno: disenoOta ?? null,
                  musicaUrl: musNueva,
                  musicaTitulo: esCondolOta
                    ? null
                    : entrada.tarjetaMusicaTitulo !== undefined
                      ? entrada.tarjetaMusicaTitulo?.trim() || null
                      : filaOta.ota_tarjeta_musica_titulo,
                  lyrics: esCondolOta
                    ? []
                    : entrada.tarjetaLyrics !== undefined
                      ? entrada.tarjetaLyrics
                      : filaOta.ota_tarjeta_lyrics ?? [],
                },
              }
            );
            if (!errPubFb && resPubFb?.ok) {
              actualizadoEnBdd = true;
              tokenFinal = tokenOta;
              metaFinal = nuevaMeta;
            }
          }
        }
      }
    } catch (eOta) {
      ultimoErrorDb = eOta instanceof Error ? eOta.message : ultimoErrorDb;
    }

    // 2. Sincronizar / actualizar com_proforma (Pedidos de Tienda y Pedidos Manuales híbridos)
    if (/^[0-9a-f-]{36}$/i.test(entrada.pedidoId)) {
      const { data: prf } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("*")
        .eq("prf_id", entrada.pedidoId)
        .maybeSingle();

      if (prf?.prf_id) {
        const det = (prf.prf_detalle_proforma ?? {}) as Record<string, any>;
        const logPrevio = (det.logistica_entrega ?? {}) as Record<string, any>;
        const compPrevio = (det.comprador ?? {}) as Record<string, any>;
        const tarPrevia = (det.tarjeta ?? {}) as Record<string, any>;
        const metaPrevia =
          tarPrevia.metadata && typeof tarPrevia.metadata === "object"
            ? { ...tarPrevia.metadata }
            : { origen: "AUTOMATICO_SISTEMA", historial_cambios: [], vistas_cliente: 0, impresiones: 0 };

        const histPrevio = Array.isArray(metaPrevia.historial_cambios)
          ? [...metaPrevia.historial_cambios]
          : [];

        const itemsPrevios = Array.isArray(det.items) ? [...det.items] : [];
        const tipoResueltoPrf = entrada.tarjetaTipo || tarPrevia.tipo || "DIPTICO";
        const esCondolPrf = tipoResueltoPrf === "CONDOLENCIAS_PLANA";
        const confPrf = esCondolPrf
          ? false
          : entrada.tarjetaConfidencial !== undefined
            ? Boolean(entrada.tarjetaConfidencial)
            : Boolean(metaPrevia.confidencial_solo_qr ?? tarPrevia.confidencial);
        const disenoPrf =
          entrada.tarjetaDiseno !== undefined
            ? entrada.tarjetaDiseno
            : tarPrevia.diseno ?? metaPrevia.diseno;
        const primerDedPrevio = itemsPrevios[0]?.dedicatoria?.mensaje || tarPrevia.mensaje || "";
        const dedNueva =
          entrada.dedicatoria !== undefined ? entrada.dedicatoria.trim() : primerDedPrevio;
        const musNueva = esCondolPrf
          ? null
          : entrada.tarjetaMusicaUrl !== undefined
            ? entrada.tarjetaMusicaUrl?.trim() || null
            : tarPrevia.musica_url ?? tarPrevia.musicaUrl ?? null;

        if (!metaFinal && (dedNueva !== primerDedPrevio || musNueva !== (tarPrevia.musica_url ?? null))) {
          histPrevio.push({
            autor: autorNombre,
            rol: autorRol,
            fecha: ahoraIso,
            dedicatoria_anterior: primerDedPrevio,
            dedicatoria_nueva: dedNueva,
            musica_url_anterior: tarPrevia.musica_url ?? null,
            musica_url_nueva: musNueva,
          });
        }

        const nuevaMetaPrf =
          metaFinal ?? {
            ...metaPrevia,
            confidencial_solo_qr: confPrf,
            ...(disenoPrf ? { diseno: disenoPrf } : {}),
            editado_por_staff: true,
            ultimo_editor_nombre: autorNombre,
            ultimo_editor_rol: autorRol,
            ultima_edicion_staff_en: ahoraIso,
            historial_cambios: histPrevio,
          };

        const nombreCompradorNuevo =
          entrada.compradorNombre?.trim() ||
          prf.prf_cliente_nombre ||
          compPrevio.nombreCompleto ||
          "Cliente";
        const telCompradorNuevo =
          entrada.compradorTelefono !== undefined
            ? entrada.compradorTelefono.trim()
            : String(compPrevio.whatsapp || compPrevio.telefono || "");
        const destNuevo =
          entrada.destinatarioNombre !== undefined
            ? entrada.destinatarioNombre.trim()
            : String(logPrevio.destinatario_nombre || nombreCompradorNuevo);

        const tokenPrf = String(
          tokenFinal || tarPrevia.token || prf.prf_token_aprobacion || prf.prf_id
        );

        const itemsActualizados =
          Array.isArray(entrada.items) && entrada.items.length > 0
            ? entrada.items.map((it, idx) => {
                const cant = Math.max(1, Math.round(Number(it.cantidad || 1)));
                const precioU = Number.isFinite(Number(it.precioUnitario))
                  ? Number(Number(it.precioUnitario).toFixed(2))
                  : 0;
                const totalL = Number.isFinite(Number(it.totalLinea))
                  ? Number(Number(it.totalLinea).toFixed(2))
                  : Number((precioU * cant).toFixed(2));
                return {
                  descripcion: String(it.descripcion || "").trim() || "Arreglo floral",
                  producto_nombre: String(it.descripcion || "").trim() || "Arreglo floral",
                  ...(it.varianteNombre ? { variante_nombre: String(it.varianteNombre).trim() } : {}),
                  ...(it.sku ? { sku: String(it.sku).trim() } : {}),
                  ...(it.productoId ? { producto_id: String(it.productoId).trim() } : {}),
                  ...(it.varianteId ? { variante_id: String(it.varianteId).trim() } : {}),
                  ...(it.imagenUrl ? { imagen: String(it.imagenUrl).trim(), imagenUrl: String(it.imagenUrl).trim() } : {}),
                  cantidad: cant,
                  pvp_unitario: precioU,
                  precio_unitario: precioU,
                  total_linea: totalL,
                  ...(idx === 0 && dedNueva
                    ? {
                        dedicatoria: {
                          para: destNuevo,
                          de: nombreCompradorNuevo,
                          mensaje: dedNueva,
                        },
                      }
                    : {}),
                };
              })
            : itemsPrevios.length > 0
            ? itemsPrevios.map((it: any, idx: number) =>
                idx === 0
                  ? {
                      ...it,
                      ...(entrada.productoResumen?.trim()
                        ? {
                            descripcion: entrada.productoResumen.trim(),
                            producto_nombre: entrada.productoResumen.trim(),
                          }
                        : {}),
                      dedicatoria: dedNueva
                        ? {
                            para: destNuevo,
                            de: nombreCompradorNuevo,
                            mensaje: dedNueva,
                          }
                        : undefined,
                    }
                  : it
              )
            : [
                {
                  descripcion: entrada.productoResumen?.trim() || "Arreglo floral",
                  producto_nombre: entrada.productoResumen?.trim() || "Arreglo floral",
                  cantidad: 1,
                  pvp_unitario: Number(prf.prf_total ?? 0),
                  total_linea: Number(prf.prf_total ?? 0),
                  dedicatoria: dedNueva
                    ? { para: destNuevo, de: nombreCompradorNuevo, mensaje: dedNueva }
                    : undefined,
                },
              ];

        const desgPrevPrf =
          det.desglose_valores && typeof det.desglose_valores === "object"
            ? { ...det.desglose_valores }
            : {};
        const desgNuevoPrf = tieneCambioValores
          ? {
              ...desgPrevPrf,
              ...(entrada.precioProductoUsd !== undefined
                ? { precioProductoUsd: numSeguro(entrada.precioProductoUsd) }
                : {}),
              ...(entrada.precioExtrasUsd !== undefined
                ? { precioExtrasUsd: numSeguro(entrada.precioExtrasUsd) }
                : {}),
              ...(entrada.costoEnvioUsd !== undefined
                ? { costoEnvioUsd: numSeguro(entrada.costoEnvioUsd) }
                : {}),
              ...(entrada.recargoHorarioExactoUsd !== undefined
                ? { recargoHorarioExactoUsd: numSeguro(entrada.recargoHorarioExactoUsd) }
                : {}),
              ...(entrada.descuentoUsd !== undefined
                ? { descuentoUsd: numSeguro(entrada.descuentoUsd) }
                : {}),
              ...(entrada.ivaUsd !== undefined ? { ivaUsd: numSeguro(entrada.ivaUsd) } : {}),
              ...(entrada.totalUsd !== undefined ? { totalUsd: numSeguro(entrada.totalUsd) } : {}),
            }
          : desgPrevPrf;

        const cambiosPrf: Array<{ campo: string; antes: string; despues: string }> = [];
        const diffPrf = (campo: string, antes: unknown, despues: unknown, esMonto = false) => {
          const a = esMonto ? fmtUsd(antes) : fmtVal(antes);
          const d = esMonto ? fmtUsd(despues) : fmtVal(despues);
          if (a !== d) cambiosPrf.push({ campo, antes: a, despues: d });
        };
        if (entrada.clasificacionPedido) {
          diffPrf("Tipo de pedido", det.clasificacion_pedido, entrada.clasificacionPedido);
        }
        if (entrada.productoResumen !== undefined) {
          diffPrf(
            "Producto",
            itemsPrevios[0]?.descripcion || itemsPrevios[0]?.producto_nombre,
            entrada.productoResumen.trim()
          );
        }
        if (entrada.colores !== undefined) diffPrf("Colores", det.colores, entrada.colores.trim());
        if (entrada.extras !== undefined) diffPrf("Extras", det.extras, entrada.extras.trim());
        if (entrada.fechaEntrega !== undefined) {
          diffPrf("Fecha entrega", String(logPrevio.fecha_entrega || "").slice(0, 10), entrada.fechaEntrega.slice(0, 10));
        }
        if (entrada.franjaHoraria !== undefined) {
          diffPrf("Rango horario", logPrevio.franja_horaria, entrada.franjaHoraria);
        }
        if (entrada.horaEspecifica !== undefined) {
          diffPrf("Hora exacta", logPrevio.hora_exacta, entrada.horaEspecifica);
        }
        if (entrada.compradorNombre !== undefined) {
          diffPrf("Comprador", prf.prf_cliente_nombre, nombreCompradorNuevo);
        }
        if (entrada.compradorTelefono !== undefined) {
          diffPrf("Tel. comprador", compPrevio.whatsapp || compPrevio.telefono, telCompradorNuevo);
        }
        if (entrada.destinatarioNombre !== undefined) {
          diffPrf("Destinatario", logPrevio.destinatario_nombre, destNuevo);
        }
        if (entrada.destinatarioTelefono !== undefined) {
          diffPrf("Tel. destinatario", logPrevio.destinatario_telefono, entrada.destinatarioTelefono.trim());
        }
        if (entrada.sectorReparto !== undefined) {
          diffPrf("Sector reparto", logPrevio.sector_reparto, entrada.sectorReparto.trim());
        }
        if (entrada.direccionEntrega !== undefined) {
          diffPrf("Dirección", logPrevio.direccion, entrada.direccionEntrega.trim());
        }
        if (entrada.enlaceMapa !== undefined) {
          diffPrf("Link Maps", logPrevio.enlace_mapa, entrada.enlaceMapa.trim());
        }
        if (entrada.instruccionesEntrega !== undefined) {
          diffPrf("Indicaciones entrega", logPrevio.instrucciones_entrega, entrada.instruccionesEntrega.trim());
        }
        if (entrada.observaciones !== undefined) {
          diffPrf("Notas taller", det.notas_taller || prf.prf_observaciones, entrada.observaciones.trim());
        }
        if (entrada.dedicatoria !== undefined) diffPrf("Tarjeta", primerDedPrevio, dedNueva);
        if (entrada.precioProductoUsd !== undefined) {
          diffPrf("Valor producto", desgPrevPrf.precioProductoUsd ?? prf.prf_subtotal, desgNuevoPrf.precioProductoUsd, true);
        }
        if (entrada.precioExtrasUsd !== undefined) {
          diffPrf("Valor extras", desgPrevPrf.precioExtrasUsd, desgNuevoPrf.precioExtrasUsd, true);
        }
        if (entrada.costoEnvioUsd !== undefined) {
          diffPrf("Delivery", logPrevio.costo_envio_usd ?? det.total_flete, desgNuevoPrf.costoEnvioUsd, true);
        }
        if (entrada.recargoHorarioExactoUsd !== undefined) {
          diffPrf("Recargo hora exacta", det.total_recargo_horario_exacto, desgNuevoPrf.recargoHorarioExactoUsd, true);
        }
        if (entrada.descuentoUsd !== undefined) {
          diffPrf("Descuento", det.descuento, desgNuevoPrf.descuentoUsd, true);
        }
        if (entrada.totalUsd !== undefined) {
          diffPrf("Total pedido", prf.prf_total, numSeguro(entrada.totalUsd), true);
        }
        if (entrada.mostrarValorEnTaller !== undefined) {
          diffPrf(
            "Valor visible en Taller",
            det.mostrar_valor_en_taller ? "Sí" : "No",
            entrada.mostrarValorEnTaller ? "Sí" : "No"
          );
        }

        const histPedidoPrevPrf = Array.isArray(det.historial_cambios_pedido)
          ? [...det.historial_cambios_pedido]
          : [];
        if (cambiosPrf.length > 0 || entrada.notaCambio?.trim()) {
          histPedidoPrevPrf.unshift({
            fecha: ahoraIso,
            responsableNombre: autorNombre,
            responsableRol: autorRol,
            responsableCorreo: user.email || null,
            nota: entrada.notaCambio?.trim() || null,
            cambios: cambiosPrf,
          });
        }

        const totalNuevoPrf =
          entrada.totalUsd !== undefined && numSeguro(entrada.totalUsd) !== null
            ? numSeguro(entrada.totalUsd)!
            : Number(prf.prf_total ?? 0);
        const subtotalNuevoPrf =
          entrada.precioProductoUsd !== undefined && numSeguro(entrada.precioProductoUsd) !== null
            ? numSeguro(entrada.precioProductoUsd)!
            : Number(prf.prf_subtotal ?? 0);

        const { error: errPrf } = await db
          .schema("comun_comercio")
          .from("com_proforma")
          .update({
            prf_cliente_nombre: nombreCompradorNuevo,
            prf_token_aprobacion: prf.prf_token_aprobacion || tokenPrf,
            prf_subtotal: subtotalNuevoPrf,
            prf_total: totalNuevoPrf,
            prf_cliente_contacto: {
              ...(prf.prf_cliente_contacto ?? {}),
              nombre: nombreCompradorNuevo,
              nombreCompleto: nombreCompradorNuevo,
              telefono: telCompradorNuevo,
              whatsapp: telCompradorNuevo,
            },
            prf_observaciones:
              entrada.observaciones !== undefined
                ? entrada.observaciones.trim() || null
                : prf.prf_observaciones,
            prf_detalle_proforma: {
              ...det,
              ...(entrada.clasificacionPedido
                ? { clasificacion_pedido: entrada.clasificacionPedido }
                : {}),
              ...(entrada.colores !== undefined ? { colores: entrada.colores.trim() || null } : {}),
              ...(entrada.extras !== undefined ? { extras: entrada.extras.trim() || null } : {}),
              ...(entrada.fotoReferenciaUrl !== undefined
                ? { foto_referencia_url: entrada.fotoReferenciaUrl.trim() || null }
                : {}),
              ...(entrada.mostrarValorEnTaller !== undefined
                ? { mostrar_valor_en_taller: Boolean(entrada.mostrarValorEnTaller) }
                : {}),
              ...(entrada.costoEnvioUsd !== undefined
                ? { total_flete: numSeguro(entrada.costoEnvioUsd) ?? 0 }
                : {}),
              ...(entrada.recargoHorarioExactoUsd !== undefined
                ? { total_recargo_horario_exacto: numSeguro(entrada.recargoHorarioExactoUsd) ?? 0 }
                : {}),
              ...(entrada.descuentoUsd !== undefined
                ? { descuento: numSeguro(entrada.descuentoUsd) ?? 0 }
                : {}),
              ...(tieneCambioValores ? { desglose_valores: desgNuevoPrf } : {}),
              historial_cambios_pedido: (historialFinal ?? histPedidoPrevPrf).slice(0, 60),
              ultimo_editor_nombre: autorNombre,
              ultimo_editor_rol: autorRol,
              ultima_edicion_en: ahoraIso,
              comprador: {
                ...compPrevio,
                nombreCompleto: nombreCompradorNuevo,
                whatsapp:
                  entrada.clasificacionPedido === "EXEQUIALES" ? "" : telCompradorNuevo,
                telefono:
                  entrada.clasificacionPedido === "EXEQUIALES" ? "" : telCompradorNuevo,
              },
              logistica_entrega: {
                ...logPrevio,
                destinatario_nombre: destNuevo,
                ...(entrada.destinatarioTelefono !== undefined
                  ? { destinatario_telefono: entrada.destinatarioTelefono.trim() }
                  : {}),
                ...(entrada.instruccionesEntrega !== undefined
                  ? { instrucciones_entrega: entrada.instruccionesEntrega.trim() }
                  : {}),
                ...(entrada.sectorReparto !== undefined || entrada.retiroEnLocal !== undefined
                  ? {
                      sector_reparto:
                        entrada.clasificacionPedido === "EXEQUIALES" || entrada.retiroEnLocal
                          ? null
                          : entrada.sectorReparto?.trim() || null,
                    }
                  : {}),
                ...(entrada.costoEnvioUsd !== undefined
                  ? { costo_envio_usd: numSeguro(entrada.costoEnvioUsd) ?? 0 }
                  : {}),
                direccion:
                  entrada.clasificacionPedido === "EXEQUIALES"
                    ? ""
                    : entrada.direccionEntrega !== undefined
                      ? entrada.direccionEntrega.trim()
                      : logPrevio.direccion || "",
                enlace_mapa:
                  entrada.clasificacionPedido === "EXEQUIALES"
                    ? ""
                    : entrada.enlaceMapa !== undefined
                      ? entrada.enlaceMapa.trim()
                      : logPrevio.enlace_mapa || "",
                retiro_en_local:
                  entrada.clasificacionPedido === "EXEQUIALES"
                    ? false
                    : entrada.retiroEnLocal !== undefined
                      ? Boolean(entrada.retiroEnLocal)
                      : Boolean(logPrevio.retiro_en_local),
                fecha_entrega:
                  entrada.fechaEntrega?.slice(0, 10) || logPrevio.fecha_entrega || "",
                franja_horaria:
                  entrada.franjaHoraria !== undefined
                    ? entrada.franjaHoraria
                      ? normalizarFranjaHorariaTienda(entrada.franjaHoraria)
                      : ""
                    : logPrevio.franja_horaria || "",
                hora_exacta:
                  entrada.horaEspecifica !== undefined
                    ? entrada.horaEspecifica || null
                    : logPrevio.hora_exacta,
                sala_servicio:
                  entrada.salaServicio !== undefined
                    ? entrada.salaServicio || undefined
                    : logPrevio.sala_servicio,
              },
              items: itemsActualizados,
              notas_taller:
                entrada.observaciones !== undefined
                  ? entrada.observaciones.trim()
                  : det.notas_taller || "",
              tarjeta: {
                token: tokenPrf,
                tipo: tipoResueltoPrf,
                confidencial: confPrf,
                ...(disenoPrf ? { diseno: disenoPrf } : {}),
                mensaje: entrada.clasificacionPedido === "EXEQUIALES" ? "" : dedNueva,
                para: destNuevo,
                de: nombreCompradorNuevo,
                musica_url: musNueva,
                musica_titulo: esCondolPrf
                  ? null
                  : entrada.tarjetaMusicaTitulo !== undefined
                    ? entrada.tarjetaMusicaTitulo?.trim() || null
                    : tarPrevia.musica_titulo ?? tarPrevia.musicaTitulo ?? null,
                lyrics: esCondolPrf
                  ? []
                  : entrada.tarjetaLyrics !== undefined
                    ? entrada.tarjetaLyrics
                    : tarPrevia.lyrics ?? [],
                metadata: nuevaMetaPrf,
              },
            },
            prf_actualizado_en: ahoraIso,
          })
          .eq("prf_id", prf.prf_id);

        if (errPrf) {
          return { ok: false, error: errPrf.message };
        }
        actualizadoEnBdd = true;
        tokenFinal = tokenPrf;
        metaFinal = nuevaMetaPrf;
        if (!historialFinal) historialFinal = histPedidoPrevPrf.slice(0, 60);
        if (!conversacionIdSync) {
          const convCandPrf = String(det?.conversacion_id || det?.conversacion_web_id || "").trim();
          if (/^[0-9a-f-]{36}$/i.test(convCandPrf)) {
            conversacionIdSync = convCandPrf;
          }
        }
      }
    }

    // 3. Sincronizar / actualizar com_entrega_evidencia (Órdenes Exequiales OT-...)
    const idEntrega = entrada.entregaId || entrada.pedidoId;
    if (/^[0-9a-f-]{36}$/i.test(idEntrega)) {
      const { data: ent } = await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select("*")
        .eq("ent_id", idEntrega)
        .maybeSingle();

      if (ent?.ent_id) {
        const detEnt = (ent.ent_detalle_entrega ?? {}) as Record<string, any>;
        const tarPrevia = (detEnt.tarjeta ?? {}) as Record<string, any>;
        const metaPrevia =
          tarPrevia.metadata && typeof tarPrevia.metadata === "object"
            ? { ...tarPrevia.metadata }
            : { origen: "AUTOMATICO_SISTEMA", historial_cambios: [], vistas_cliente: 0, impresiones: 0 };
        const histPrevio = Array.isArray(metaPrevia.historial_cambios)
          ? [...metaPrevia.historial_cambios]
          : [];

        const tipoResueltoEnt = entrada.tarjetaTipo || tarPrevia.tipo || "CONDOLENCIAS_PLANA";
        const esCondolEnt = tipoResueltoEnt === "CONDOLENCIAS_PLANA";
        const confEnt = esCondolEnt
          ? false
          : entrada.tarjetaConfidencial !== undefined
            ? Boolean(entrada.tarjetaConfidencial)
            : Boolean(metaPrevia.confidencial_solo_qr ?? tarPrevia.confidencial);
        const disenoEnt =
          entrada.tarjetaDiseno !== undefined
            ? entrada.tarjetaDiseno
            : tarPrevia.diseno ?? metaPrevia.diseno;

        const dedPrevia = String(tarPrevia.mensaje ?? detEnt.dedicatoria ?? "");
        const dedNueva =
          entrada.dedicatoria !== undefined ? entrada.dedicatoria.trim() : dedPrevia;
        const musNueva = esCondolEnt
          ? null
          : entrada.tarjetaMusicaUrl !== undefined
            ? entrada.tarjetaMusicaUrl?.trim() || null
            : tarPrevia.musica_url ?? null;

        if (!metaFinal && (dedNueva !== dedPrevia || musNueva !== (tarPrevia.musica_url ?? null))) {
          histPrevio.push({
            autor: autorNombre,
            rol: autorRol,
            fecha: ahoraIso,
            dedicatoria_anterior: dedPrevia,
            dedicatoria_nueva: dedNueva,
          });
        }

        const nuevaMetaEnt =
          metaFinal ?? {
            ...metaPrevia,
            confidencial_solo_qr: confEnt,
            ...(disenoEnt ? { diseno: disenoEnt } : {}),
            editado_por_staff: true,
            ultimo_editor_nombre: autorNombre,
            ultimo_editor_rol: autorRol,
            ultima_edicion_staff_en: ahoraIso,
            historial_cambios: histPrevio,
          };

        const tokenEnt = String(tokenFinal || tarPrevia.token || ent.ent_id);
        const coordNuevo =
          entrada.compradorNombre?.trim() ||
          ent.ent_coordinador_nombre ||
          detEnt.quien_solicita ||
          "Exequiales IESS";
        const fallNuevo =
          entrada.destinatarioNombre !== undefined
            ? entrada.destinatarioNombre.trim()
            : ent.ent_fallecido_destinatario || "";

        const { error: errEnt } = await db
          .schema("comun_comercio")
          .from("com_entrega_evidencia")
          .update({
            ...(entrada.clasificacionPedido
              ? { ent_clasificacion_pedido: entrada.clasificacionPedido }
              : {}),
            ...(entrada.salaServicio !== undefined
              ? { ent_sala_servicio: entrada.salaServicio || null }
              : {}),
            ...(entrada.horaEspecifica !== undefined || entrada.franjaHoraria !== undefined
              ? {
                  ent_hora_solicitada:
                    entrada.horaEspecifica || entrada.franjaHoraria || null,
                }
              : {}),
            ent_coordinador_nombre: coordNuevo,
            ent_fallecido_destinatario: fallNuevo,
            ent_descripcion_servicio:
              entrada.productoResumen?.trim() || ent.ent_descripcion_servicio,
            ent_ubicacion_nombre:
              entrada.clasificacionPedido === "EXEQUIALES"
                ? "Exequiales"
                : entrada.direccionEntrega?.trim() || ent.ent_ubicacion_nombre,
            ent_observaciones:
              entrada.observaciones !== undefined
                ? entrada.observaciones.trim() || null
                : ent.ent_observaciones,
            ...(entrada.fechaEntrega
              ? { ent_fecha_servicio: `${entrada.fechaEntrega.slice(0, 10)}T12:00:00.000Z` }
              : {}),
            ent_detalle_entrega: {
              ...detEnt,
              quien_solicita: coordNuevo,
              sala_servicio:
                entrada.salaServicio !== undefined
                  ? entrada.salaServicio || undefined
                  : detEnt.sala_servicio,
              hora_solicitada:
                entrada.horaEspecifica !== undefined
                  ? entrada.horaEspecifica || undefined
                  : detEnt.hora_solicitada,
              dedicatoria: dedNueva,
              tarjeta: {
                token: tokenEnt,
                tipo: tipoResueltoEnt,
                confidencial: confEnt,
                ...(disenoEnt ? { diseno: disenoEnt } : {}),
                mensaje: dedNueva,
                para: fallNuevo,
                de: coordNuevo,
                musica_url: musNueva,
                musica_titulo: esCondolEnt
                  ? null
                  : entrada.tarjetaMusicaTitulo !== undefined
                    ? entrada.tarjetaMusicaTitulo?.trim() || null
                    : tarPrevia.musica_titulo ?? null,
                lyrics: esCondolEnt
                  ? []
                  : entrada.tarjetaLyrics !== undefined
                    ? entrada.tarjetaLyrics
                    : tarPrevia.lyrics ?? [],
                metadata: nuevaMetaEnt,
              },
            },
            ent_actualizado_en: ahoraIso,
          })
          .eq("ent_id", ent.ent_id);

        if (!errEnt) {
          actualizadoEnBdd = true;
          tokenFinal = tokenEnt;
          metaFinal = nuevaMetaEnt;
        } else {
          ultimoErrorDb = errEnt.message;
        }
      }
    }

    if (!actualizadoEnBdd) {
      return {
        ok: false,
        error:
          ultimoErrorDb ||
          "No se pudo persistir el diseño de la tarjeta en la base de datos. Ejecuta la migración 20261119000007 en Supabase.",
      };
    }

    // 4. Sincronizar de vuelta hacia agc_conversacion.cnv_detalle_conversacion.datos_venta si el pedido nació de un chat
    if (conversacionIdSync && /^[0-9a-f-]{36}$/i.test(conversacionIdSync)) {
      try {
        const { data: convVinc } = await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_id, cnv_detalle_conversacion")
          .eq("cnv_id", conversacionIdSync)
          .maybeSingle();

        if (convVinc?.cnv_id) {
          const detCnv =
            convVinc.cnv_detalle_conversacion && typeof convVinc.cnv_detalle_conversacion === "object"
              ? { ...convVinc.cnv_detalle_conversacion }
              : {};
          const dvPrev =
            detCnv.datos_venta && typeof detCnv.datos_venta === "object"
              ? { ...detCnv.datos_venta }
              : {};
          const dvNuevo: Record<string, any> = { ...dvPrev };

          if (entrada.clasificacionPedido) {
            dvNuevo.clasificacionPedido = entrada.clasificacionPedido;
          }
          if (entrada.productoResumen !== undefined) {
            dvNuevo.producto = entrada.productoResumen.trim() || null;
          }
          if (entrada.colores !== undefined) {
            dvNuevo.preferenciasDetalle = entrada.colores.trim() || null;
          }
          if (entrada.extras !== undefined) {
            dvNuevo.extras = entrada.extras.trim() || null;
          }
          if (entrada.fechaEntrega !== undefined && entrada.fechaEntrega.trim()) {
            dvNuevo.fechaEntrega = entrada.fechaEntrega.trim().slice(0, 10);
          }
          if (entrada.franjaHoraria !== undefined) {
            dvNuevo.franjaHora = entrada.franjaHoraria
              ? normalizarFranjaHorariaTienda(entrada.franjaHoraria)
              : null;
          }
          if (entrada.horaEspecifica !== undefined) {
            dvNuevo.horaExacta = entrada.horaEspecifica ? entrada.horaEspecifica.trim() : null;
          }
          if (entrada.direccionEntrega !== undefined) {
            dvNuevo.direccionReferencia = entrada.direccionEntrega.trim() || null;
          }
          if (entrada.sectorReparto !== undefined) {
            const secLimpio = entrada.sectorReparto?.trim() || null;
            dvNuevo.sectorReparto = secLimpio;
            dvNuevo.sectorRepartoManual = Boolean(secLimpio);
          }
          if (entrada.enlaceMapa !== undefined) {
            dvNuevo.ubicacionUrl = entrada.enlaceMapa.trim() || null;
          }
          if (entrada.destinatarioNombre !== undefined || entrada.destinatarioTelefono !== undefined) {
            const nomDest = (entrada.destinatarioNombre ?? "").trim();
            const telDest = (entrada.destinatarioTelefono ?? "").trim();
            const telDig = telDest.replace(/\D/g, "");
            const yaIncluyeTel =
              telDig.length >= 7 && nomDest.replace(/\D/g, "").includes(telDig.slice(-8));
            const combinado =
              nomDest && telDest && !yaIncluyeTel
                ? `${nomDest} ${telDest}`
                : nomDest || telDest || null;
            if (combinado !== null || entrada.destinatarioNombre !== undefined) {
              dvNuevo.quienRecibe = combinado;
            }
          }
          if (entrada.compradorNombre !== undefined && entrada.compradorNombre.trim()) {
            dvNuevo.nombreCliente = entrada.compradorNombre.trim();
            if (entrada.dedicatoria !== undefined || entrada.tarjetaTipo !== undefined) {
              dvNuevo.firmaTarjeta = entrada.compradorNombre.trim();
            }
          }
          if (entrada.salaServicio !== undefined) {
            dvNuevo.salaServicio = entrada.salaServicio?.trim() || null;
          }
          if (entrada.dedicatoria !== undefined) {
            dvNuevo.dedicatoriaTarjeta = entrada.dedicatoria.trim() || null;
          }
          if (tokenFinal) {
            const tokEdSync = generarTokenEdicionTarjetaServidor(tokenFinal);
            const baseUrlSync =
              neg === "tinkay" ? "https://www.tinkay.net" : `https://${neg}-web.vercel.app`;
            dvNuevo.urlTarjetaVirtual = `${baseUrlSync}/tarjeta-editar/${encodeURIComponent(tokEdSync)}`;
          }
          if (entrada.fotoReferenciaUrl !== undefined) {
            dvNuevo.fotoReferenciaUrl = entrada.fotoReferenciaUrl.trim() || null;
          }
          if (entrada.precioProductoUsd !== undefined && Number.isFinite(Number(entrada.precioProductoUsd))) {
            dvNuevo.precioProducto = Number(entrada.precioProductoUsd);
          }
          if (entrada.precioExtrasUsd !== undefined && Number.isFinite(Number(entrada.precioExtrasUsd))) {
            dvNuevo.precioExtras = Number(entrada.precioExtrasUsd);
          }
          if (entrada.costoEnvioUsd !== undefined && Number.isFinite(Number(entrada.costoEnvioUsd))) {
            dvNuevo.costoEnvio = Number(entrada.costoEnvioUsd);
          }

          await db
            .schema("comun_agentes")
            .from("agc_conversacion")
            .update({
              cnv_detalle_conversacion: {
                ...detCnv,
                datos_venta: dvNuevo,
              },
              cnv_actualizado_en: ahoraIso,
            })
            .eq("cnv_id", convVinc.cnv_id);
        }
      } catch {
        // No bloquear la edición del pedido si falla el espejado hacia el chat
      }
    }

    revalidarRutasTienda(neg);
    const tokenEdicionFinal = tokenFinal
      ? generarTokenEdicionTarjetaServidor(tokenFinal)
      : undefined;
    if (tokenFinal) {
      try {
        revalidatePath(`/dedicatoria/${tokenFinal}`);
        if (tokenEdicionFinal) revalidatePath(`/tarjeta-editar/${tokenEdicionFinal}`);
      } catch {}
    }

    return {
      ok: true,
      tarjetaToken: tokenFinal,
      tarjetaTokenEdicion: tokenEdicionFinal,
      tarjetaConfidencial: Boolean(metaFinal?.confidencial_solo_qr),
      tarjetaMetadata: metaFinal,
      historialCambios: historialFinal,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al guardar cambios del pedido y tarjeta",
    };
  }
}

export async function registrarImpresionTarjetaAction(entrada: {
  ordenId: string;
  tipo?: string;
}): Promise<{ ok: boolean; impresiones?: number; ultimoImpresoPor?: string; error?: string }> {
  try {
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_registrar_impresion_tarjeta",
      {
        p_orden_id: entrada.ordenId,
        p_tipo: entrada.tipo ?? null,
      }
    );

    if (!error && data?.ok) {
      return {
        ok: true,
        impresiones: data.impresiones,
        ultimoImpresoPor: data.ultimoImpresoPor,
      };
    }

    // Respaldo híbrido sobre com_proforma / com_entrega_evidencia
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const db: any = crearClienteAdmin() ?? supabase;
    const impresoPor = user?.email?.split("@")[0] || "Taller";
    const ahoraIso = new Date().toISOString();

    if (/^[0-9a-f-]{36}$/i.test(entrada.ordenId)) {
      const { data: prf } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("prf_id, prf_token_aprobacion, prf_detalle_proforma")
        .eq("prf_id", entrada.ordenId)
        .maybeSingle();

      if (prf?.prf_id) {
        const det = (prf.prf_detalle_proforma ?? {}) as Record<string, any>;
        const tar = (det.tarjeta ?? {}) as Record<string, any>;
        const meta = (tar.metadata ?? {}) as Record<string, any>;
        const nuevasImp = Number(meta.impresiones ?? 0) + 1;
        await db
          .schema("comun_comercio")
          .from("com_proforma")
          .update({
            prf_detalle_proforma: {
              ...det,
              tarjeta: {
                ...tar,
                token: tar.token || prf.prf_token_aprobacion || prf.prf_id,
                tipo: entrada.tipo || tar.tipo || "DIPTICO",
                metadata: {
                  ...meta,
                  impresiones: nuevasImp,
                  ultima_impresion_en: ahoraIso,
                  ultimo_impreso_por: impresoPor,
                },
              },
            },
          })
          .eq("prf_id", prf.prf_id);

        return { ok: true, impresiones: nuevasImp, ultimoImpresoPor: impresoPor };
      }

      const { data: ent } = await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select("ent_id, ent_detalle_entrega")
        .eq("ent_id", entrada.ordenId)
        .maybeSingle();

      if (ent?.ent_id) {
        const detEnt = (ent.ent_detalle_entrega ?? {}) as Record<string, any>;
        const tar = (detEnt.tarjeta ?? {}) as Record<string, any>;
        const meta = (tar.metadata ?? {}) as Record<string, any>;
        const nuevasImp = Number(meta.impresiones ?? 0) + 1;
        await db
          .schema("comun_comercio")
          .from("com_entrega_evidencia")
          .update({
            ent_detalle_entrega: {
              ...detEnt,
              tarjeta: {
                ...tar,
                token: tar.token || ent.ent_id,
                tipo: entrada.tipo || tar.tipo || "CONDOLENCIAS_PLANA",
                metadata: {
                  ...meta,
                  impresiones: nuevasImp,
                  ultima_impresion_en: ahoraIso,
                  ultimo_impreso_por: impresoPor,
                },
              },
            },
          })
          .eq("ent_id", ent.ent_id);

        return { ok: true, impresiones: nuevasImp, ultimoImpresoPor: impresoPor };
      }
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }
    return { ok: true, impresiones: 1, ultimoImpresoPor: impresoPor };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al registrar impresión",
    };
  }
}

function esPedidoCondolenciasPorContexto(params: {
  clasificacion?: string | null;
  productoResumen?: string | null;
  ubicacion?: string | null;
  items?: unknown;
}): boolean {
  const clasif = String(params.clasificacion || "").trim().toUpperCase();
  if (
    clasif === "CONDOLENCIAS" ||
    clasif === "CONDOLENCIA" ||
    clasif === "EXEQUIALES" ||
    clasif === "FUNERARIO" ||
    clasif === "FUNEBRE" ||
    clasif === "FÚNEBRE"
  ) {
    return true;
  }
  const textoCombinado = [
    String(params.productoResumen || ""),
    String(params.ubicacion || ""),
    Array.isArray(params.items) ? JSON.stringify(params.items) : String(params.items || ""),
  ]
    .join(" ")
    .toLowerCase();

  return (
    textoCombinado.includes("condolencia") ||
    textoCombinado.includes("corona") ||
    textoCombinado.includes("fúnebre") ||
    textoCombinado.includes("funebre") ||
    textoCombinado.includes("cubre cofre") ||
    textoCombinado.includes("cubrecofre") ||
    textoCombinado.includes("trípode") ||
    textoCombinado.includes("tripode") ||
    textoCombinado.includes("sepelio") ||
    textoCombinado.includes("camposanto") ||
    textoCombinado.includes("monteolivo") ||
    textoCombinado.includes("funeraria") ||
    textoCombinado.includes("sala de velaci") ||
    textoCombinado.includes("tanatorio") ||
    textoCombinado.includes("cementerio") ||
    textoCombinado.includes("jardines del valle")
  );
}

async function verificarCondolenciasDesdePedidoDb(
  db: any,
  ordenId: string
): Promise<boolean> {
  if (!db || !ordenId) return false;
  try {
    const { data: ota } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select("ota_clasificacion_pedido, ota_producto_resumen, ota_ubicacion_entrega, ota_tarjeta_tipo")
      .eq("ota_id", ordenId)
      .maybeSingle();
    if (ota) {
      if (ota.ota_tarjeta_tipo === "CONDOLENCIAS_PLANA") return true;
      if (
        esPedidoCondolenciasPorContexto({
          clasificacion: ota.ota_clasificacion_pedido,
          productoResumen: ota.ota_producto_resumen,
          ubicacion: ota.ota_ubicacion_entrega,
        })
      ) {
        return true;
      }
    }
    const { data: prf } = await db
      .schema("comun_comercio")
      .from("com_proforma")
      .select("prf_detalle_proforma")
      .eq("prf_id", ordenId)
      .maybeSingle();
    if (prf?.prf_detalle_proforma) {
      const det = prf.prf_detalle_proforma as Record<string, any>;
      const log = (det.logistica_entrega ?? {}) as Record<string, any>;
      if (
        det.tarjeta?.tipo === "CONDOLENCIAS_PLANA" ||
        esPedidoCondolenciasPorContexto({
          clasificacion: det.clasificacion_pedido,
          productoResumen: det.producto_resumen,
          ubicacion: [log.direccion, log.referencia, log.sector].filter(Boolean).join(" "),
          items: det.items,
        })
      ) {
        return true;
      }
    }
  } catch {
    // Silencioso si no hay acceso directo; se conserva el resultado de la RPC
  }
  return false;
}

function mapearTarjetaDesdeProformaRpc(
  f: any,
  tokenFallback: string
): {
  ordenId: string;
  codigo: string;
  negocio: string;
  tokenVista: string;
  destinatario: string;
  destinatarioTelefono?: string;
  instruccionesEntrega?: string;
  envioAnonimo?: boolean;
  retiroEnLocal?: boolean;
  remitente: string;
  dedicatoria: string;
  tipo: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL";
  confidencial: boolean;
  diseno?: DisenoVisualTarjeta;
  musicaUrl?: string | null;
  musicaTitulo?: string | null;
  lyrics?: Array<{ tiempo?: number; texto: string }>;
  fechaEntrega?: string;
  franjaHoraria?: string;
  estadoTaller?: string;
  bloqueadoEdicion: boolean;
  vistas?: number;
  clienteNombre?: string | null;
  ubicacionEntrega?: string | null;
  enlaceMapa?: string | null;
  entregaConfirmadaEn?: string | null;
} {
  const det = (f.detalle ?? f.prf_detalle_proforma ?? {}) as Record<string, any>;
  const log = (det.logistica_entrega ?? {}) as Record<string, any>;
  const tar = (det.tarjeta ?? {}) as Record<string, any>;
  const meta = (tar.metadata ?? {}) as Record<string, any>;
  const items = Array.isArray(f.items)
    ? f.items
    : Array.isArray(det.items)
      ? det.items
      : [];
  const primerDed = items.find(
    (i: any) => i?.dedicatoria?.mensaje || i?.detalle?.dedicatoria?.mensaje
  );
  const dedObj = primerDed?.dedicatoria ?? primerDed?.detalle?.dedicatoria ?? null;
  const estadoPrf = String(f.estado ?? f.prf_estado ?? det.estado_taller ?? "").toUpperCase();
  const bloqueado =
    estadoPrf === "EN_RUTA" ||
    estadoPrf === "ENTREGADO" ||
    Number(meta.impresiones ?? 0) > 0;
  const clasif = String(det.clasificacion_pedido || "").toUpperCase();
  const inferidaCondolencias = esPedidoCondolenciasPorContexto({
    clasificacion: clasif,
    productoResumen: det.producto_resumen,
    ubicacion: [log.direccion, log.referencia, log.sector].filter(Boolean).join(" "),
    items,
  });
  const tipoDesdeItem =
    dedObj?.tipoTarjeta === "CONDOLENCIAS"
      ? "CONDOLENCIAS_PLANA"
      : dedObj?.tipoTarjeta === "DIGITAL"
        ? "SOLO_DIGITAL"
        : dedObj?.tipoTarjeta === "IMPRESA" || dedObj?.tipoTarjeta === "IMPRESA_Y_DIGITAL"
          ? "DIPTICO"
          : null;
  const tipoRes: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL" = inferidaCondolencias
    ? "CONDOLENCIAS_PLANA"
    : tar.tipo === "CONDOLENCIAS_PLANA" || tar.tipo === "SOLO_DIGITAL" || tar.tipo === "DIPTICO"
      ? tar.tipo
      : tipoDesdeItem || "DIPTICO";
  const esCondol = tipoRes === "CONDOLENCIAS_PLANA";
  const disenoRaw = tar.diseno ?? meta.diseno;
  const lyricsFallback =
    typeof dedObj?.lyricsTexto === "string" && dedObj.lyricsTexto.trim()
      ? dedObj.lyricsTexto
          .split(/\r?\n/)
          .map((linea: string) => linea.trim())
          .filter(Boolean)
          .map((texto: string, idx: number) => ({ tiempo: idx * 5, texto }))
      : [];

  return {
    ordenId: String(f.id ?? f.prf_id),
    codigo: String(det.codigo_orden || det.codigo_proforma || "PEDIDO"),
    negocio: String(f.negocio ?? f.prf_negocio ?? "tinkay"),
    tokenVista: String(
      tar.token || f.token_aprobacion || f.prf_token_aprobacion || f.id || f.prf_id || tokenFallback
    ),
    destinatario: String(tar.para ?? dedObj?.para ?? log.destinatario_nombre ?? ""),
    destinatarioTelefono: String(log.destinatario_telefono || ""),
    instruccionesEntrega: String(log.instrucciones_entrega || log.referencia || ""),
    envioAnonimo: Boolean(log.envio_anonimo),
    retiroEnLocal: Boolean(log.retiro_en_local),
    remitente: String(tar.de || dedObj?.de || f.cliente_nombre || f.prf_cliente_nombre || ""),
    dedicatoria: String(tar.mensaje ?? dedObj?.mensaje ?? ""),
    tipo: tipoRes,
    confidencial: esCondol ? false : Boolean(tar.confidencial ?? meta.confidencial_solo_qr),
    diseno: disenoRaw && typeof disenoRaw === "object" ? (disenoRaw as DisenoVisualTarjeta) : undefined,
    musicaUrl: esCondol ? null : tar.musica_url || tar.musicaUrl || dedObj?.musicaUrl || null,
    musicaTitulo: esCondol ? null : tar.musica_titulo || tar.musicaTitulo || dedObj?.musicaTitulo || null,
    lyrics: esCondol ? [] : Array.isArray(tar.lyrics) ? tar.lyrics : lyricsFallback,
    fechaEntrega: String(log.fecha_entrega || "").slice(0, 10),
    franjaHoraria: String(log.franja_horaria || ""),
    estadoTaller: estadoPrf,
    bloqueadoEdicion: bloqueado,
    vistas: Number(meta.vistas_cliente ?? 0),
    clienteNombre: String(f.cliente_nombre || f.prf_cliente_nombre || "").trim() || null,
    ubicacionEntrega: String(log.direccion || "").trim() || null,
    enlaceMapa: String(log.enlace_mapa || log.ubicacion_url || "").trim() || null,
    entregaConfirmadaEn:
      typeof det.confirmacion_entrega_cliente?.confirmadoEn === "string"
        ? det.confirmacion_entrega_cliente.confirmadoEn
        : null,
  };
}

export async function obtenerTarjetaPublicaAction(token: string): Promise<{
  ok: boolean;
  tarjeta?: {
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
  error?: string;
}> {
  try {
    const tokenLimpio = (token || "").trim().split("_")[0] || "";
    if (!tokenLimpio) {
      return { ok: false, error: "Token de tarjeta vacío" };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const db: any = crearClienteAdmin() ?? supabase;

    // 1. RPC universal SECURITY DEFINER (funciona sin login para anon en com_orden_taller, com_proforma y com_entrega_evidencia)
    let { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_obtener_tarjeta_publica",
      { p_token: tokenLimpio, p_sumar_vista: true }
    );

    if (error && esErrorMigracionPendiente(error.message)) {
      const res1Arg = await invocarRpcComercio(
        supabase,
        "com_fn_obtener_tarjeta_publica",
        { p_token: tokenLimpio }
      );
      data = res1Arg.data;
      error = res1Arg.error;
    }

    if (!error && data?.ok) {
      let tipoRes: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL" =
        data.tipo === "CONDOLENCIAS_PLANA" || data.tipo === "SOLO_DIGITAL"
          ? data.tipo
          : "DIPTICO";
      if (tipoRes !== "CONDOLENCIAS_PLANA" && data.ordenId) {
        const esCondolPedido = await verificarCondolenciasDesdePedidoDb(db, String(data.ordenId));
        if (esCondolPedido) tipoRes = "CONDOLENCIAS_PLANA";
      }
      const esCondol = tipoRes === "CONDOLENCIAS_PLANA";
      return {
        ok: true,
        tarjeta: {
          ordenId: data.ordenId,
          codigo: data.codigo,
          negocio: data.negocio,
          destinatario: data.destinatario,
          remitente: data.remitente,
          dedicatoria: data.dedicatoria,
          tipo: tipoRes,
          confidencial: esCondol ? false : Boolean(data.confidencial),
          diseno:
            data.diseno && typeof data.diseno === "object"
              ? (data.diseno as DisenoVisualTarjeta)
              : undefined,
          musicaUrl: esCondol ? null : data.musicaUrl,
          musicaTitulo: esCondol ? null : data.musicaTitulo,
          lyrics: esCondol ? [] : data.lyrics,
          fechaEntrega: data.fechaEntrega,
          estadoTaller: data.estadoTaller,
          bloqueadoEdicion: Boolean(data.bloqueadoEdicion),
          vistas: data.vistas,
        },
      };
    }

    // 2. Respaldo SECURITY DEFINER ya desplegado en producción (funciona sin login para anon en com_proforma)
    try {
      const resPrfRpc = await invocarRpcComercio(
        supabase,
        "com_fn_obtener_proforma_por_token",
        { p_token: tokenLimpio }
      );
      if (!resPrfRpc.error && resPrfRpc.data?.ok && resPrfRpc.data?.proforma) {
        const mapeada = mapearTarjetaDesdeProformaRpc(resPrfRpc.data.proforma, tokenLimpio);
        return { ok: true, tarjeta: mapeada };
      }
    } catch {
      // Continuar con respaldo directo
    }

    // 3. Respaldo híbrido directo sobre com_proforma y com_entrega_evidencia (si hay sesión o service_role)
    const esUuid = /^[0-9a-f-]{36}$/i.test(tokenLimpio);

    const queryPrf = db
      .schema("comun_comercio")
      .from("com_proforma")
      .select("*")
      .is("prf_eliminado_en", null);

    const { data: prf } = await (esUuid
      ? queryPrf.or(`prf_token_aprobacion.eq.${tokenLimpio},prf_id.eq.${tokenLimpio}`)
      : queryPrf.eq("prf_token_aprobacion", tokenLimpio)
    )
      .limit(1)
      .maybeSingle();

    if (prf?.prf_id) {
      const det = (prf.prf_detalle_proforma ?? {}) as Record<string, any>;
      const tar = (det.tarjeta ?? {}) as Record<string, any>;
      const meta = (tar.metadata ?? {}) as Record<string, any>;
      const nuevasVistas = Number(meta.vistas_cliente ?? 0) + 1;

      try {
        await db
          .schema("comun_comercio")
          .from("com_proforma")
          .update({
            prf_detalle_proforma: {
              ...det,
              tarjeta: {
                ...tar,
                token: tar.token || prf.prf_token_aprobacion || prf.prf_id,
                metadata: {
                  ...meta,
                  vistas_cliente: nuevasVistas,
                  ultima_vista_en: new Date().toISOString(),
                },
              },
            },
          })
          .eq("prf_id", prf.prf_id);
      } catch {}

      const mapeada = mapearTarjetaDesdeProformaRpc(prf, tokenLimpio);
      return {
        ok: true,
        tarjeta: {
          ...mapeada,
          vistas: nuevasVistas,
        },
      };
    }

    if (esUuid) {
      const { data: ent } = await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select("*")
        .eq("ent_id", tokenLimpio)
        .is("ent_eliminado_en", null)
        .maybeSingle();

      if (ent?.ent_id) {
        const detEnt = (ent.ent_detalle_entrega ?? {}) as Record<string, any>;
        const tar = (detEnt.tarjeta ?? {}) as Record<string, any>;
        const meta = (tar.metadata ?? {}) as Record<string, any>;
        const nuevasVistas = Number(meta.vistas_cliente ?? 0) + 1;
        const disenoRaw = tar.diseno ?? meta.diseno;

        try {
          await db
            .schema("comun_comercio")
            .from("com_entrega_evidencia")
            .update({
              ent_detalle_entrega: {
                ...detEnt,
                tarjeta: {
                  ...tar,
                  token: ent.ent_id,
                  metadata: {
                    ...meta,
                    vistas_cliente: nuevasVistas,
                    ultima_vista_en: new Date().toISOString(),
                  },
                },
              },
            })
            .eq("ent_id", ent.ent_id);
        } catch {}

        return {
          ok: true,
          tarjeta: {
            ordenId: String(ent.ent_id),
            codigo: String(ent.ent_codigo_ot || "OT"),
            negocio: String(ent.ent_negocio || "tinkay"),
            destinatario: String(tar.para || ent.ent_fallecido_destinatario || "En memoria"),
            remitente: String(tar.de || ent.ent_coordinador_nombre || "Condolencias"),
            dedicatoria: String(
              tar.mensaje ||
                detEnt.dedicatoria ||
                "Expresamos nuestras más sentidas condolencias."
            ),
            tipo: "CONDOLENCIAS_PLANA",
            confidencial: false,
            diseno:
              disenoRaw && typeof disenoRaw === "object"
                ? (disenoRaw as DisenoVisualTarjeta)
                : undefined,
            musicaUrl: null,
            musicaTitulo: null,
            lyrics: [],
            fechaEntrega: String(ent.ent_fecha_servicio || "").slice(0, 10),
            estadoTaller: String(ent.ent_estado || "PROGRAMADA"),
            bloqueadoEdicion: ent.ent_estado !== "PROGRAMADA",
            vistas: nuevasVistas,
          },
        };
      }
    }

    return { ok: false, error: data?.error || error?.message || "Tarjeta no encontrada" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al consultar la tarjeta",
    };
  }
}

export async function obtenerTarjetaParaEdicionAction(tokenEdicion: string): Promise<{
  ok: boolean;
  tarjeta?: TarjetaParaEdicionCliente;
  error?: string;
}> {
  const res = await obtenerTarjetaParaEdicionBase(tokenEdicion);
  if (!res.ok || !res.tarjeta) return res;
  try {
    const tokenVista = verificarTokenEdicionTarjetaServidor(tokenEdicion);
    const srv = await import("./pedido-chat-servidor");
    const limpiarDir = (v: string | null | undefined) => srv.limpiarDireccionParaCliente(v) || null;
    const baseTarjeta: TarjetaParaEdicionCliente = {
      ...res.tarjeta,
      ubicacionEntrega: limpiarDir(res.tarjeta.ubicacionEntrega),
      enlaceMapa: String(res.tarjeta.enlaceMapa || "").trim() || null,
    };
    // Orden de taller o, si el pedido aún es una reserva a futuro, su proforma.
    const pedido = tokenVista ? await srv.buscarPedidoDeTarjeta(tokenVista, res.tarjeta.ordenId) : null;
    if (!pedido) return { ...res, tarjeta: baseTarjeta };
    const base = srv.datosBasePedido(pedido);
    const ubic = await srv.obtenerUbicacionEntregaPedido(pedido).catch(() => null);
    return {
      ...res,
      tarjeta: {
        ...baseTarjeta,
        clienteNombre: base.clienteNombre || baseTarjeta.clienteNombre || null,
        ubicacionEntrega: ubic?.direccion || base.direccion || baseTarjeta.ubicacionEntrega || null,
        enlaceMapa: ubic?.enlaceMapa || base.enlaceMapa || baseTarjeta.enlaceMapa || null,
        retiroEnLocal: baseTarjeta.retiroEnLocal ?? base.retiroEnLocal,
        entregaConfirmadaEn: srv.confirmacionEntregaPedido(pedido) || baseTarjeta.entregaConfirmadaEn || null,
      },
    };
  } catch {
    return res;
  }
}

export interface TarjetaParaEdicionCliente {
    ordenId: string;
    codigo: string;
    negocio: string;
    tokenVista: string;
    destinatario: string;
    destinatarioTelefono?: string;
    instruccionesEntrega?: string;
    envioAnonimo?: boolean;
    retiroEnLocal?: boolean;
    remitente: string;
    dedicatoria: string;
    tipo: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL";
    confidencial: boolean;
    diseno?: DisenoVisualTarjeta;
    musicaUrl?: string | null;
    musicaTitulo?: string | null;
    lyrics?: Array<{ tiempo?: number; texto: string }>;
    fechaEntrega?: string;
    franjaHoraria?: string;
    bloqueadoEdicion: boolean;
    clienteNombre?: string | null;
    ubicacionEntrega?: string | null;
    enlaceMapa?: string | null;
    entregaConfirmadaEn?: string | null;
}

async function obtenerTarjetaParaEdicionBase(tokenEdicion: string): Promise<{
  ok: boolean;
  tarjeta?: {
    ordenId: string;
    codigo: string;
    negocio: string;
    tokenVista: string;
    destinatario: string;
    destinatarioTelefono?: string;
    instruccionesEntrega?: string;
    envioAnonimo?: boolean;
    retiroEnLocal?: boolean;
    remitente: string;
    dedicatoria: string;
    tipo: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL";
    confidencial: boolean;
    diseno?: DisenoVisualTarjeta;
    musicaUrl?: string | null;
    musicaTitulo?: string | null;
    lyrics?: Array<{ tiempo?: number; texto: string }>;
    fechaEntrega?: string;
    franjaHoraria?: string;
    bloqueadoEdicion: boolean;
    clienteNombre?: string | null;
    ubicacionEntrega?: string | null;
    enlaceMapa?: string | null;
    entregaConfirmadaEn?: string | null;
  };
  error?: string;
}> {
  try {
    const tokenVista = verificarTokenEdicionTarjetaServidor(tokenEdicion);
    if (!tokenVista) {
      return {
        ok: false,
        error:
          "Este enlace no corresponde a un link válido de edición. Usa el enlace exclusivo de edición compartido con tu pedido.",
      };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const db: any = crearClienteAdmin() ?? supabase;

    // 1. RPC universal SECURITY DEFINER sin sumar vista (funciona sin login para anon)
    let { data: dataPub, error: errPub } = await invocarRpcComercio(
      supabase,
      "com_fn_obtener_tarjeta_publica",
      { p_token: tokenVista, p_sumar_vista: false }
    );
    if (errPub && esErrorMigracionPendiente(errPub.message)) {
      const res1Arg = await invocarRpcComercio(
        supabase,
        "com_fn_obtener_tarjeta_publica",
        { p_token: tokenVista }
      );
      dataPub = res1Arg.data;
      errPub = res1Arg.error;
    }

    if (!errPub && dataPub?.ok) {
      let tipoRes: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL" =
        dataPub.tipo === "CONDOLENCIAS_PLANA" || dataPub.tipo === "SOLO_DIGITAL"
          ? dataPub.tipo
          : "DIPTICO";
      if (tipoRes !== "CONDOLENCIAS_PLANA" && dataPub.ordenId) {
        const esCondolPedido = await verificarCondolenciasDesdePedidoDb(db, String(dataPub.ordenId));
        if (esCondolPedido) tipoRes = "CONDOLENCIAS_PLANA";
      }
      const esCondol = tipoRes === "CONDOLENCIAS_PLANA";
      let franjaHorariaRes = String(dataPub.franjaHoraria || "");
      let destinatarioTelefonoRes = String(dataPub.destinatarioTelefono || "");
      let instruccionesEntregaRes = String(dataPub.instruccionesEntrega || "");
      let envioAnonimoRes = Boolean(dataPub.envioAnonimo);
      let retiroEnLocalRes = Boolean(dataPub.retiroEnLocal);

      // Si el RPC remoto aún no incluye los campos logísticos extendidos, enriquecer desde proforma
      if (dataPub.envioAnonimo === undefined || !franjaHorariaRes) {
        try {
          const resPrfExtra = await invocarRpcComercio(
            supabase,
            "com_fn_obtener_proforma_por_token",
            { p_token: tokenVista }
          );
          if (!resPrfExtra.error && resPrfExtra.data?.ok && resPrfExtra.data?.proforma) {
            const extra = mapearTarjetaDesdeProformaRpc(resPrfExtra.data.proforma, tokenVista);
            if (!franjaHorariaRes && extra.franjaHoraria) franjaHorariaRes = extra.franjaHoraria;
            if (!destinatarioTelefonoRes && extra.destinatarioTelefono) {
              destinatarioTelefonoRes = extra.destinatarioTelefono;
            }
            if (!instruccionesEntregaRes && extra.instruccionesEntrega) {
              instruccionesEntregaRes = extra.instruccionesEntrega;
            }
            if (dataPub.envioAnonimo === undefined) {
              envioAnonimoRes = Boolean(extra.envioAnonimo);
            }
            if (dataPub.retiroEnLocal === undefined) {
              retiroEnLocalRes = Boolean(extra.retiroEnLocal);
            }
          }
        } catch {
          // Continuar con valores base
        }
      }

      return {
        ok: true,
        tarjeta: {
          ordenId: String(dataPub.ordenId),
          codigo: String(dataPub.codigo || "PEDIDO"),
          negocio: String(dataPub.negocio || "tinkay"),
          tokenVista: String(dataPub.tokenVista || tokenVista),
          destinatario: String(dataPub.destinatario || ""),
          destinatarioTelefono: destinatarioTelefonoRes,
          instruccionesEntrega: instruccionesEntregaRes,
          envioAnonimo: envioAnonimoRes,
          retiroEnLocal: retiroEnLocalRes,
          remitente: String(dataPub.remitente || ""),
          dedicatoria: String(dataPub.dedicatoria || ""),
          tipo: tipoRes,
          confidencial: esCondol ? false : Boolean(dataPub.confidencial),
          diseno:
            dataPub.diseno && typeof dataPub.diseno === "object"
              ? (dataPub.diseno as DisenoVisualTarjeta)
              : undefined,
          musicaUrl: esCondol ? null : dataPub.musicaUrl || null,
          musicaTitulo: esCondol ? null : dataPub.musicaTitulo || null,
          lyrics: esCondol ? [] : Array.isArray(dataPub.lyrics) ? dataPub.lyrics : [],
          fechaEntrega: String(dataPub.fechaEntrega || "").slice(0, 10),
          franjaHoraria: franjaHorariaRes,
          bloqueadoEdicion: Boolean(dataPub.bloqueadoEdicion),
          clienteNombre: dataPub.clienteNombre ? String(dataPub.clienteNombre) : null,
          ubicacionEntrega: dataPub.ubicacionEntrega ? String(dataPub.ubicacionEntrega) : null,
          enlaceMapa: dataPub.enlaceMapa ? String(dataPub.enlaceMapa) : null,
          entregaConfirmadaEn: dataPub.entregaConfirmadaEn
            ? String(dataPub.entregaConfirmadaEn)
            : null,
        },
      };
    }

    // 2. Respaldo SECURITY DEFINER ya desplegado en producción para com_proforma sin login
    try {
      const resPrfRpc = await invocarRpcComercio(
        supabase,
        "com_fn_obtener_proforma_por_token",
        { p_token: tokenVista }
      );
      if (!resPrfRpc.error && resPrfRpc.data?.ok && resPrfRpc.data?.proforma) {
        const mapeada = mapearTarjetaDesdeProformaRpc(resPrfRpc.data.proforma, tokenVista);
        return { ok: true, tarjeta: mapeada };
      }
    } catch {}

    // 3. Respaldo directo (si hay sesión iniciada o service_role)
    try {
      const { data: ota } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("*")
        .eq("ota_tarjeta_token", tokenVista)
        .is("ota_eliminado_en", null)
        .limit(1)
        .maybeSingle();

      if (ota?.ota_id) {
        const meta = (ota.ota_tarjeta_metadata ?? {}) as Record<string, any>;
        const est = String(ota.ota_estado_taller || "").toUpperCase();
        const bloqueado =
          ["EN_PREPARACION", "LISTO_ENTREGA", "ENTREGADO"].includes(est) ||
          Number(meta.impresiones ?? 0) > 0;
        const inferidaCondolOta = esPedidoCondolenciasPorContexto({
          clasificacion: ota.ota_clasificacion_pedido,
          productoResumen: ota.ota_producto_resumen,
          ubicacion: ota.ota_ubicacion_entrega,
        });
        const tipoRes: "DIPTICO" | "CONDOLENCIAS_PLANA" | "SOLO_DIGITAL" = inferidaCondolOta
          ? "CONDOLENCIAS_PLANA"
          : ota.ota_tarjeta_tipo === "CONDOLENCIAS_PLANA" ||
              ota.ota_tarjeta_tipo === "SOLO_DIGITAL"
            ? ota.ota_tarjeta_tipo
            : "DIPTICO";
        const esCondol = tipoRes === "CONDOLENCIAS_PLANA";

        const detOta = (ota.ota_detalle_orden ?? {}) as Record<string, any>;
        return {
          ok: true,
          tarjeta: {
            ordenId: String(ota.ota_id),
            codigo: String(ota.ota_codigo || "PEDIDO"),
            negocio: String(ota.ota_negocio || "tinkay"),
            tokenVista,
            destinatario: String(ota.ota_destinatario_fallecido || ""),
            destinatarioTelefono: String(detOta.destinatario_telefono || ""),
            instruccionesEntrega: String(detOta.instrucciones_entrega || ota.ota_observaciones || ""),
            envioAnonimo: Boolean(detOta.envio_anonimo),
            retiroEnLocal: Boolean(ota.ota_retiro_en_local),
            remitente: String(ota.ota_cliente_solicita || ""),
            dedicatoria: String(ota.ota_dedicatoria || ""),
            tipo: tipoRes,
            confidencial: esCondol ? false : Boolean(meta.confidencial_solo_qr),
            diseno:
              meta.diseno && typeof meta.diseno === "object"
                ? (meta.diseno as DisenoVisualTarjeta)
                : undefined,
            musicaUrl: esCondol ? null : ota.ota_tarjeta_musica_url || null,
            musicaTitulo: esCondol ? null : ota.ota_tarjeta_musica_titulo || null,
            lyrics: esCondol
              ? []
              : Array.isArray(ota.ota_tarjeta_lyrics)
                ? ota.ota_tarjeta_lyrics
                : [],
            fechaEntrega: String(ota.ota_fecha_entrega || "").slice(0, 10),
            franjaHoraria: String(ota.ota_franja_horaria || ""),
            bloqueadoEdicion: bloqueado,
          },
        };
      }
    } catch {}

    const esUuid = /^[0-9a-f-]{36}$/i.test(tokenVista);
    const queryPrf = db
      .schema("comun_comercio")
      .from("com_proforma")
      .select("*")
      .is("prf_eliminado_en", null);

    const { data: prf } = await (esUuid
      ? queryPrf.or(`prf_token_aprobacion.eq.${tokenVista},prf_id.eq.${tokenVista}`)
      : queryPrf.eq("prf_token_aprobacion", tokenVista)
    )
      .limit(1)
      .maybeSingle();

    if (prf?.prf_id) {
      const mapeada = mapearTarjetaDesdeProformaRpc(prf, tokenVista);
      return { ok: true, tarjeta: mapeada };
    }

    if (esUuid) {
      const { data: ent } = await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select("*")
        .eq("ent_id", tokenVista)
        .is("ent_eliminado_en", null)
        .maybeSingle();

      if (ent?.ent_id) {
        const detEnt = (ent.ent_detalle_entrega ?? {}) as Record<string, any>;
        const tar = (detEnt.tarjeta ?? {}) as Record<string, any>;
        const meta = (tar.metadata ?? {}) as Record<string, any>;
        const disenoRaw = tar.diseno ?? meta.diseno;

        return {
          ok: true,
          tarjeta: {
            ordenId: String(ent.ent_id),
            codigo: String(ent.ent_codigo_ot || "OT"),
            negocio: String(ent.ent_negocio || "tinkay"),
            tokenVista,
            destinatario: String(tar.para || ent.ent_fallecido_destinatario || ""),
            remitente: String(tar.de || ent.ent_coordinador_nombre || ""),
            dedicatoria: String(tar.mensaje || detEnt.dedicatoria || ""),
            tipo: "CONDOLENCIAS_PLANA",
            confidencial: false,
            diseno:
              disenoRaw && typeof disenoRaw === "object"
                ? (disenoRaw as DisenoVisualTarjeta)
                : undefined,
            musicaUrl: null,
            musicaTitulo: null,
            lyrics: [],
            fechaEntrega: String(ent.ent_fecha_servicio || "").slice(0, 10),
            bloqueadoEdicion: ent.ent_estado !== "PROGRAMADA",
          },
        };
      }
    }

    return { ok: false, error: "No se encontró el pedido asociado a esta tarjeta." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al cargar la tarjeta para edición",
    };
  }
}

export async function editarTarjetaClienteAction(entrada: {
  token: string;
  dedicatoria: string;
  para?: string;
  de?: string;
  confidencial?: boolean;
  diseno?: DisenoVisualTarjeta;
  musicaUrl?: string | null;
  musicaTitulo?: string | null;
  lyrics?: Array<{ tiempo?: number; texto: string }>;
}): Promise<{ ok: boolean; error?: string; mensaje?: string }> {
  try {
    const tokenVista = verificarTokenEdicionTarjetaServidor(entrada.token);
    if (!tokenVista) {
      return {
        ok: false,
        error: "Enlace sin permisos de edición. Solicita el enlace de edición de tu pedido.",
      };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const db: any = crearClienteAdmin() ?? supabase;

    // 1. RPC SECURITY DEFINER (funciona sin login para anon tras validar firma HMAC de tokenEdicion)
    const { data: resRpcEdit, error: errRpcEdit } = await invocarRpcComercio(
      supabase,
      "com_fn_editar_tarjeta_publica",
      {
        p_token: tokenVista,
        p_payload: {
          dedicatoria: entrada.dedicatoria.trim(),
          para: entrada.para?.trim(),
          de: entrada.de?.trim(),
          confidencial: Boolean(entrada.confidencial),
          diseno: entrada.diseno ?? null,
          musicaUrl: entrada.musicaUrl ?? null,
          musicaTitulo: entrada.musicaTitulo ?? null,
          lyrics: entrada.lyrics ?? [],
        },
      }
    );

    const sincronizarTarjetaEditadaHaciaChat = async (
      tokVista: string,
      tokEdicion: string,
      datosTarjeta: { dedicatoria: string; para?: string; de?: string }
    ) => {
      try {
        let convIdSync: string | null = null;
        let negocioSync = "tinkay";
        const { data: otaRef } = await db
          .schema("comun_comercio")
          .from("com_orden_taller")
          .select("ota_conversacion_id, ota_proforma_id, ota_negocio")
          .eq("ota_tarjeta_token", tokVista)
          .is("ota_eliminado_en", null)
          .limit(1)
          .maybeSingle();

        if (otaRef) {
          if (otaRef.ota_negocio) negocioSync = String(otaRef.ota_negocio);
          if (otaRef.ota_conversacion_id) convIdSync = String(otaRef.ota_conversacion_id);
          if (!convIdSync && otaRef.ota_proforma_id) {
            const { data: prfRef } = await db
              .schema("comun_comercio")
              .from("com_proforma")
              .select("prf_detalle_proforma")
              .eq("prf_id", otaRef.ota_proforma_id)
              .maybeSingle();
            const cId = (prfRef?.prf_detalle_proforma as any)?.conversacion_id;
            if (cId) convIdSync = String(cId);
          }
        } else {
          const { data: prfRef } = await db
            .schema("comun_comercio")
            .from("com_proforma")
            .select("prf_negocio, prf_detalle_proforma")
            .eq("prf_token_aprobacion", tokVista)
            .is("prf_eliminado_en", null)
            .limit(1)
            .maybeSingle();
          if (prfRef) {
            if (prfRef.prf_negocio) negocioSync = String(prfRef.prf_negocio);
            const cId = (prfRef.prf_detalle_proforma as any)?.conversacion_id;
            if (cId) convIdSync = String(cId);
          }
        }

        if (!convIdSync || !/^[0-9a-f-]{36}$/i.test(convIdSync)) return;
        const { data: convRow } = await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_id, cnv_detalle_conversacion")
          .eq("cnv_id", convIdSync)
          .maybeSingle();
        if (!convRow?.cnv_id) return;

        const detCnv =
          convRow.cnv_detalle_conversacion && typeof convRow.cnv_detalle_conversacion === "object"
            ? { ...convRow.cnv_detalle_conversacion }
            : {};
        const dvPrev =
          detCnv.datos_venta && typeof detCnv.datos_venta === "object"
            ? { ...detCnv.datos_venta }
            : {};
        const baseUrl =
          negocioSync === "tinkay" ? "https://www.tinkay.net" : `https://${negocioSync}-web.vercel.app`;
        const dvAct: Record<string, any> = {
          ...dvPrev,
          dedicatoriaTarjeta: datosTarjeta.dedicatoria.trim() || null,
          urlTarjetaVirtual: `${baseUrl}/tarjeta-editar/${encodeURIComponent(tokEdicion)}`,
        };
        if (datosTarjeta.de !== undefined && datosTarjeta.de.trim()) {
          dvAct.firmaTarjeta = datosTarjeta.de.trim();
        }
        if (datosTarjeta.para !== undefined && datosTarjeta.para.trim()) {
          dvAct.quienRecibe = datosTarjeta.para.trim();
        }

        await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .update({
            cnv_detalle_conversacion: {
              ...detCnv,
              datos_venta: dvAct,
            },
            cnv_actualizado_en: new Date().toISOString(),
          })
          .eq("cnv_id", convRow.cnv_id);
      } catch {
        // No bloquear el guardado del cliente si falla el espejado al chat
      }
    };

    if (!errRpcEdit && resRpcEdit?.ok) {
      await sincronizarTarjetaEditadaHaciaChat(tokenVista, entrada.token, {
        dedicatoria: entrada.dedicatoria,
        para: entrada.para,
        de: entrada.de,
      });
      try {
        revalidatePath(`/dedicatoria/${tokenVista}`);
        revalidatePath(`/tarjeta-editar/${entrada.token}`);
      } catch {}
      try {
        const infoTarj = await obtenerTarjetaPublicaAction(tokenVista);
        const negNotif = infoTarj.ok && infoTarj.tarjeta?.negocio ? infoTarj.tarjeta.negocio : "tinkay";
        const codNotif = infoTarj.ok && infoTarj.tarjeta?.codigo ? infoTarj.tarjeta.codigo : "PEDIDO";
        await notificarPersonalTallerODespacho({
          negocio: negNotif,
          titulo: `✏️ Cliente modificó tarjeta (${codNotif})`,
          contenidoHtml: `<p>El cliente actualizó el diseño/mensaje de la tarjeta del pedido <strong>${codNotif}</strong>. Revisa la tarjeta antes de imprimir y evita sobreescribir sus cambios.</p>`,
          urlAccion: "/panel/pedidos",
          roles: ["SUPERADMIN", "ADMINISTRADOR", "OPERADOR", "VENTAS", "TALLER"],
          claveReferencia: `tarjeta-cliente-${tokenVista}-${Date.now()}`,
        });
      } catch {}
      return {
        ok: true,
        mensaje: String(resRpcEdit.mensaje || "Tarjeta actualizada correctamente."),
      };
    }

    if (!errRpcEdit && resRpcEdit && resRpcEdit.ok === false && resRpcEdit.bloqueado) {
      return {
        ok: false,
        error: String(
          resRpcEdit.error ||
            "Tu tarjeta ya fue impresa en taller y no admite más modificaciones."
        ),
      };
    }

    const ahoraIso = new Date().toISOString();
    let actualizadoAlguno = false;

    // 2. Respaldo si la migración 000009 aún no ha corrido en Supabase remoto
    try {
      const { data: ota } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("*")
        .eq("ota_tarjeta_token", tokenVista)
        .is("ota_eliminado_en", null)
        .limit(1)
        .maybeSingle();

      if (ota?.ota_id) {
        const meta = (ota.ota_tarjeta_metadata ?? {}) as Record<string, any>;
        const est = String(ota.ota_estado_taller || "").toUpperCase();
        if (
          ["EN_PREPARACION", "LISTO_ENTREGA", "ENTREGADO"].includes(est) ||
          Number(meta.impresiones ?? 0) > 0
        ) {
          return {
            ok: false,
            error:
              "Tu tarjeta ya fue impresa o está en preparación en el taller y no puede modificarse.",
          };
        }

        const esCondol = ota.ota_tarjeta_tipo === "CONDOLENCIAS_PLANA";
        const hist = Array.isArray(meta.historial_cambios) ? [...meta.historial_cambios] : [];
        hist.push({
          autor: "Cliente / Diseñador (Web)",
          rol: "CLIENTE",
          fecha: ahoraIso,
          dedicatoria_anterior: ota.ota_dedicatoria || "",
          dedicatoria_nueva: entrada.dedicatoria.trim(),
          musica_url_nueva: esCondol ? null : entrada.musicaUrl || null,
        });

        const nuevaMeta = {
          ...meta,
          confidencial_solo_qr: esCondol
            ? false
            : entrada.confidencial !== undefined
              ? Boolean(entrada.confidencial)
              : Boolean(meta.confidencial_solo_qr),
          ...(entrada.diseno ? { diseno: entrada.diseno } : {}),
          editado_por_cliente: true,
          ultima_edicion_cliente_en: ahoraIso,
          historial_cambios: hist,
        };

        await db
          .schema("comun_comercio")
          .from("com_orden_taller")
          .update({
            ota_dedicatoria: entrada.dedicatoria.trim(),
            ...(entrada.para !== undefined
              ? { ota_destinatario_fallecido: entrada.para.trim() }
              : {}),
            ...(entrada.de !== undefined && entrada.de.trim()
              ? { ota_cliente_solicita: entrada.de.trim() }
              : {}),
            ota_tarjeta_musica_url: esCondol ? null : entrada.musicaUrl ?? null,
            ota_tarjeta_musica_titulo: esCondol ? null : entrada.musicaTitulo ?? null,
            ota_tarjeta_lyrics: esCondol ? [] : entrada.lyrics ?? [],
            ota_tarjeta_metadata: nuevaMeta,
            ota_actualizado_en: ahoraIso,
          })
          .eq("ota_id", ota.ota_id);

        actualizadoAlguno = true;
      }
    } catch {}

    const esUuid = /^[0-9a-f-]{36}$/i.test(tokenVista);
    const queryPrf = db
      .schema("comun_comercio")
      .from("com_proforma")
      .select("*")
      .is("prf_eliminado_en", null);

    const { data: prf } = await (esUuid
      ? queryPrf.or(`prf_token_aprobacion.eq.${tokenVista},prf_id.eq.${tokenVista}`)
      : queryPrf.eq("prf_token_aprobacion", tokenVista)
    )
      .limit(1)
      .maybeSingle();

    if (prf?.prf_id) {
      const det = (prf.prf_detalle_proforma ?? {}) as Record<string, any>;
      const tar = (det.tarjeta ?? {}) as Record<string, any>;
      const meta = (tar.metadata ?? {}) as Record<string, any>;
      const estadoPrf = String(prf.prf_estado || "").toUpperCase();

      if (
        !actualizadoAlguno &&
        (estadoPrf === "EN_RUTA" ||
          estadoPrf === "ENTREGADO" ||
          Number(meta.impresiones ?? 0) > 0)
      ) {
        return {
          ok: false,
          error:
            "Tu tarjeta ya fue impresa en nuestro taller y no es posible realizar más cambios.",
        };
      }

      const esCondol = tar.tipo === "CONDOLENCIAS_PLANA";
      const confNuevo = esCondol
        ? false
        : entrada.confidencial !== undefined
          ? Boolean(entrada.confidencial)
          : Boolean(tar.confidencial ?? meta.confidencial_solo_qr);

      const hist = Array.isArray(meta.historial_cambios) ? [...meta.historial_cambios] : [];
      hist.push({
        autor: "Cliente / Diseñador (Web)",
        rol: "CLIENTE",
        fecha: ahoraIso,
        dedicatoria_anterior: tar.mensaje || "",
        dedicatoria_nueva: entrada.dedicatoria.trim(),
        musica_url_nueva: esCondol ? null : entrada.musicaUrl || null,
      });

      const paraNuevo =
        entrada.para !== undefined ? entrada.para.trim() : String(tar.para || "");
      const deNuevo =
        entrada.de !== undefined && entrada.de.trim()
          ? entrada.de.trim()
          : String(tar.de || prf.prf_cliente_nombre || "");

      const itemsPrev = Array.isArray(det.items) ? [...det.items] : [];
      const itemsAct = itemsPrev.map((it: any, idx: number) =>
        idx === 0
          ? {
              ...it,
              dedicatoria: {
                para: paraNuevo || it.dedicatoria?.para || "",
                de: deNuevo || it.dedicatoria?.de || "",
                mensaje: entrada.dedicatoria.trim(),
              },
            }
          : it
      );

      const disenoFinal = entrada.diseno ?? tar.diseno ?? meta.diseno;

      const { error: errUpd } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .update({
          prf_detalle_proforma: {
            ...det,
            items: itemsAct,
            tarjeta: {
              ...tar,
              token: tar.token || prf.prf_token_aprobacion || prf.prf_id,
              para: paraNuevo,
              de: deNuevo,
              confidencial: confNuevo,
              ...(disenoFinal ? { diseno: disenoFinal } : {}),
              mensaje: entrada.dedicatoria.trim(),
              musica_url: esCondol ? null : entrada.musicaUrl ?? tar.musica_url ?? null,
              musica_titulo: esCondol ? null : entrada.musicaTitulo ?? tar.musica_titulo ?? null,
              lyrics: esCondol ? [] : entrada.lyrics ?? tar.lyrics ?? [],
              metadata: {
                ...meta,
                confidencial_solo_qr: confNuevo,
                ...(disenoFinal ? { diseno: disenoFinal } : {}),
                editado_por_cliente: true,
                ultima_edicion_cliente_en: ahoraIso,
                historial_cambios: hist,
              },
            },
          },
          prf_actualizado_en: ahoraIso,
        })
        .eq("prf_id", prf.prf_id);

      if (errUpd) return { ok: false, error: errUpd.message };
      revalidarRutasTienda(String(prf.prf_negocio || "tinkay"));
      actualizadoAlguno = true;
    }

    if (esUuid && !actualizadoAlguno) {
      const { data: ent } = await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select("*")
        .eq("ent_id", tokenVista)
        .is("ent_eliminado_en", null)
        .maybeSingle();

      if (ent?.ent_id) {
        if (ent.ent_estado !== "PROGRAMADA") {
          return {
            ok: false,
            error: "La entrega ya fue ejecutada y la tarjeta no admite más cambios.",
          };
        }
        const detEnt = (ent.ent_detalle_entrega ?? {}) as Record<string, any>;
        const tar = (detEnt.tarjeta ?? {}) as Record<string, any>;
        const meta = (tar.metadata ?? {}) as Record<string, any>;
        const disenoFinal = entrada.diseno ?? tar.diseno ?? meta.diseno;
        const hist = Array.isArray(meta.historial_cambios) ? [...meta.historial_cambios] : [];
        hist.push({
          autor: "Cliente / Diseñador (Web)",
          rol: "CLIENTE",
          fecha: ahoraIso,
          dedicatoria_anterior: tar.mensaje || "",
          dedicatoria_nueva: entrada.dedicatoria.trim(),
        });

        await db
          .schema("comun_comercio")
          .from("com_entrega_evidencia")
          .update({
            ent_detalle_entrega: {
              ...detEnt,
              dedicatoria: entrada.dedicatoria.trim(),
              tarjeta: {
                ...tar,
                token: ent.ent_id,
                tipo: "CONDOLENCIAS_PLANA",
                confidencial: false,
                ...(disenoFinal ? { diseno: disenoFinal } : {}),
                mensaje: entrada.dedicatoria.trim(),
                para:
                  entrada.para !== undefined
                    ? entrada.para.trim()
                    : String(tar.para || ent.ent_fallecido_destinatario || ""),
                de:
                  entrada.de !== undefined
                    ? entrada.de.trim()
                    : String(tar.de || ent.ent_coordinador_nombre || ""),
                musica_url: null,
                musica_titulo: null,
                lyrics: [],
                metadata: {
                  ...meta,
                  confidencial_solo_qr: false,
                  ...(disenoFinal ? { diseno: disenoFinal } : {}),
                  editado_por_cliente: true,
                  ultima_edicion_cliente_en: ahoraIso,
                  historial_cambios: hist,
                },
              },
            },
            ent_actualizado_en: ahoraIso,
          })
          .eq("ent_id", ent.ent_id);

        actualizadoAlguno = true;
      }
    }

    if (!actualizadoAlguno) {
      return {
        ok: false,
        error:
          "No se pudo guardar los cambios en este momento. Verifica que la migración de tarjetas esté aplicada en Supabase.",
      };
    }

    await sincronizarTarjetaEditadaHaciaChat(tokenVista, entrada.token, {
      dedicatoria: entrada.dedicatoria,
      para: entrada.para,
      de: entrada.de,
    });

    try {
      revalidatePath(`/dedicatoria/${tokenVista}`);
      revalidatePath(`/tarjeta-editar/${entrada.token}`);
    } catch {}

    try {
      const infoTarj = await obtenerTarjetaPublicaAction(tokenVista);
      const negNotif = infoTarj.ok && infoTarj.tarjeta?.negocio ? infoTarj.tarjeta.negocio : "tinkay";
      const codNotif = infoTarj.ok && infoTarj.tarjeta?.codigo ? infoTarj.tarjeta.codigo : "PEDIDO";
      await notificarPersonalTallerODespacho({
        negocio: negNotif,
        titulo: `✏️ Cliente modificó tarjeta (${codNotif})`,
        contenidoHtml: `<p>El cliente actualizó el diseño/mensaje de la tarjeta del pedido <strong>${codNotif}</strong>. Revisa la tarjeta antes de imprimir y evita sobreescribir sus cambios.</p>`,
        urlAccion: "/panel/pedidos",
        roles: ["SUPERADMIN", "ADMINISTRADOR", "OPERADOR", "VENTAS", "TALLER"],
        claveReferencia: `tarjeta-cliente-${tokenVista}-${Date.now()}`,
      });
    } catch {}

    return { ok: true, mensaje: "Tarjeta actualizada correctamente." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al actualizar la tarjeta",
    };
  }
}

/**
 * Actualiza los datos post-pago de entrega (fecha y rango horario configurados),
 * los datos de quien recibe (nombre, contacto e instrucciones adicionales) y la
 * preferencia de anonimato del remitente — sin alterar jamás la fecha de creación
 * de la orden (`prf_creado_en` / `ota_fecha_pedido`).
 */
export async function actualizarDatosEntregaPostPagoAction(entrada: {
  tokenEdicion: string;
  negocio?: string;
  fechaEntrega?: string;
  franjaHoraria?: string;
  destinatarioNombre?: string;
  destinatarioTelefono?: string;
  instruccionesEntrega?: string;
  envioAnonimo?: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  mensaje?: string;
  fechaNormalizada?: string;
  franjaNormalizada?: string;
  fechaSugerida?: string;
  franjaSugerida?: string;
}> {
  try {
    const tokenVista = verificarTokenEdicionTarjetaServidor(entrada.tokenEdicion);
    if (!tokenVista) {
      return {
        ok: false,
        error: "Enlace sin permisos de edición. Abre el enlace exclusivo de tu pedido.",
      };
    }

    const negNorm = normalizarNegocio(entrada.negocio || "tinkay");
    const { obtenerConfiguracionLogisticaAction } = await import("./acciones-logistica");
    const { validarFechaYHorarioEntrega } = await import("./logistica");

    let fechaFinal: string | undefined;
    let franjaFinal: string | undefined;

    if (entrada.fechaEntrega !== undefined && entrada.fechaEntrega.trim() !== "") {
      const configLog = await obtenerConfiguracionLogisticaAction(negNorm);
      const val = validarFechaYHorarioEntrega(
        configLog,
        entrada.fechaEntrega,
        entrada.franjaHoraria
      );
      if (!val.valida) {
        return {
          ok: false,
          error: val.motivo || "La fecha o rango horario de entrega no es válido.",
          fechaSugerida: val.fechaSugerida,
          franjaSugerida: val.franjaSugerida,
        };
      }
      fechaFinal = val.fechaNormalizada;
      franjaFinal = val.franjaNormalizada;
    } else if (entrada.franjaHoraria !== undefined && entrada.franjaHoraria.trim() !== "") {
      franjaFinal = entrada.franjaHoraria.trim();
    }

    const destNombre = entrada.destinatarioNombre?.trim();
    const destTelefono = entrada.destinatarioTelefono?.trim();
    const instrucciones = entrada.instruccionesEntrega?.trim();
    const tieneAnon = typeof entrada.envioAnonimo === "boolean";
    const envioAnonimo = Boolean(entrada.envioAnonimo);

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const db: any = crearClienteAdmin() ?? supabase;

    // 1. Vía principal: RPC SECURITY DEFINER (funciona para compradores invitados y autenticados)
    const { data: resRpc, error: errRpc } = await invocarRpcComercio(
      supabase,
      "com_fn_actualizar_entrega_post_pago_publica",
      {
        p_token: tokenVista,
        p_payload: {
          ...(fechaFinal ? { fechaEntrega: fechaFinal } : {}),
          ...(franjaFinal ? { franjaHoraria: franjaFinal } : {}),
          ...(destNombre !== undefined ? { destinatarioNombre: destNombre } : {}),
          ...(destTelefono !== undefined ? { destinatarioTelefono: destTelefono } : {}),
          ...(instrucciones !== undefined ? { instruccionesEntrega: instrucciones } : {}),
          ...(tieneAnon ? { envioAnonimo } : {}),
        },
      }
    );

    if (!errRpc && resRpc?.ok) {
      const codNotif = String(resRpc.codigo || "PEDIDO");
      const negNotif = String(resRpc.negocio || negNorm);
      try {
        revalidatePath(`/pedido/${tokenVista}`);
        revalidatePath(`/tarjeta-editar/${entrada.tokenEdicion}`);
        revalidarRutasTienda(negNotif);
      } catch {}
      try {
        const notaAnon = tieneAnon
          ? envioAnonimo
            ? " · <strong>ENVÍO ANÓNIMO (NO revelar remitente)</strong>"
            : " · Remitente visible si preguntan"
          : "";
        await notificarPersonalTallerODespacho({
          negocio: negNotif,
          titulo: `📅 Cliente actualizó entrega (${codNotif})`,
          contenidoHtml: `<p>El cliente confirmó/actualizó los datos de entrega del pedido <strong>${codNotif}</strong>${
            fechaFinal ? ` · Entrega: <strong>${fechaFinal}${franjaFinal ? ` (${franjaFinal})` : ""}</strong>` : ""
          }${destNombre ? ` · Recibe: <strong>${destNombre}</strong>` : ""}${notaAnon}.</p>`,
          urlAccion: "/panel/pedidos",
          roles: ["SUPERADMIN", "ADMINISTRADOR", "OPERADOR", "VENTAS", "TALLER", "DELIVERY"],
          claveReferencia: `entrega-cliente-${tokenVista}-${Date.now()}`,
        });
      } catch {}
      return {
        ok: true,
        mensaje: String(resRpc.mensaje || "Datos de entrega guardados correctamente."),
        fechaNormalizada: fechaFinal,
        franjaNormalizada: franjaFinal,
      };
    }

    if (!errRpc && resRpc && resRpc.ok === false && resRpc.bloqueado) {
      return {
        ok: false,
        error: String(
          resRpc.error ||
            "Tu pedido ya se encuentra en preparación o en ruta. Contáctanos por WhatsApp para coordinar cambios."
        ),
      };
    }

    // 2. Respaldo directo en tablas (funciona de inmediato antes de aplicar la migración SQL 000003)
    const ahoraIso = new Date().toISOString();
    const esUuid = /^[0-9a-f-]{36}$/i.test(tokenVista);
    let actualizado = false;
    let codigoAct = "PEDIDO";
    let negAct = negNorm;

    try {
      const qOta = db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("*")
        .is("ota_eliminado_en", null);
      const { data: ota } = await (esUuid
        ? qOta.or(`ota_tarjeta_token.eq.${tokenVista},ota_id.eq.${tokenVista},ota_proforma_id.eq.${tokenVista}`)
        : qOta.eq("ota_tarjeta_token", tokenVista)
      )
        .limit(1)
        .maybeSingle();

      if (ota?.ota_id) {
        const estOta = String(ota.ota_estado_taller || "").toUpperCase();
        if (["EN_PREPARACION", "LISTO_ENTREGA", "ENTREGADO"].includes(estOta)) {
          return {
            ok: false,
            error:
              "Tu pedido ya se encuentra en preparación o en ruta. Contáctanos por WhatsApp para coordinar cambios.",
          };
        }
        const detOta = (ota.ota_detalle_orden ?? {}) as Record<string, any>;
        await db
          .schema("comun_comercio")
          .from("com_orden_taller")
          .update({
            ...(fechaFinal ? { ota_fecha_entrega: fechaFinal } : {}),
            ...(franjaFinal ? { ota_franja_horaria: franjaFinal } : {}),
            ...(destNombre ? { ota_destinatario_fallecido: destNombre } : {}),
            ...(instrucciones !== undefined && instrucciones ? { ota_observaciones: instrucciones } : {}),
            ota_detalle_orden: {
              ...detOta,
              ...(destTelefono !== undefined ? { destinatario_telefono: destTelefono } : {}),
              ...(instrucciones !== undefined ? { instrucciones_entrega: instrucciones } : {}),
              ...(tieneAnon ? { envio_anonimo: envioAnonimo } : {}),
            },
            ota_actualizado_en: ahoraIso,
          })
          .eq("ota_id", ota.ota_id);
        actualizado = true;
        codigoAct = String(ota.ota_codigo || codigoAct);
        negAct = String(ota.ota_negocio || negAct);
      }
    } catch {}

    try {
      const qPrf = db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("*")
        .is("prf_eliminado_en", null);
      const { data: prf } = await (esUuid
        ? qPrf.or(`prf_token_aprobacion.eq.${tokenVista},prf_id.eq.${tokenVista}`)
        : qPrf.eq("prf_token_aprobacion", tokenVista)
      )
        .limit(1)
        .maybeSingle();

      if (prf?.prf_id) {
        const estPrf = String(prf.prf_estado || "").toUpperCase();
        if (!actualizado && ["EN_PREPARACION", "EN_RUTA", "ENTREGADO"].includes(estPrf)) {
          return {
            ok: false,
            error:
              "Tu pedido ya se encuentra en preparación o en ruta. Contáctanos por WhatsApp para coordinar cambios.",
          };
        }
        const det = (prf.prf_detalle_proforma ?? {}) as Record<string, any>;
        const logPrev = (det.logistica_entrega ?? {}) as Record<string, any>;
        const tarPrev = (det.tarjeta ?? {}) as Record<string, any>;
        const { error: errUpd } = await db
          .schema("comun_comercio")
          .from("com_proforma")
          .update({
            prf_detalle_proforma: {
              ...det,
              logistica_entrega: {
                ...logPrev,
                ...(fechaFinal ? { fecha_entrega: fechaFinal } : {}),
                ...(franjaFinal ? { franja_horaria: franjaFinal } : {}),
                ...(destNombre ? { destinatario_nombre: destNombre } : {}),
                ...(destTelefono !== undefined ? { destinatario_telefono: destTelefono } : {}),
                ...(instrucciones !== undefined
                  ? { instrucciones_entrega: instrucciones, referencia: instrucciones }
                  : {}),
                ...(tieneAnon ? { envio_anonimo: envioAnonimo } : {}),
              },
              ...(destNombre
                ? {
                    tarjeta: {
                      ...tarPrev,
                      para: destNombre,
                    },
                  }
                : {}),
            },
            prf_actualizado_en: ahoraIso,
          })
          .eq("prf_id", prf.prf_id);

        if (!errUpd) {
          actualizado = true;
          codigoAct = String(det.codigo_orden || det.codigo_proforma || codigoAct);
          negAct = String(prf.prf_negocio || negAct);
        }
      }
    } catch {}

    if (!actualizado) {
      return {
        ok: false,
        error:
          "No se pudieron guardar los datos de entrega en este momento. Aplica la migración SQL más reciente o contáctanos por WhatsApp.",
      };
    }

    try {
      revalidatePath(`/pedido/${tokenVista}`);
      revalidatePath(`/tarjeta-editar/${entrada.tokenEdicion}`);
      revalidarRutasTienda(negAct);
    } catch {}

    return {
      ok: true,
      mensaje: "Datos de entrega y destinatario guardados correctamente.",
      fechaNormalizada: fechaFinal,
      franjaNormalizada: franjaFinal,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al guardar los datos de entrega.",
    };
  }
}

export async function actualizarClasificacionPedidoAction(entrada: {
  negocio: string;
  pedidoId: string;
  clasificacionPedido: ClasificacionOperativaPedido;
}): Promise<{ ok: true; clasificacionPedido: ClasificacionOperativaPedido } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const clasif = inferirClasificacionPedido({
      clasificacionExplicita: entrada.clasificacionPedido,
    });
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_actualizar_clasificacion_pedido",
      {
        p_negocio: neg,
        p_pedido_id: entrada.pedidoId,
        p_clasificacion: clasif,
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      return {
        ok: true,
        clasificacionPedido: inferirClasificacionPedido({
          clasificacionExplicita: data.clasificacionPedido || clasif,
        }),
      };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo clasificar el pedido") };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    // Respaldo híbrido sobre com_proforma / com_orden_taller antes de aplicar migración 20261118000005
    const db: any = crearClienteAdmin() ?? supabase;
    const { data: prf } = await db
      .schema("comun_comercio")
      .from("com_proforma")
      .select("prf_id, prf_detalle_proforma")
      .eq("prf_id", entrada.pedidoId)
      .maybeSingle();

    if (prf?.prf_id) {
      const det = (prf.prf_detalle_proforma ?? {}) as Record<string, any>;
      const { error: errUpd } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .update({
          prf_detalle_proforma: {
            ...det,
            clasificacion_pedido: clasif,
          },
          prf_actualizado_en: new Date().toISOString(),
        })
        .eq("prf_id", prf.prf_id);

      if (errUpd) {
        return { ok: false, error: errUpd.message };
      }
    }

    revalidarRutasTienda(neg);
    return { ok: true, clasificacionPedido: clasif };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al clasificar el pedido",
    };
  }
}

export async function subirArchivoEvidenciaServidorAction(entrada: {
  negocio: string;
  carpeta: "evidencias-entregas" | "informes-entregas";
  dataUrl: string;
  extension?: "jpg" | "png" | "pdf";
}): Promise<{ ok: true; publicUrl: string; path: string } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Debes iniciar sesión para almacenar evidencias de entrega." };
    }

    const coma = entrada.dataUrl.indexOf(",");
    if (coma < 0) {
      return { ok: false, error: "Formato de archivo inválido para evidencia." };
    }
    const meta = entrada.dataUrl.slice(5, coma);
    const contentType =
      meta.split(";")[0] ||
      (entrada.extension === "pdf" ? "application/pdf" : "image/jpeg");
    const base64 = entrada.dataUrl.slice(coma + 1);
    const buffer = Buffer.from(base64, "base64");
    const ext = entrada.extension || (contentType.includes("png") ? "png" : "jpg");
    const fechaCarpeta = new Date().toISOString().slice(0, 10);
    const ruta = `${entrada.carpeta}/${neg}/${fechaCarpeta}/${crypto.randomUUID()}.${ext}`;

    const db: any = crearClienteAdmin() ?? supabase;
    const { error } = await db.storage.from("comun-publico").upload(ruta, buffer, {
      contentType,
      upsert: false,
    });

    if (error) {
      return { ok: false, error: error.message };
    }

    const { data } = db.storage.from("comun-publico").getPublicUrl(ruta);
    return {
      ok: true,
      publicUrl: String(data?.publicUrl || ""),
      path: ruta,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al almacenar la fotografía de evidencia",
    };
  }
}

async function resolverRolOperativoUsuarioServidor(
  supabase: any,
  negocio: string
): Promise<string> {
  try {
    const res = await (supabase.schema("comun_seguridad") as any).rpc(
      "seg_fn_obtener_rol_operativo_negocio",
      { p_negocio: negocio }
    );
    if (!res.error && res.data) {
      return String(res.data).toUpperCase();
    }
  } catch {
    // Continuar con validación de membresía si falla
  }
  return "CLIENTE";
}

/**
 * Elimina un pedido:
 * - Borrado lógico (`definitivo = false`): permitido para SUPERADMIN, ADMINISTRADOR, OPERADOR y VENTAS.
 * - Borrado definitivo (`definitivo = true`): permitido EXCLUSIVAMENTE para SUPERADMIN o ADMINISTRADOR.
 */
export async function eliminarPedidoOperativoAction(entrada: {
  negocio: string;
  ordenTallerId?: string | null;
  proformaId?: string | null;
  entregaId?: string | null;
  motivo?: string;
  definitivo?: boolean;
}): Promise<
  | { ok: true; modo: "LOGICO" | "DEFINITIVO"; codigo: string }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const definitivo = Boolean(entrada.definitivo);

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_eliminar_pedido_operativo",
      {
        p_negocio: neg,
        p_payload: {
          ordenTallerId: entrada.ordenTallerId ?? null,
          proformaId: entrada.proformaId ?? null,
          entregaId: entrada.entregaId ?? null,
          motivo: entrada.motivo?.trim() || null,
          definitivo,
        },
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      return {
        ok: true,
        modo: data.modo === "DEFINITIVO" ? "DEFINITIVO" : "LOGICO",
        codigo: String(data.codigo || "PEDIDO"),
      };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No tienes permisos para eliminar pedidos.") };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    // Respaldo si la migración 20261118000007 aún no se ejecuta en Supabase
    const rol = await resolverRolOperativoUsuarioServidor(supabase, neg);
    const esAdmin = rol === "SUPERADMIN" || rol === "ADMINISTRADOR";
    if (definitivo && !esAdmin) {
      return {
        ok: false,
        error: "Solo el administrador puede eliminar pedidos de forma definitiva.",
      };
    }
    if (!esAdmin && rol !== "OPERADOR" && rol !== "VENTAS") {
      return { ok: false, error: "No tienes permisos para eliminar pedidos." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const ahora = new Date().toISOString();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const nombreActor =
      String(user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || "Usuario");

    if (definitivo) {
      if (entrada.entregaId) {
        await db.schema("comun_comercio").from("com_entrega_evidencia").delete().eq("ent_id", entrada.entregaId).eq("ent_negocio", neg);
      }
      if (entrada.ordenTallerId) {
        await db.schema("comun_comercio").from("com_orden_taller").delete().eq("ota_id", entrada.ordenTallerId).eq("ota_negocio", neg);
      }
      if (entrada.proformaId) {
        await db.schema("comun_comercio").from("com_proforma").delete().eq("prf_id", entrada.proformaId).eq("prf_negocio", neg);
      }
      revalidarRutasTienda(neg);
      return { ok: true, modo: "DEFINITIVO", codigo: "PEDIDO" };
    }

    if (entrada.ordenTallerId) {
      await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .update({
          ota_eliminado_en: ahora,
          ota_eliminado_por: user?.id ?? null,
          ota_eliminado_nombre: nombreActor,
          ota_eliminado_motivo: entrada.motivo?.trim() || null,
          ota_actualizado_en: ahora,
        })
        .eq("ota_id", entrada.ordenTallerId)
        .eq("ota_negocio", neg);
    }
    if (entrada.proformaId) {
      await db
        .schema("comun_comercio")
        .from("com_proforma")
        .update({
          prf_eliminado_en: ahora,
          prf_estado: "ANULADA",
          prf_actualizado_en: ahora,
        })
        .eq("prf_id", entrada.proformaId)
        .eq("prf_negocio", neg);
    }
    if (entrada.entregaId) {
      await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .update({
          ent_eliminado_en: ahora,
          ent_estado: "ANULADA",
          ent_actualizado_en: ahora,
        })
        .eq("ent_id", entrada.entregaId)
        .eq("ent_negocio", neg);
    }

    revalidarRutasTienda(neg);
    return { ok: true, modo: "LOGICO", codigo: "PEDIDO" };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al eliminar el pedido",
    };
  }
}

/**
 * Restaura un pedido desde la Papelera (EXCLUSIVO SUPERADMIN / ADMINISTRADOR).
 */
export async function restaurarPedidoEliminadoAction(entrada: {
  negocio: string;
  ordenTallerId?: string | null;
  proformaId?: string | null;
  entregaId?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_restaurar_pedido_eliminado",
      {
        p_negocio: neg,
        p_payload: {
          ordenTallerId: entrada.ordenTallerId ?? null,
          proformaId: entrada.proformaId ?? null,
          entregaId: entrada.entregaId ?? null,
        },
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      return { ok: true };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "Solo el administrador puede restaurar pedidos.") };
    }

    if (error && !esErrorMigracionPendiente(error.message)) {
      return { ok: false, error: error.message };
    }

    const rol = await resolverRolOperativoUsuarioServidor(supabase, neg);
    if (rol !== "SUPERADMIN" && rol !== "ADMINISTRADOR") {
      return { ok: false, error: "Solo el administrador puede restaurar pedidos eliminados." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const ahora = new Date().toISOString();

    if (entrada.ordenTallerId) {
      await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .update({
          ota_eliminado_en: null,
          ota_eliminado_por: null,
          ota_eliminado_nombre: null,
          ota_eliminado_motivo: null,
          ota_actualizado_en: ahora,
        })
        .eq("ota_id", entrada.ordenTallerId)
        .eq("ota_negocio", neg);
    }
    if (entrada.proformaId) {
      await db
        .schema("comun_comercio")
        .from("com_proforma")
        .update({
          prf_eliminado_en: null,
          prf_actualizado_en: ahora,
        })
        .eq("prf_id", entrada.proformaId)
        .eq("prf_negocio", neg);
    }
    if (entrada.entregaId) {
      await db
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .update({
          ent_eliminado_en: null,
          ent_actualizado_en: ahora,
        })
        .eq("ent_id", entrada.entregaId)
        .eq("ent_negocio", neg);
    }

    revalidarRutasTienda(neg);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al restaurar el pedido",
    };
  }
}

// =============================================================================
// 6. PANTALLA SMART TV TALLER, PRIORIZACIÓN MANUAL Y SHOWROOM DE EVENTOS
// =============================================================================

export async function reordenarPrioridadTallerAction(entrada: {
  negocio: string;
  ordenIds: string[];
}): Promise<{ ok: true; actualizados: number } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const idsLimpios = (entrada.ordenIds || []).filter((id) =>
      /^[0-9a-f-]{36}$/i.test(String(id || "").trim())
    );
    if (idsLimpios.length === 0) {
      return { ok: true, actualizados: 0 };
    }

    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_reordenar_prioridad_taller",
      {
        p_negocio: neg,
        p_orden_ids: idsLimpios,
      }
    );

    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo actualizar la prioridad.") };
    }

    revalidarRutasTienda(neg);
    return { ok: true, actualizados: Number(data.actualizados) || idsLimpios.length };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al reordenar prioridad del taller",
    };
  }
}

export async function obtenerConfigTvTallerAction(
  negocio: string
): Promise<{ ok: true; config: ConfiguracionTvTaller } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_obtener_config_tv_taller",
      { p_negocio: neg }
    );

    if (!error && data?.ok) {
      return {
        ok: true,
        config: normalizarConfigTvTaller(data.config as Record<string, unknown>),
      };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "Sin permisos para leer config TV.") };
    }
    return {
      ok: false,
      error: error?.message || "No se pudo consultar la configuración de Pantalla TV.",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error consultando configuración de Pantalla TV",
    };
  }
}

export async function guardarConfigTvTallerAction(entrada: {
  negocio: string;
  config: Partial<ConfiguracionTvTaller> & { regenerarToken?: boolean };
}): Promise<{ ok: true; config: ConfiguracionTvTaller } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_guardar_config_tv_taller",
      {
        p_negocio: neg,
        p_config: entrada.config,
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      try {
        revalidatePath("/panel/taller/tv");
        revalidatePath("/tv-taller");
      } catch {
        // Ignorar fuera de request
      }
      return {
        ok: true,
        config: normalizarConfigTvTaller(data.config as Record<string, unknown>),
      };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo guardar la configuración TV.") };
    }
    return {
      ok: false,
      error: error?.message || "Error al guardar la configuración de Pantalla TV.",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al guardar config TV",
    };
  }
}

export async function obtenerTableroTvTallerAction(
  negocio: string,
  token?: string | null
): Promise<{ ok: true; datos: DatosTableroTvTaller } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_obtener_tablero_tv_taller",
      {
        p_negocio: neg,
        p_token: token ? String(token).trim() : null,
      }
    );

    if (!error && data?.ok) {
      const { leerEstadosPedidosConfig } = await import("./acciones-logistica");
      const estadosConfigTv = await leerEstadosPedidosConfig(neg, supabase);
      const ordenesTvCrudas = Array.isArray(data.ordenes) ? (data.ordenes as OrdenTvTaller[]) : [];
      const ordenesTvFiltradas = ordenesTvCrudas.filter((ord) => {
        const estPago = (ord as unknown as { estadoPago?: string | null }).estadoPago;
        if (!estPago) return true;
        return esEstadoVisibleEnTaller(estPago, estadosConfigTv);
      });
      return {
        ok: true,
        datos: {
          modoAcceso: data.modoAcceso === "KIOSCO" ? "KIOSCO" : "AUTENTICADO",
          rolOperativo: data.rolOperativo ? String(data.rolOperativo) : undefined,
          esOperadorOAdmin: Boolean(data.esOperadorOAdmin),
          puedeInteractuar: Boolean(data.puedeInteractuar),
          hoyYmd: String(data.hoyYmd || obtenerFechaHoyEcuadorYmd()),
          ordenes: ordenesTvFiltradas,
          indicadoresTv:
            data.indicadoresTv && typeof data.indicadoresTv === "object"
              ? data.indicadoresTv
              : null,
          productosEventos: Array.isArray(data.productosEventos)
            ? (data.productosEventos as ProductoEventoTv[])
            : [],
          configTv: normalizarConfigTvTaller(data.configTv as Record<string, unknown>),
        },
      };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "Acceso no autorizado a Pantalla TV.") };
    }

    return {
      ok: false,
      error: error?.message || "No se pudo cargar el tablero de Pantalla TV.",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al cargar el tablero de Pantalla TV",
    };
  }
}

export async function actualizarEstadoOrdenTvAction(entrada: {
  negocio: string;
  ordenId: string;
  nuevoEstado: "EN_PREPARACION" | "LISTO_ENTREGA";
  token?: string | null;
}): Promise<
  | { ok: true; ordenId: string; codigo: string; estadoTaller: EstadoOrdenTaller }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const { crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();

    const { data, error } = await invocarRpcComercio(
      supabase,
      "com_fn_actualizar_estado_tv_kiosco",
      {
        p_negocio: neg,
        p_orden_id: entrada.ordenId,
        p_nuevo_estado: entrada.nuevoEstado,
        p_token: entrada.token ? String(entrada.token).trim() : null,
      }
    );

    if (!error && data?.ok) {
      revalidarRutasTienda(neg);
      return {
        ok: true,
        ordenId: String(data.ordenId),
        codigo: String(data.codigo),
        estadoTaller: (data.estadoTaller as EstadoOrdenTaller) || entrada.nuevoEstado,
      };
    }

    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo actualizar el estado.") };
    }
    return { ok: false, error: error?.message || "Error al actualizar estado desde TV." };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error inesperado al actualizar estado TV",
    };
  }
}

const CACHE_ALBUMES_GOOGLE_FOTOS = new Map<
  string,
  { expiraEn: number; imagenes: string[]; titulo?: string }
>();

export async function extraerImagenesAlbumGoogleFotosAction(albumUrl: string): Promise<
  | { ok: true; imagenes: string[]; titulo?: string; desdeCache?: boolean }
  | { ok: false; error: string }
> {
  try {
    const urlLimpia = String(albumUrl || "").trim();
    if (!urlLimpia) {
      return { ok: false, error: "URL de álbum vacía." };
    }

    let parsed: URL;
    try {
      parsed = new URL(urlLimpia);
    } catch {
      return { ok: false, error: "URL de álbum inválida." };
    }

    const host = parsed.hostname.toLowerCase();
    const esGoogleFotos =
      host === "photos.app.goo.gl" ||
      host === "photos.google.com" ||
      host.endsWith(".googleusercontent.com");

    if (parsed.protocol !== "https:" || !esGoogleFotos) {
      return {
        ok: false,
        error: "Solo se permiten enlaces HTTPS de Google Fotos (photos.app.goo.gl o photos.google.com).",
      };
    }

    // Si es una imagen directa de googleusercontent, retornarla directamente
    if (host.endsWith(".googleusercontent.com")) {
      return { ok: true, imagenes: [urlLimpia] };
    }

    const ahora = Date.now();
    const cached = CACHE_ALBUMES_GOOGLE_FOTOS.get(urlLimpia);
    if (cached && cached.expiraEn > ahora) {
      return {
        ok: true,
        imagenes: cached.imagenes,
        titulo: cached.titulo,
        desdeCache: true,
      };
    }

    const resp = await fetch(urlLimpia, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      cache: "no-store",
    });

    if (!resp.ok) {
      return {
        ok: false,
        error: `Google Fotos respondió HTTP ${resp.status}. Verifica que el álbum sea público compartido.`,
      };
    }

    const html = await resp.text();
    const tituloMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const titulo = tituloMatch?.[1]?.trim();

    // Extraer URLs de fotos HD en Google Fotos (lh3.googleusercontent.com/pw/...)
    const regexPw = /https:\/\/lh3\.googleusercontent\.com\/pw\/[a-zA-Z0-9_-]+/g;
    const encontradas = new Set<string>();
    let m: RegExpExecArray | null;
    while ((m = regexPw.exec(html)) !== null) {
      encontradas.add(`${m[0]}=w1920-h1080-no`);
      if (encontradas.size >= 40) break;
    }

    // Fallback: og:image si Google cambió el patrón /pw/
    if (encontradas.size === 0) {
      const ogImg = html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i)?.[1];
      if (ogImg && ogImg.startsWith("https://lh3.googleusercontent.com/")) {
        encontradas.add(ogImg.replace(/=w\d+-h\d+.*$/, "=w1920-h1080-no"));
      }
    }

    const imagenes = Array.from(encontradas);
    if (imagenes.length === 0) {
      return {
        ok: false,
        error:
          "No se detectaron imágenes públicas en el enlace. Verifica que el álbum tenga activado 'Compartir enlace'.",
      };
    }

    CACHE_ALBUMES_GOOGLE_FOTOS.set(urlLimpia, {
      expiraEn: ahora + 2 * 60 * 60 * 1000, // 2 horas
      imagenes,
      titulo,
    });

    return { ok: true, imagenes, titulo };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `No se pudo leer el álbum de Google Fotos: ${err.message}`
          : "Error al leer álbum de Google Fotos",
    };
  }
}

export interface ResultadoBusquedaYoutubeTv {
  videoId: string;
  titulo: string;
  canal: string;
  duracion: string;
  miniaturaUrl: string;
  url: string;
}

const CACHE_BUSQUEDA_YOUTUBE_TV = new Map<
  string,
  { expiraEn: number; resultados: ResultadoBusquedaYoutubeTv[] }
>();

export async function buscarVideosYoutubeTvAction(consulta: string): Promise<
  | { ok: true; resultados: ResultadoBusquedaYoutubeTv[] }
  | { ok: false; error: string }
> {
  try {
    const q = String(consulta || "").trim();
    if (!q || q.length < 2) {
      return { ok: false, error: "Escribe al menos 2 caracteres para buscar en YouTube." };
    }

    const clave = q.toLowerCase();
    const ahora = Date.now();
    const cached = CACHE_BUSQUEDA_YOUTUBE_TV.get(clave);
    if (cached && cached.expiraEn > ahora) {
      return { ok: true, resultados: cached.resultados };
    }

    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=es&gl=EC`;
    const resp = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "es-EC,es;q=0.9,en;q=0.8",
      },
      cache: "no-store",
    });

    if (!resp.ok) {
      return { ok: false, error: `YouTube respondió HTTP ${resp.status}.` };
    }

    const html = await resp.text();
    const candidatos: ResultadoBusquedaYoutubeTv[] = [];
    const vistos = new Set<string>();

    // Extraer JSON ytInitialData de la página de resultados de YouTube (hasta 24 candidatos para filtrar bloqueados)
    const marker = "var ytInitialData = ";
    const idxInicio = html.indexOf(marker);
    if (idxInicio >= 0) {
      const resto = html.slice(idxInicio + marker.length);
      const idxFin = resto.indexOf(";</script>");
      if (idxFin > 0) {
        try {
          const data = JSON.parse(resto.slice(0, idxFin));
          const recorrer = (nodo: any) => {
            if (!nodo || typeof nodo !== "object" || candidatos.length >= 24) return;
            if (nodo.videoRenderer && typeof nodo.videoRenderer === "object") {
              const vr = nodo.videoRenderer;
              const videoId = String(vr.videoId || "").trim();
              if (/^[a-zA-Z0-9_-]{11}$/.test(videoId) && !vistos.has(videoId)) {
                vistos.add(videoId);
                const titulo =
                  vr.title?.runs?.map((r: any) => r.text).join("") ||
                  vr.title?.simpleText ||
                  "Video YouTube";
                const canal =
                  vr.ownerText?.runs?.map((r: any) => r.text).join("") ||
                  vr.longBylineText?.runs?.map((r: any) => r.text).join("") ||
                  "YouTube";
                const duracion =
                  vr.lengthText?.simpleText ||
                  vr.lengthText?.runs?.map((r: any) => r.text).join("") ||
                  "EN VIVO";
                candidatos.push({
                  videoId,
                  titulo,
                  canal,
                  duracion,
                  miniaturaUrl: `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
                  url: `https://www.youtube.com/watch?v=${videoId}`,
                });
              }
              return;
            }
            if (Array.isArray(nodo)) {
              for (const item of nodo) recorrer(item);
            } else {
              for (const val of Object.values(nodo)) {
                if (val && typeof val === "object") recorrer(val);
              }
            }
          };
          recorrer(data);
        } catch {
          // Continuar con regex fallback
        }
      }
    }

    // Fallback regex si YouTube cambió el envoltorio de ytInitialData
    if (candidatos.length === 0) {
      const regex = /"videoId":"([a-zA-Z0-9_-]{11})"/g;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(html)) !== null && candidatos.length < 20) {
        const vid = m[1]!;
        if (vistos.has(vid)) continue;
        vistos.add(vid);
        candidatos.push({
          videoId: vid,
          titulo: `Video YouTube (${vid})`,
          canal: "YouTube",
          duracion: "",
          miniaturaUrl: `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`,
          url: `https://www.youtube.com/watch?v=${vid}`,
        });
      }
    }

    if (candidatos.length === 0) {
      return {
        ok: false,
        error: "No se encontraron videos para esa búsqueda. Puedes pegar directamente la URL de YouTube.",
      };
    }

    // Verificar en paralelo cuáles candidatos permiten reproducción embebida ("playableInEmbed":true)
    // para respetar el permiso oficial del dueño y evitar errores LatinAutor/UMPG en la TV
    const verificados = await Promise.all(
      candidatos.slice(0, 18).map(async (cand) => {
        const ac = new AbortController();
        const timer = setTimeout(() => ac.abort(), 2600);
        try {
          const r = await fetch(`https://www.youtube.com/watch?v=${cand.videoId}&hl=es`, {
            method: "GET",
            signal: ac.signal,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            },
            cache: "no-store",
          });
          // Si YouTube no responde bien (control anti-robots, límite), no se descarta el video:
          // la TV salta sola los que estén bloqueados al reproducirlos.
          if (!r.ok) return cand;
          const body = await r.text();
          // Solo se descarta cuando YouTube dice explícitamente que el dueño no permite incrustarlo
          const permiso = leerPermisoEmbedYoutube(body);
          return permiso === false ? null : cand;
        } catch {
          return cand;
        } finally {
          clearTimeout(timer);
        }
      })
    );

    const resultados = verificados.filter((x): x is ResultadoBusquedaYoutubeTv => x !== null).slice(0, 18);

    if (resultados.length === 0) {
      return {
        ok: false,
        error:
          "Las disqueras (LatinAutor/UMPG) bloquearon la inserción de los resultados para esa búsqueda. Prueba otra palabra clave (ej. 'mix dj', 'acústico', 'en vivo', 'instrumental'), usa Radio en Vivo o activa 'Flotar sobre YouTube.com'.",
      };
    }

    CACHE_BUSQUEDA_YOUTUBE_TV.set(clave, {
      expiraEn: ahora + 15 * 60 * 1000, // 15 min
      resultados,
    });

    return { ok: true, resultados };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `No se pudo buscar en YouTube: ${err.message}`
          : "Error al buscar en YouTube",
    };
  }
}

const CACHE_RADIOS_TV = new Map<
  string,
  { expiraEn: number; emisoras: EmisoraRadioTv[] }
>();

export async function buscarEmisorasRadioTvAction(entrada: {
  consulta?: string;
  pais?: string;
  genero?: string;
}): Promise<{ ok: true; emisoras: EmisoraRadioTv[] } | { ok: false; error: string }> {
  try {
    const q = String(entrada.consulta || "").trim();
    const pais = String(entrada.pais || "").trim();
    const genero = String(entrada.genero || "").trim();

    const clave = `${q.toLowerCase()}|${pais.toLowerCase()}|${genero.toLowerCase()}`;
    const ahora = Date.now();
    const cached = CACHE_RADIOS_TV.get(clave);
    if (cached && cached.expiraEn > ahora) {
      return { ok: true, emisoras: cached.emisoras };
    }

    const params = new URLSearchParams({
      hidebroken: "true",
      order: "clickcount",
      reverse: "true",
      limit: "28",
    });
    if (q) params.set("name", q);
    if (pais) params.set("countrycode", pais.toUpperCase());
    if (genero) params.set("tag", genero.toLowerCase());
    if (!q && !pais && !genero) {
      params.set("countrycode", "EC");
    }

    const mirrors = [
      "https://de1.api.radio-browser.info",
      "https://at1.api.radio-browser.info",
      "https://nl1.api.radio-browser.info",
    ];

    let rawList: any[] | null = null;
    for (const base of mirrors) {
      try {
        const resp = await fetch(`${base}/json/stations/search?${params.toString()}`, {
          method: "GET",
          headers: {
            "User-Agent": "EcosistemaFloristeriaTV/1.0",
            Accept: "application/json",
          },
          cache: "no-store",
        });
        if (resp.ok) {
          const json = await resp.json();
          if (Array.isArray(json)) {
            rawList = json;
            break;
          }
        }
      } catch {
        // Intentar siguiente mirror
      }
    }

    if (!rawList) {
      return {
        ok: false,
        error: "No se pudo conectar al directorio de radios en vivo. Intenta de nuevo en unos segundos.",
      };
    }

    const vistos = new Set<string>();
    const emisoras: EmisoraRadioTv[] = [];
    for (const item of rawList) {
      const streamUrl = String(item?.url_resolved || item?.url || "").trim();
      // Solo streams HTTPS para evitar bloqueo de Mixed Content en navegadores modernos
      if (!streamUrl.startsWith("https://")) continue;
      if (item?.lastcheckok === 0) continue;
      const nombre = String(item?.name || "").trim();
      if (!nombre || vistos.has(streamUrl)) continue;
      vistos.add(streamUrl);
      emisoras.push({
        id: String(item?.stationuuid || `rad-${emisoras.length + 1}`),
        nombre: nombre.slice(0, 80),
        streamUrl,
        pais: item?.country ? String(item.country).trim() : undefined,
        etiquetas: item?.tags ? String(item.tags).split(",").slice(0, 3).join(", ") : undefined,
        faviconUrl:
          typeof item?.favicon === "string" && item.favicon.startsWith("https://")
            ? item.favicon
            : undefined,
      });
      if (emisoras.length >= 16) break;
    }

    CACHE_RADIOS_TV.set(clave, {
      expiraEn: ahora + 30 * 60 * 1000,
      emisoras,
    });

    return { ok: true, emisoras };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Error buscando emisoras en vivo: ${err.message}`
          : "Error al buscar radios en vivo",
    };
  }
}

// =============================================================================
// INGESTA DE PEDIDOS CON ARIA (TELEGRAM / MANYCHAT / CHAT GRUPAL)
// =============================================================================

export async function analizarMensajePedidoConAriaAction(entrada: {
  negocio: string;
  textoMensaje: string;
}): Promise<
  | { ok: true; datos: ResultadoParseoPedidoAria }
  | { ok: false; error: string }
> {
  try {
    const texto = String(entrada.textoMensaje || "").trim();
    if (texto.length < 4) {
      return { ok: false, error: "Escribe o pega el mensaje del pedido para que ARIA lo analice." };
    }

    const hoyYmd = obtenerFechaHoyEcuadorYmd();
    const base = parsearMensajePedidoDeterministico(texto, hoyYmd);

    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ""
    ).trim();
    const openaiKey = (process.env.OPENAI_API_KEY || "").trim();

    const promptAria = `Eres ARIA, asistente operativa de floristería Tinkay en Quito, Ecuador. Hoy es ${hoyYmd} (zona America/Guayaquil).
Analiza el siguiente mensaje (puede venir de Telegram, ManyChat o texto libre corto como "Exequiales sala 4 , pedido por cristina") y responde EXCLUSIVAMENTE un objeto JSON válido sin markdown ni texto adicional con estas claves exactas:
{
  "clasificacionPedido": "FLORISTERIA_OCASIONES" | "CONDOLENCIAS" | "EVENTOS" | "EXEQUIALES",
  "fechaEntrega": "YYYY-MM-DD",
  "franjaHoraria": "A) 09:00 - 13:00" | "B) 13:00 - 17:00" | "C) 17:00 - 20:00" | null,
  "horaEspecifica": "string o null (ej. 'De 12 pm a 2pm', 'Lo antes posible', '15:00')",
  "productoResumen": "resumen claro del arreglo o set",
  "items": [{"descripcion": "string", "cantidad": 1}],
  "clienteSolicita": "quien pide o envia (ej. Oscar, Cristina, feliz)",
  "clienteTelefono": "teléfono del remitente/comprador o ''",
  "destinatarioFallecido": "quien recibe o nombre del fallecido (si es exequiales y no consta, 'Por confirmar (Sala X)')",
  "salaServicio": "Sala 1..5 o null",
  "ubicacionEntrega": "sector y dirección (sin URL) o 'Exequiales del IESS'",
  "enlaceMapa": "URL de Google Maps si existe o null",
  "retiroEnLocal": false,
  "dedicatoria": "mensaje exacto de la tarjeta (sin Firma/De/Para duplicados si ya está claro) o ''",
  "observaciones": "datos extra útiles (color faltante, teléfono de quien recibe, link ManyChat, sector)",
  "totalUsd": 0,
  "faltantes": ["lista corta de datos importantes que faltan o dicen FALTA, ej: 'Color del arreglo', 'Nombre del fallecido'"]
}

Mensaje del pedido:
"""
${texto}
"""`;

    let jsonIa: Record<string, any> | null = null;
    let modeloIa: string | undefined;

    if (geminiKey) {
      for (const modelo of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: promptAria }] }],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: "application/json",
                },
              }),
              signal: AbortSignal.timeout(15000),
            }
          );
          if (resp.ok) {
            const payload: any = await resp.json().catch(() => null);
            const rawTxt = String(payload?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
            const matchJson = rawTxt.match(/\{[\s\S]*\}/);
            if (matchJson) {
              jsonIa = JSON.parse(matchJson[0]) as Record<string, any>;
              modeloIa = modelo;
              break;
            }
          }
        } catch {
          // Intentar siguiente modelo o proveedor
        }
      }
    }

    if (!jsonIa && openaiKey) {
      try {
        const resp = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            temperature: 0.1,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: promptAria }],
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (resp.ok) {
          const payload: any = await resp.json().catch(() => null);
          const rawTxt = String(payload?.choices?.[0]?.message?.content || "").trim();
          const matchJson = rawTxt.match(/\{[\s\S]*\}/);
          if (matchJson) {
            jsonIa = JSON.parse(matchJson[0]) as Record<string, any>;
            modeloIa = "gpt-4o-mini";
          }
        }
      } catch {
        // Respaldo determinístico garantizado
      }
    }

    if (!jsonIa) {
      return { ok: true, datos: base };
    }

    const clasifIa = inferirClasificacionPedido({
      clasificacionExplicita:
        typeof jsonIa.clasificacionPedido === "string" ? jsonIa.clasificacionPedido : base.clasificacionPedido,
      origenTipo: base.origenTipo,
      retiroEnLocal: Boolean(jsonIa.retiroEnLocal ?? base.retiroEnLocal),
      salaServicio: (jsonIa.salaServicio as string | null) ?? base.salaServicio,
      productoResumen: String(jsonIa.productoResumen || base.productoResumen),
      ubicacionEntrega: String(jsonIa.ubicacionEntrega || base.ubicacionEntrega),
    });

    const itemsIa =
      Array.isArray(jsonIa.items) && jsonIa.items.length > 0
        ? jsonIa.items
            .map((it: any) => ({
              descripcion: String(it?.descripcion || "").trim(),
              cantidad: Math.max(1, Number(it?.cantidad || 1)),
            }))
            .filter((it) => Boolean(it.descripcion))
        : base.items;

    const fechaValida =
      typeof jsonIa.fechaEntrega === "string" && /^\d{4}-\d{2}-\d{2}$/.test(jsonIa.fechaEntrega)
        ? jsonIa.fechaEntrega
        : base.fechaEntrega;

    return {
      ok: true,
      datos: {
        clasificacionPedido: clasifIa,
        origenTipo: clasifIa === "EXEQUIALES" ? "EXEQUIALES_LLAMADA" : "MANUAL_ADMIN",
        fechaEntrega: fechaValida,
        franjaHoraria: jsonIa.franjaHoraria
          ? normalizarFranjaHorariaTienda(String(jsonIa.franjaHoraria))
          : base.franjaHoraria,
        horaEspecifica:
          jsonIa.horaEspecifica !== undefined
            ? (jsonIa.horaEspecifica ? String(jsonIa.horaEspecifica).trim() : null)
            : base.horaEspecifica,
        productoResumen: String(jsonIa.productoResumen || "").trim() || base.productoResumen,
        items: itemsIa,
        clienteSolicita: String(jsonIa.clienteSolicita || "").trim() || base.clienteSolicita,
        clienteTelefono: String(jsonIa.clienteTelefono || "").trim() || base.clienteTelefono,
        destinatarioFallecido:
          String(jsonIa.destinatarioFallecido || "").trim() || base.destinatarioFallecido,
        salaServicio:
          jsonIa.salaServicio ? String(jsonIa.salaServicio).trim() : base.salaServicio,
        ubicacionEntrega:
          String(jsonIa.ubicacionEntrega || "").trim() || base.ubicacionEntrega,
        enlaceMapa:
          jsonIa.enlaceMapa && String(jsonIa.enlaceMapa).startsWith("http")
            ? String(jsonIa.enlaceMapa).trim()
            : base.enlaceMapa,
        retiroEnLocal: Boolean(jsonIa.retiroEnLocal ?? base.retiroEnLocal),
        dedicatoria:
          typeof jsonIa.dedicatoria === "string" && jsonIa.dedicatoria.trim()
            ? jsonIa.dedicatoria.trim()
            : base.dedicatoria,
        observaciones:
          typeof jsonIa.observaciones === "string" && jsonIa.observaciones.trim()
            ? jsonIa.observaciones.trim()
            : base.observaciones,
        totalUsd: Number(jsonIa.totalUsd) > 0 ? Number(jsonIa.totalUsd) : base.totalUsd,
        estadoInicial: "NUEVO_POR_CONFIRMAR",
        faltantes:
          Array.isArray(jsonIa.faltantes) && jsonIa.faltantes.length > 0
            ? jsonIa.faltantes.map(String)
            : base.faltantes,
        usadoIa: true,
        modeloIa,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error analizando el pedido con ARIA",
    };
  }
}

export interface ClienteLigeroSelectorPedido {
  id: string;
  nombre: string;
  telefono: string | null;
  correo: string | null;
  tieneCredito: boolean;
  etiquetaCredito: string | null;
}

/**
 * Carga opciones ligeras de catálogo floral, clientes y tarifa exequial para
 * el modal de creación rápida/manual de pedidos (`ModalWizardPedidoAria`).
 */
export async function obtenerOpcionesNuevoPedidoAction(negocio: string): Promise<
  | {
      ok: true;
      productosCatalogo: ProductoLigeroSelectorTaller[];
      clientes: ClienteLigeroSelectorPedido[];
      tarifaExequialesUsd: number;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(negocio);
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return { ok: false, error: "Sesión expirada. Inicia sesión para cargar opciones." };
    }

    const db: any = crearClienteAdmin() ?? supabase;
    const cargarClientesCompletos = async () => {
      const acumulados: any[] = [];
      const tamBloque = 1000;
      for (let desde = 0; desde < 5000; desde += tamBloque) {
        const { data: bloque } = await db
          .schema("comun_comercio")
          .from("com_cliente")
          .select(
            "cli_id, cli_nombre, cli_telefono, cli_correo, cli_tiene_credito, cli_etiqueta_credito"
          )
          .eq("cli_negocio", neg)
          .is("cli_eliminado_en", null)
          .order("cli_tiene_credito", { ascending: false })
          .order("cli_nombre", { ascending: true })
          .range(desde, desde + tamBloque - 1);
        const lista = Array.isArray(bloque) ? bloque : [];
        acumulados.push(...lista);
        if (lista.length < tamBloque) break;
      }
      return { data: acumulados };
    };

    const [resProd, resCli, resConv] = await Promise.all([
      db
        .schema("comun_comercio")
        .from("com_variante")
        .select(
          "var_id, var_producto_id, var_sku, var_nombre, var_precio, var_detalle_variante, com_producto!inner(pro_id, pro_nombre, pro_activo, pro_eliminado_en, pro_detalle_producto)"
        )
        .eq("var_negocio", neg)
        .eq("var_activo", true)
        .is("var_eliminado_en", null)
        .limit(350),
      cargarClientesCompletos(),
      db
        .schema("comun_comercio")
        .from("com_convenio_entrega")
        .select("cve_detalle_convenio")
        .eq("cve_negocio", neg)
        .eq("cve_codigo", "EXEQUIALES_IESS")
        .is("cve_eliminado_en", null)
        .maybeSingle(),
    ]);

    const productosCatalogo: ProductoLigeroSelectorTaller[] = (resProd?.data ?? [])
      .filter((v: any) => {
        const prod = Array.isArray(v.com_producto) ? v.com_producto[0] : v.com_producto;
        return prod && prod.pro_activo !== false && !prod.pro_eliminado_en;
      })
      .map((v: any) => {
        const prod = Array.isArray(v.com_producto) ? v.com_producto[0] : v.com_producto;
        return {
          productoId: String(v.var_producto_id),
          productoNombre: String(prod?.pro_nombre || "Arreglo"),
          varianteId: String(v.var_id),
          sku: String(v.var_sku || ""),
          varianteNombre: String(v.var_nombre || "Estándar"),
          pvp: Number(v.var_precio ?? 0),
          portadaUrl:
            v.var_detalle_variante?.portada_url ||
            prod?.pro_detalle_producto?.portada_url ||
            undefined,
        };
      })
      .sort((a: ProductoLigeroSelectorTaller, b: ProductoLigeroSelectorTaller) => {
        const cmp = a.productoNombre.localeCompare(b.productoNombre, "es");
        return cmp !== 0 ? cmp : a.pvp - b.pvp;
      });

    const clientes: ClienteLigeroSelectorPedido[] = (resCli?.data ?? []).map((c: any) => ({
      id: String(c.cli_id),
      nombre: String(c.cli_nombre || "Cliente").trim(),
      telefono: c.cli_telefono ? String(c.cli_telefono) : null,
      correo: c.cli_correo ? String(c.cli_correo) : null,
      tieneCredito: Boolean(c.cli_tiene_credito),
      etiquetaCredito: c.cli_etiqueta_credito ? String(c.cli_etiqueta_credito) : null,
    }));

    const tarifaRaw = Number(
      (resConv?.data?.cve_detalle_convenio as Record<string, any> | null)?.precio_unitario_usd ??
        19.5
    );
    const tarifaExequialesUsd = Number.isFinite(tarifaRaw) && tarifaRaw > 0 ? tarifaRaw : 19.5;

    return {
      ok: true,
      productosCatalogo,
      clientes,
      tarifaExequialesUsd,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error cargando opciones del catálogo.",
    };
  }
}

export async function crearPedidoDesdeMensajeAriaAction(entrada: {
  negocio: string;
  datos?: ResultadoParseoPedidoAria;
  textoMensaje?: string;
}): Promise<
  | {
      ok: true;
      ordenId: string;
      codigo: string;
      estado: string;
      datos: ResultadoParseoPedidoAria;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    let datos = entrada.datos;
    if (!datos && entrada.textoMensaje) {
      const analizado = await analizarMensajePedidoConAriaAction({
        negocio: neg,
        textoMensaje: entrada.textoMensaje,
      });
      if (!analizado.ok) return analizado;
      datos = analizado.datos;
    }
    if (!datos) {
      return { ok: false, error: "Faltan datos estructurados del pedido." };
    }

    const esExeq =
      datos.clasificacionPedido === "EXEQUIALES" || datos.origenTipo === "EXEQUIALES_LLAMADA";
    const totalIngresado = Number(datos.totalUsd ?? 0);
    const totalFinal = esExeq
      ? totalIngresado > 0
        ? Math.round(totalIngresado * 100) / 100
        : 19.5
      : Math.round(totalIngresado * 100) / 100;

    if (!esExeq && (!Number.isFinite(totalFinal) || totalFinal <= 0)) {
      return {
        ok: false,
        error: "Ingresa el valor del pedido en USD (mayor a $0.00) para registrarlo en Ventas.",
      };
    }

    const estRaw = String(datos.estadoInicial || "NUEVO_POR_CONFIRMAR").toUpperCase();
    const esPagoConfirmado =
      datos.estadoPagoTipo === "CONFIRMADO" ||
      estRaw === "NUEVO_CONFIRMADO" ||
      estRaw === "PAGADO" ||
      estRaw === "APROBADA";
    const esCreditoPendiente =
      !esExeq &&
      !esPagoConfirmado &&
      Boolean(datos.esClienteCredito && datos.clienteId);

    const estadoInicial = esExeq
      ? "CONVENIO_IESS"
      : esCreditoPendiente
        ? "CREDITO_PENDIENTE"
        : esPagoConfirmado
          ? estRaw === "NUEVO_POR_CONFIRMAR"
            ? "NUEVO_CONFIRMADO"
            : estRaw
          : estRaw === "NUEVO_CONFIRMADO"
            ? "NUEVO_POR_CONFIRMAR"
            : estRaw;

    const metodoPagoFinal = esExeq
      ? "convenio"
      : esCreditoPendiente
        ? "CREDITO"
        : datos.metodoPago?.trim() || "manual";
    const enviarATaller = esExeq || esPagoConfirmado || esCreditoPendiente;

    const resCrear = await crearOActualizarPedidoOperadorAction({
      negocio: neg,
      origenTipo: esExeq ? "EXEQUIALES_LLAMADA" : datos.origenTipo,
      clasificacionPedido: datos.clasificacionPedido,
      fechaEntrega: datos.fechaEntrega,
      franjaHoraria: datos.franjaHoraria ?? undefined,
      horaEspecifica: datos.horaEspecifica ?? undefined,
      productoResumen: datos.productoResumen,
      items: datos.items,
      clienteId: datos.clienteId ?? null,
      clienteSolicita: datos.clienteSolicita,
      clienteTelefono: datos.clienteTelefono,
      destinatarioFallecido: datos.destinatarioFallecido,
      salaServicio: datos.salaServicio ?? undefined,
      ubicacionEntrega: datos.ubicacionEntrega,
      enlaceMapa: datos.enlaceMapa ?? undefined,
      retiroEnLocal: datos.retiroEnLocal,
      dedicatoria: datos.dedicatoria,
      observaciones: datos.observaciones,
      totalUsd: totalFinal,
      estadoPago: estadoInicial,
      metodoPago: metodoPagoFinal,
      enviarATaller,
      enviarSegunFecha: true,
    });

    if (!resCrear.ok) return resCrear;

    // Fijar el estado inicial, método de pago, valor total y cliente vinculado en com_orden_taller
    try {
      const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
      const supabase = await crearClienteServidor();
      const db: any = crearClienteAdmin() ?? supabase;
      await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .update({
          ota_estado_pago: estadoInicial,
          ota_metodo_pago: metodoPagoFinal,
          ota_total_usd: totalFinal,
          ...(datos.clienteId && /^[0-9a-f-]{36}$/i.test(datos.clienteId)
            ? { ota_cliente_id: datos.clienteId }
            : {}),
          ota_actualizado_en: new Date().toISOString(),
        })
        .eq("ota_id", resCrear.ordenId)
        .eq("ota_negocio", neg);
    } catch {
      // No bloquear creación si falla el ajuste de metadata
    }

    revalidarRutasTienda(neg);
    return {
      ok: true,
      ordenId: resCrear.ordenId,
      codigo: resCrear.codigo,
      estado: estadoInicial,
      datos: { ...datos, estadoInicial, totalUsd: totalFinal },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error creando pedido con ARIA",
    };
  }
}

export interface OpcionMensajeTarjetaIa {
  titulo: string;
  texto: string;
}

function sugerirEmojisLocalPorContexto(texto: string, ocasion?: string): string[] {
  const fuente = `${texto} ${ocasion || ""}`.toLowerCase();
  const res: string[] = [];
  const agregar = (...items: string[]) => {
    for (const it of items) {
      if (!res.includes(it) && res.length < 8) res.push(it);
    }
  };

  if (/cumple|años|anos|feliz d[ií]a|velita|celebr/.test(fuente)) {
    agregar("🎂", "🎉", "💐", "✨", "🥂", "🎈", "❤️");
  }
  if (/amor|enamor|novi|espos|te amo|te quiero|coraz[oó]n|vida m[ií]a|mi amor|pareja/.test(fuente)) {
    agregar("❤️", "🌹", "✨", "🥰", "💫", "💕", "💐");
  }
  if (/aniversario|bodas|juntos|meses|a[nñ]os juntos/.test(fuente)) {
    agregar("🥂", "❤️", "🌹", "✨", "💍", "💕", "💐");
  }
  if (/gracia|agradec|apoyo|ayuda|gratitud/.test(fuente)) {
    agregar("🙏", "💐", "✨", "🤍", "🌸", "💛");
  }
  if (/mam[aá]|madre|pap[aá]|familia|abuel|hermana|hermano/.test(fuente)) {
    agregar("💐", "❤️", "🌸", "✨", "🤗", "🤍");
  }
  if (/perd[oó]n|disculp|reconcili|lo siento|volver/.test(fuente)) {
    agregar("🤍", "🌹", "✨", "🙏", "❤️", "🕊️");
  }
  if (/amig|amistad|c[oó]mplice/.test(fuente)) {
    agregar("🌸", "✨", "🥂", "💛", "🤗", "💐");
  }
  if (/gradu|logro|[eé]xito|felicita|ascenso|meta/.test(fuente)) {
    agregar("🎉", "🥂", "✨", "🌟", "💐", "👏");
  }

  agregar("💐", "✨", "❤️", "🌸", "🌹", "🤍");
  return res.slice(0, 7);
}

function corregirYEstructurarMensajeLocal(raw: string): string {
  let texto = String(raw || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
  if (!texto) return "";

  const correcciones: Array<[RegExp, string]> = [
    [/\bcumpleanos\b/gi, "cumpleaños"],
    [/\bcorazon\b/gi, "corazón"],
    [/\bdia\b/gi, "día"],
    [/\bdias\b/gi, "días"],
    [/\btambien\b/gi, "también"],
    [/\bmas\b/gi, "más"],
    [/\bestas\b/gi, "estás"],
    [/\baca\b/gi, "acá"],
    [/\basi\b/gi, "así"],
    [/\bmama\b/gi, "mamá"],
    [/\bpapa\b/gi, "papá"],
    [/\bperdon\b/gi, "perdón"],
    [/\bexito\b/gi, "éxito"],
    [/\bexitos\b/gi, "éxitos"],
    [/\bbendicion\b/gi, "bendición"],
    [/\bbendiciones\b/gi, "bendiciones"],
    [/\bsueno\b/gi, "sueño"],
    [/\bsuenos\b/gi, "sueños"],
    [/\bcarino\b/gi, "cariño"],
    [/\bcompanero\b/gi, "compañero"],
    [/\bcompanera\b/gi, "compañera"],
    [/\bincreible\b/gi, "increíble"],
    [/\bunico\b/gi, "único"],
    [/\bunica\b/gi, "única"],
    [/\bmagico\b/gi, "mágico"],
    [/\bmagica\b/gi, "mágica"],
    [/\bfelicidad\b/gi, "felicidad"],
  ];

  for (const [rx, rep] of correcciones) {
    texto = texto.replace(rx, (m) =>
      m[0] && m[0] === m[0].toUpperCase()
        ? rep.charAt(0).toUpperCase() + rep.slice(1)
        : rep
    );
  }

  // Limpiar espacios antes de puntuación y asegurar espacio después
  texto = texto
    .replace(/\s+([.,!?;:])/g, "$1")
    .replace(/([.,!?;:])([^\s\n.,!?;:])/g, "$1 $2");

  // Separar en frases limpias con saltos de línea equilibrados para la cartulina vertical
  const oraciones = texto
    .split(/\n+/)
    .flatMap((bloque) => bloque.split(/(?<=[.!?])\s+/))
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));

  const lineas: string[] = [];
  for (const oracion of oraciones) {
    if (oracion.length <= 58) {
      lineas.push(oracion);
    } else {
      const partes = oracion.split(/,\s+/);
      let actual = "";
      for (let i = 0; i < partes.length; i++) {
        const frag = partes[i]! + (i < partes.length - 1 ? "," : "");
        if (!actual) {
          actual = frag;
        } else if ((actual + " " + frag).length <= 56) {
          actual = `${actual} ${frag}`;
        } else {
          lineas.push(actual.trim());
          actual = frag;
        }
      }
      if (actual.trim()) lineas.push(actual.trim());
    }
  }

  return lineas.join("\n");
}

function generarOpcionesLocales(params: {
  mensajeBase: string;
  ocasion: string;
  destinatario: string;
  ideaBreve: string;
}): OpcionMensajeTarjetaIa[] {
  const nombre = params.destinatario.trim();
  const saludo = nombre ? `${nombre},\n` : "";
  const baseLimpio = corregirYEstructurarMensajeLocal(params.mensajeBase);

  if (baseLimpio.length >= 12) {
    return [
      {
        titulo: "Natural y bien estructurada",
        texto: baseLimpio,
      },
      {
        titulo: "Más cálida y emotiva",
        texto: `${saludo}${baseLimpio}\nGracias por hacer cada momento tan especial.`,
      },
    ];
  }

  const oc = `${params.ocasion} ${params.ideaBreve}`.toLowerCase();
  if (/cumple/.test(oc)) {
    return [
      {
        titulo: "Cálida y alegre",
        texto: `${saludo}¡Feliz cumpleaños!\nQue este nuevo año te regale salud,\ncalma y mil motivos para sonreír.`,
      },
      {
        titulo: "Emotiva y cercana",
        texto: `${saludo}Hoy celebro tu vida y todo lo hermoso\nque compartes con quienes te rodean.\nQue se cumplan todos tus sueños.`,
      },
    ];
  }
  if (/aniversario/.test(oc)) {
    return [
      {
        titulo: "Romántica y sincera",
        texto: `${saludo}Feliz aniversario.\nGracias por cada risa, cada abrazo\ny por caminar a mi lado cada día.`,
      },
      {
        titulo: "Poética",
        texto: `${saludo}Un año más eligiendo compartir\nmi vida contigo.\nLo mejor de mi historia eres tú.`,
      },
    ];
  }
  if (/gracia|agradec/.test(oc)) {
    return [
      {
        titulo: "Sincera y directa",
        texto: `${saludo}Muchas gracias por tu apoyo\ny por estar siempre presente.\nEste detalle lleva toda mi gratitud.`,
      },
      {
        titulo: "Cálida",
        texto: `${saludo}Hay gestos que nunca se olvidan.\nGracias de corazón por tu tiempo,\ntu cariño y tu generosidad.`,
      },
    ];
  }
  if (/perd[oó]n|reconcili/.test(oc)) {
    return [
      {
        titulo: "Honesta y cercana",
        texto: `${saludo}Lo siento de corazón.\nValoro muchísimo lo que tenemos\ny quiero hacer las cosas bien contigo.`,
      },
      {
        titulo: "Dulce y conciliadora",
        texto: `${saludo}Estas flores llevan mis disculpas\ny todo el cariño que siento por ti.\nHablemos cuando estés lista.`,
      },
    ];
  }
  if (/amig|amistad/.test(oc)) {
    return [
      {
        titulo: "Cercana y alegre",
        texto: `${saludo}Gracias por ser una amistad\ntan genuina y luminosa.\nQué suerte tenerte en mi vida.`,
      },
      {
        titulo: "Especial",
        texto: `${saludo}Un pequeño detalle para recordarte\ncuánto te aprecio y lo valiosa\nque es nuestra amistad.`,
      },
    ];
  }
  if (/mam[aá]|familia/.test(oc)) {
    return [
      {
        titulo: "Tierna y agradecida",
        texto: `${saludo}Gracias por tu amor incondicional\ny por ser siempre mi mayor refugio.\nTe quiero con todo mi corazón.`,
      },
      {
        titulo: "Cálida",
        texto: `${saludo}Cada flor lleva un abrazo enorme\ny toda la gratitud por lo mucho\nque significas para mí.`,
      },
    ];
  }
  if (/felicita|logro|gradu/.test(oc)) {
    return [
      {
        titulo: "Orgullosa y alegre",
        texto: `${saludo}¡Muchas felicidades por este gran logro!\nTu esfuerzo y dedicación hoy brillan.\nQue vengan muchos éxitos más.`,
      },
      {
        titulo: "Inspiradora",
        texto: `${saludo}Celebro contigo este paso tan merecido.\nQue cada nueva meta te encuentre\ncon la misma pasión y alegría.`,
      },
    ];
  }

  return [
    {
      titulo: "Romántica y cercana",
      texto: `${saludo}Estas flores llevan todo mi cariño.\nPensarte siempre me regala una sonrisa\ny hace mis días más bonitos.`,
    },
    {
      titulo: "Profunda y emotiva",
      texto: `${saludo}Con todo mi amor, hoy y siempre.\nGracias por llenar mi vida de luz\ny de momentos inolvidables.`,
    },
  ];
}

/**
 * Asistente IA público para redactar 2 opciones de dedicatoria, corregir ortografía,
 * estructurar saltos de línea estéticos para cartulina y sugerir emojis acordes al mensaje.
 */
export async function asistirMensajeTarjetaIaAction(entrada: {
  modo: "sugerir_opciones" | "corregir_y_estructurar";
  mensajeBase?: string;
  ocasion?: string;
  destinatario?: string;
  ideaBreve?: string;
  negocio?: string;
}): Promise<
  | {
      ok: true;
      opciones: OpcionMensajeTarjetaIa[];
      emojisSugeridos: string[];
      origenIa: "gemini" | "openai" | "local";
    }
  | { ok: false; error: string }
> {
  try {
    const modo = entrada.modo === "corregir_y_estructurar" ? "corregir_y_estructurar" : "sugerir_opciones";
    const mensajeBase = String(entrada.mensajeBase || "").trim().slice(0, 900);
    const ocasion = String(entrada.ocasion || "").trim().slice(0, 120);
    const destinatario = String(entrada.destinatario || "").trim().slice(0, 100);
    const ideaBreve = String(entrada.ideaBreve || "").trim().slice(0, 260);

    if (modo === "corregir_y_estructurar" && mensajeBase.length < 3) {
      return { ok: false, error: "Escribe primero tu mensaje para poder corregirlo y ordenarlo." };
    }
    if (modo === "sugerir_opciones" && !mensajeBase && !ocasion && !ideaBreve) {
      return { ok: false, error: "Elige una ocasión o escribe una breve idea para crear tus opciones." };
    }

    const prompt =
      modo === "corregir_y_estructurar"
        ? `Eres un editor experto en tarjetas de floristería en español (Ecuador/Latinoamérica).
Tu tarea es tomar el siguiente mensaje escrito por un cliente, SIN cambiar su esencia ni inventar datos que no dijo:
1. Corrige ortografía, tildes, mayúsculas y puntuación.
2. Estructura el mensaje en frases cortas y armoniosas separadas con saltos de línea ("\\n") para que se vea elegante y balanceado impreso en una tarjeta vertical de 11x16 cm (máximo ~35-48 caracteres por línea donde suene natural).
3. Sugiere entre 5 y 7 emojis apropiados y de buen gusto según el tono del mensaje (NO los metas a la fuerza en el texto si el cliente no los puso; devuélvelos aparte en emojisSugeridos).

Responde EXCLUSIVAMENTE un JSON válido sin markdown:
{
  "opciones": [
    { "titulo": "Texto corregido y estructurado", "texto": "..." }
  ],
  "emojisSugeridos": ["❤️", "✨", "..."]
}

Destinatario (referencia): "${destinatario || "No especificado"}"
Mensaje original del cliente:
"""
${mensajeBase}
"""`
        : `Eres un redactor creativo de tarjetas florales en español natural y elegante (Ecuador/Latinoamérica).
Crea EXACTAMENTE 2 opciones distintas de dedicatoria para una tarjeta impresa de 11x16 cm:
- Si el cliente escribió un mensaje base, respeta su intención/sentimiento y crea 2 versiones pulidas (una más cercana/natural y otra un poco más emotiva/poética).
- Si no escribió mensaje base, crea 2 opciones genuinas para la ocasión indicada (sin sonar robótico ni cliché).
- Ortografía y tildes impecables en español.
- Estructura cada opción con saltos de línea ("\\n") bien pensados por frases para que luzca estético y centrado en la tarjeta.
- Longitud ideal por opción: 3 a 5 líneas breves (máximo ~220 caracteres). No incluyas "Para:" ni firma al final.
- Sugiere entre 5 y 7 emojis útiles y de buen gusto según el mensaje en "emojisSugeridos" (sin saturar los textos).

Responde EXCLUSIVAMENTE un JSON válido sin markdown:
{
  "opciones": [
    { "titulo": "Cálida y cercana", "texto": "..." },
    { "titulo": "Emotiva y poética", "texto": "..." }
  ],
  "emojisSugeridos": ["❤️", "🌹", "..."]
}

Ocasión: "${ocasion || "Especial"}"
Destinatario (referencia): "${destinatario || "No especificado"}"
Detalle o idea extra: "${ideaBreve || "Ninguno"}"
Mensaje base del cliente:
"""
${mensajeBase || "(Sin mensaje base, redactar según la ocasión)"}
"""`;

    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ""
    ).trim();
    const openaiKey = (process.env.OPENAI_API_KEY || "").trim();

    let jsonIa: Record<string, any> | null = null;
    let origenIa: "gemini" | "openai" | "local" = "local";

    if (geminiKey) {
      for (const modelo of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  temperature: modo === "corregir_y_estructurar" ? 0.15 : 0.65,
                  responseMimeType: "application/json",
                },
              }),
              signal: AbortSignal.timeout(14000),
            }
          );
          if (resp.ok) {
            const payload: any = await resp.json().catch(() => null);
            const rawTxt = String(payload?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
            const matchJson = rawTxt.match(/\{[\s\S]*\}/);
            if (matchJson) {
              jsonIa = JSON.parse(matchJson[0]) as Record<string, any>;
              origenIa = "gemini";
              break;
            }
          }
        } catch {
          // Intentar siguiente modelo o proveedor
        }
      }
    }

    if (!jsonIa && openaiKey) {
      try {
        const resp = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            temperature: modo === "corregir_y_estructurar" ? 0.15 : 0.65,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: prompt }],
          }),
          signal: AbortSignal.timeout(14000),
        });
        if (resp.ok) {
          const payload: any = await resp.json().catch(() => null);
          const rawTxt = String(payload?.choices?.[0]?.message?.content || "").trim();
          const matchJson = rawTxt.match(/\{[\s\S]*\}/);
          if (matchJson) {
            jsonIa = JSON.parse(matchJson[0]) as Record<string, any>;
            origenIa = "openai";
          }
        }
      } catch {
        // Respaldo determinístico local
      }
    }

    if (jsonIa && Array.isArray(jsonIa.opciones) && jsonIa.opciones.length > 0) {
      const opcionesLimpias: OpcionMensajeTarjetaIa[] = jsonIa.opciones
        .map((op: any, idx: number) => ({
          titulo: String(op?.titulo || (idx === 0 ? "Opción 1" : "Opción 2")).trim(),
          texto: String(op?.texto || "").replace(/\\n/g, "\n").trim(),
        }))
        .filter((op: OpcionMensajeTarjetaIa) => op.texto.length > 0)
        .slice(0, modo === "corregir_y_estructurar" ? 1 : 2);

      if (opcionesLimpias.length > 0) {
        const emojisIa = Array.isArray(jsonIa.emojisSugeridos)
          ? jsonIa.emojisSugeridos
              .map((em: any) => String(em || "").trim())
              .filter((em: string) => em.length > 0 && em.length <= 8)
              .slice(0, 7)
          : [];
        return {
          ok: true,
          opciones: opcionesLimpias,
          emojisSugeridos:
            emojisIa.length > 0
              ? emojisIa
              : sugerirEmojisLocalPorContexto(opcionesLimpias[0]!.texto, ocasion),
          origenIa,
        };
      }
    }

    // Respaldo determinístico garantizado (nunca falla aunque no haya API key en el entorno)
    const opcionesFallback =
      modo === "corregir_y_estructurar"
        ? [
            {
              titulo: "Texto corregido y estructurado",
              texto: corregirYEstructurarMensajeLocal(mensajeBase),
            },
          ]
        : generarOpcionesLocales({ mensajeBase, ocasion, destinatario, ideaBreve });

    return {
      ok: true,
      opciones: opcionesFallback,
      emojisSugeridos: sugerirEmojisLocalPorContexto(
        mensajeBase || opcionesFallback[0]?.texto || "",
        ocasion || ideaBreve
      ),
      origenIa: "local",
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo consultar el asistente de redacción.",
    };
  }
}

// =====================================================================================
// Asistente de confirmación de entrega (cliente, desde el enlace de la tarjeta)
// =====================================================================================

/** Registra una nota interna y una alerta en el chat del pedido (si el pedido tiene chat). */
async function registrarAvisoEnChatDelPedido(params: {
  conversacionId: string | null | undefined;
  negocio: string;
  autor: string;
  contenido: string;
  tipoNota: string;
  alerta?: { tipo: string; motivo: string } | null;
}): Promise<void> {
  const convId = String(params.conversacionId || "");
  if (!/^[0-9a-f-]{36}$/i.test(convId)) return;
  const { crearClienteAdmin } = await import("@eco/supabase/servidor");
  const db: any = crearClienteAdmin();
  if (!db) return;
  const agentes = db.schema("comun_agentes");
  await agentes.from("agc_mensaje").insert({
    msg_negocio: params.negocio,
    msg_conversacion_id: convId,
    msg_origen: "NOTA_INTERNA",
    msg_autor_nombre: params.autor,
    msg_contenido: params.contenido,
    msg_tipo_contenido: "TEXTO",
    msg_estado_entrega: "ENTREGADO",
    msg_detalle_mensaje: { tipo_nota: params.tipoNota },
  });
  if (params.alerta) {
    const { data: cnv } = await agentes
      .from("agc_conversacion")
      .select("cnv_detalle_conversacion, cnv_no_leidos_asesora")
      .eq("cnv_id", convId)
      .maybeSingle();
    const det = (cnv?.cnv_detalle_conversacion ?? {}) as Record<string, any>;
    const datosVenta = (det.datos_venta ?? {}) as Record<string, any>;
    await agentes
      .from("agc_conversacion")
      .update({
        cnv_detalle_conversacion: {
          ...det,
          datos_venta: {
            ...datosVenta,
            alertaAtencionHumana: true,
            alertaAtencionHumanaTipo: params.alerta.tipo,
            alertaAtencionHumanaMotivo: params.alerta.motivo,
            alertaAtencionHumanaRevisada: false,
          },
        },
        cnv_no_leidos_asesora: Math.max(Number(cnv?.cnv_no_leidos_asesora || 0), 1),
        cnv_actualizado_en: new Date().toISOString(),
      })
      .eq("cnv_id", convId);
  }
}

/**
 * El cliente pide cambiar la fecha/hora o la dirección desde el enlace de su tarjeta.
 * No se cambia el pedido: se avisa al equipo (nota + alerta en el chat y notificación),
 * porque la fecha se coordina con el vendedor y la dirección puede cambiar la tarifa de entrega.
 * Funciona con la orden de taller o con la reserva (proforma) si aún no pasa al taller.
 */
export async function solicitarCambioEntregaClienteAction(entrada: {
  tokenEdicion: string;
  tipo: "FECHA" | "DIRECCION";
  fechaEntrega?: string | null;
  franjaHoraria?: string | null;
  direccion?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const tokenVista = verificarTokenEdicionTarjetaServidor(entrada.tokenEdicion);
    if (!tokenVista) return { ok: false, error: "Enlace sin permisos. Abre el enlace exclusivo de tu pedido." };
    const srv = await import("./pedido-chat-servidor");
    const pedido = await srv.buscarPedidoDeTarjeta(tokenVista);
    if (!pedido) return { ok: false, error: "No encontramos tu pedido. Escríbenos por WhatsApp." };
    const base = srv.datosBasePedido(pedido);

    const { formatearFechaConDiaSemanaEspanol, franjaHoraEnTextoNatural } = await import("./omnicanal");
    let detalleTexto = "";
    if (entrada.tipo === "FECHA") {
      const f = String(entrada.fechaEntrega || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return { ok: false, error: "Elige la nueva fecha." };
      const franjaTxt = franjaHoraEnTextoNatural(entrada.franjaHoraria || "") || String(entrada.franjaHoraria || "");
      detalleTexto = `cambiar la entrega al ${formatearFechaConDiaSemanaEspanol(f)}${franjaTxt ? `, ${franjaTxt}` : ""}`;
    } else {
      const dir = String(entrada.direccion || "").trim();
      if (dir.length < 6) return { ok: false, error: "Escribe la nueva dirección o pega el enlace del mapa." };
      detalleTexto = `${base.direccion ? "cambiar la dirección de entrega a" : "entregar en"}: "${dir.slice(0, 400)}"`;
    }

    const solicitud = {
      tipo: entrada.tipo,
      fechaEntrega: entrada.fechaEntrega || null,
      franjaHoraria: entrada.franjaHoraria || null,
      direccion: entrada.direccion || null,
      creadoEn: new Date().toISOString(),
      estado: "PENDIENTE",
    };
    await srv
      .actualizarPedidoDeTarjeta(pedido, {
        detalle: (det) => ({
          ...det,
          solicitudes_cambio_cliente: [
            ...(Array.isArray(det.solicitudes_cambio_cliente) ? det.solicitudes_cambio_cliente : []),
            solicitud,
          ].slice(-20),
        }),
      })
      .catch(() => {});

    const codigo = base.codigo;
    const negocio = base.negocio;
    const motivo =
      entrada.tipo === "FECHA"
        ? `El cliente pide ${detalleTexto} (pedido ${codigo}). Coordinar y confirmarle.`
        : `El cliente pide ${detalleTexto} (pedido ${codigo}). Revisar si cambia la tarifa de entrega y confirmarle.`;
    const chatPedido = await srv
      .resolverChatWhatsappDePedido({ ota: pedido.ota, prf: pedido.prf, negocio })
      .catch(() => null);
    await registrarAvisoEnChatDelPedido({
      conversacionId: chatPedido?.conversacionId,
      negocio,
      autor: "Cliente · Solicitud de cambio",
      contenido: `${entrada.tipo === "FECHA" ? "📅" : "📍"} ${motivo}`,
      tipoNota: "SOLICITUD_CAMBIO_ENTREGA_CLIENTE",
      alerta: { tipo: "CAMBIO_ENTREGA_CLIENTE", motivo },
    }).catch(() => {});
    await notificarPersonalTallerODespacho({
      negocio,
      titulo: `✏️ Cambio solicitado por el cliente (${codigo})`,
      contenidoHtml: `<p>${motivo}</p>`,
      urlAccion: "/panel/conversaciones",
      roles: ["SUPERADMIN", "ADMINISTRADOR", "OPERADOR", "VENTAS"],
      claveReferencia: `cambio-entrega-${tokenVista}-${Date.now()}`,
    }).catch(() => {});
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo enviar la solicitud." };
  }
}

/**
 * El cliente confirma los datos de entrega. Queda registrado en el pedido (orden de taller o
 * reserva) y en el chat, y se le envía por WhatsApp el enlace para revisar o solicitar cambios.
 */
export async function confirmarDatosEntregaClienteAction(entrada: {
  tokenEdicion: string;
}): Promise<{ ok: boolean; error?: string; whatsappEnviado?: boolean; confirmadoEn?: string }> {
  try {
    const tokenVista = verificarTokenEdicionTarjetaServidor(entrada.tokenEdicion);
    if (!tokenVista) return { ok: false, error: "Enlace sin permisos. Abre el enlace exclusivo de tu pedido." };
    const srv = await import("./pedido-chat-servidor");
    const pedido = await srv.buscarPedidoDeTarjeta(tokenVista);
    if (!pedido) return { ok: false, error: "No encontramos tu pedido. Escríbenos por WhatsApp." };
    const base = srv.datosBasePedido(pedido);

    const ahora = new Date().toISOString();
    // Si la dirección o el mapa estaban solo en el chat o en la reserva, el cliente los acaba de
    // confirmar: se copian al pedido para que el taller y el repartidor los tengan.
    const ubic = base.retiroEnLocal ? null : await srv.obtenerUbicacionEntregaPedido(pedido).catch(() => null);
    const copiarDireccion = Boolean(ubic?.desdeRespaldo && ubic.direccion && !base.direccion);
    const copiarMapa = Boolean(ubic?.desdeRespaldo && ubic.enlaceMapa && !base.enlaceMapa);
    await srv.actualizarPedidoDeTarjeta(pedido, {
      detalle: (det) => ({
        ...det,
        confirmacion_entrega_cliente: {
          confirmadoEn: ahora,
          ...(copiarDireccion || copiarMapa ? { ubicacionCopiadaDelChat: true } : {}),
        },
      }),
      direccion: copiarDireccion ? ubic!.direccion : null,
      enlaceMapa: copiarMapa ? ubic!.enlaceMapa : null,
    });

    const { formatearFechaConDiaSemanaEspanol, franjaHoraEnTextoNatural } = await import("./omnicanal");
    const codigo = base.codigo;
    const negocio = base.negocio;
    const fecha = base.fechaEntrega ? formatearFechaConDiaSemanaEspanol(base.fechaEntrega) : "";
    const franja = franjaHoraEnTextoNatural(base.franjaHoraria || "") || "";
    const lugar = base.retiroEnLocal
      ? "Retiro en tienda"
      : String(ubic?.direccion || base.direccion || "").split("\n")[0]!.trim();
    const resumen = [fecha && `${fecha}${franja ? `, ${franja}` : ""}`, lugar].filter(Boolean).join(" · ");

    const chatPedido = await srv
      .resolverChatWhatsappDePedido({ ota: pedido.ota, prf: pedido.prf, negocio })
      .catch(() => null);
    await registrarAvisoEnChatDelPedido({
      conversacionId: chatPedido?.conversacionId,
      negocio,
      autor: "Cliente · Datos de entrega",
      contenido: `✅ El cliente confirmó los datos de entrega del pedido ${codigo}${resumen ? `: ${resumen}` : ""}.`,
      tipoNota: "CONFIRMACION_ENTREGA_CLIENTE",
    }).catch(() => {});

    // WhatsApp al cliente con el enlace para revisar o solicitar cambios.
    let whatsappEnviado = false;
    const convId = String(chatPedido?.conversacionId || "");
    if (chatPedido?.canal === "whatsapp" && /^[0-9a-f-]{36}$/i.test(convId)) {
      try {
        const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
        const db: any = crearClienteAdmin();
        const { data: aria } = db
          ? await db
              .schema("comun_configuracion")
              .from("cfg_aria")
              .select("ari_detalle_aria")
              .eq("ari_negocio", negocio)
              .is("ari_eliminado_en", null)
              .limit(1)
              .maybeSingle()
          : { data: null };
        const tokenWa = String(aria?.ari_detalle_aria?.ycloud_webhook_token || "").trim();
        if (tokenWa) {
          const dominio = String(process.env.NEXT_PUBLIC_SITE_URL || "https://www.tinkay.net").replace(/\/+$/, "");
          const enlace = `${dominio}/tarjeta-editar/${entrada.tokenEdicion}`;
          const esCondol = ["CONDOLENCIAS", "EXEQUIALES"].includes(base.clasificacion);
          const texto =
            `${esCondol ? "" : "✅ "}Gracias, sus datos de entrega quedaron confirmados` +
            (resumen ? `:\n${resumen}` : ".") +
            `\n\nSi necesita revisarlos o solicitar un cambio, puede hacerlo aquí:\n${enlace}`;
          const supabase = await crearClienteServidor();
          const { data: resWa } = await (supabase.schema("comun_comercio") as any).rpc(
            "com_fn_omnicanal_enviar_respuesta_sistema_whatsapp",
            {
              p_token: tokenWa,
              p_conversacion_id: convId,
              p_texto: texto,
              p_imagen_url: null,
              p_inbound_message_id: null,
            }
          );
          whatsappEnviado = Boolean(resWa?.ok);
        }
      } catch {
        whatsappEnviado = false;
      }
    }
    return { ok: true, whatsappEnviado, confirmadoEn: ahora };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo confirmar." };
  }
}

/**
 * Obtiene el saludo personalizado ("Santiago" si el nombre está confirmado en la ficha del cliente,
 * o "Estimada/o Cliente" en caso contrario) y el ID de conversación vinculado a una orden.
 */
export async function obtenerContextoConfirmacionEntregaAction(entrada: {
  negocio: string;
  ordenTallerId?: string | null;
  codigoOrden?: string | null;
  conversacionId?: string | null;
}): Promise<{
  ok: true;
  conversacionId: string | null;
  nombreCliente: string;
  nombreConfirmado: boolean;
  nombreSaludo: string | null;
  costoDeliveryEstimadoUsd: number | null;
  costoDeliveryRealActualUsd: number | null;
  /** Código del pedido que se marcará como entregado (null si el chat no tiene pedido). */
  pedidoCodigo?: string | null;
  /** Se abrió desde un chat que no tiene ningún pedido registrado. */
  sinPedido?: boolean;
}> {
  try {
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const db: any = crearClienteAdmin() ?? (await crearClienteServidor());
    if (!db) {
      return {
        ok: true,
        conversacionId: entrada.conversacionId ?? null,
        nombreCliente: "",
        nombreConfirmado: false,
        nombreSaludo: null,
        costoDeliveryEstimadoUsd: null,
        costoDeliveryRealActualUsd: null,
      };
    }

    let ota: any = null;
    if (entrada.ordenTallerId) {
      const { data } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("ota_codigo, ota_conversacion_id, ota_proforma_id, ota_cliente_solicita, ota_detalle_orden")
        .eq("ota_id", entrada.ordenTallerId)
        .maybeSingle();
      ota = data;
    } else if (entrada.codigoOrden) {
      const { data } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("ota_codigo, ota_conversacion_id, ota_proforma_id, ota_cliente_solicita, ota_detalle_orden")
        .eq("ota_codigo", entrada.codigoOrden)
        .is("ota_eliminado_en", null)
        .limit(1)
        .maybeSingle();
      ota = data;
    } else if (entrada.conversacionId && /^[0-9a-f-]{36}$/i.test(entrada.conversacionId.trim())) {
      // Desde el chat sin pedido elegido: el mismo que marcará la confirmación (último activo del chat).
      const { data } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select("ota_codigo, ota_conversacion_id, ota_proforma_id, ota_cliente_solicita, ota_detalle_orden")
        .eq("ota_conversacion_id", entrada.conversacionId.trim())
        .is("ota_eliminado_en", null)
        .neq("ota_estado_taller", "ANULADO")
        .order("ota_creado_en", { ascending: false })
        .limit(1)
        .maybeSingle();
      ota = data;
    }
    const pedidoCodigo = ota ? String(ota.ota_codigo || entrada.codigoOrden || "").trim() || null : null;
    const sinPedido = !ota && !entrada.ordenTallerId && Boolean(entrada.conversacionId);

    const convId =
      String(
        entrada.conversacionId ||
          ota?.ota_conversacion_id ||
          ota?.ota_detalle_orden?.conversacion_id ||
          ""
      ).trim() || null;
    let nombreCliente = String(ota?.ota_cliente_solicita || "").trim();
    let nombreConfirmado = false;
    let nombreSaludo: string | null = null;

    const detOta = (ota?.ota_detalle_orden ?? {}) as Record<string, any>;
    let costoDeliveryRealActualUsd: number | null =
      detOta.costo_delivery_real_usd != null && Number.isFinite(Number(detOta.costo_delivery_real_usd))
        ? Math.round(Number(detOta.costo_delivery_real_usd) * 100) / 100
        : null;
    let costoDeliveryEstimadoUsd: number | null =
      detOta.costo_envio_usd != null && Number.isFinite(Number(detOta.costo_envio_usd))
        ? Math.round(Number(detOta.costo_envio_usd) * 100) / 100
        : null;

    if (ota?.ota_proforma_id) {
      const { data: prf } = await db
        .schema("comun_comercio")
        .from("com_proforma")
        .select("prf_detalle_proforma")
        .eq("prf_id", ota.ota_proforma_id)
        .maybeSingle();
      const detPrf = (prf?.prf_detalle_proforma ?? {}) as Record<string, any>;
      const logPrf = (detPrf.logistica_entrega ?? {}) as Record<string, any>;
      if (
        costoDeliveryRealActualUsd === null &&
        (detPrf.costo_delivery_real_usd != null || logPrf.costo_delivery_real_usd != null)
      ) {
        const val = Number(detPrf.costo_delivery_real_usd ?? logPrf.costo_delivery_real_usd);
        if (Number.isFinite(val) && val >= 0) {
          costoDeliveryRealActualUsd = Math.round(val * 100) / 100;
        }
      }
      if (costoDeliveryEstimadoUsd === null) {
        const est = Number(detPrf.total_flete ?? logPrf.costo_envio_usd ?? NaN);
        if (Number.isFinite(est) && est >= 0) {
          costoDeliveryEstimadoUsd = Math.round(est * 100) / 100;
        }
      }
    }

    if (convId && /^[0-9a-f-]{36}$/i.test(convId)) {
      const { data: cnv } = await db
        .schema("comun_agentes")
        .from("agc_conversacion")
        .select("cnv_remitente_nombre, cnv_detalle_conversacion")
        .eq("cnv_id", convId)
        .maybeSingle();
      const detCnv = (cnv?.cnv_detalle_conversacion ?? {}) as Record<string, any>;
      const ficha = detCnv.ficha_cliente;
      if (ficha) {
        nombreCliente = String(
          ficha.nombrePersonalizado || nombreCliente || cnv?.cnv_remitente_nombre || ""
        ).trim();
        nombreConfirmado = Boolean(ficha.nombreConfirmado);
        nombreSaludo = String(ficha.nombreSaludo || "").trim() || null;
      } else if (!nombreCliente) {
        nombreCliente = String(cnv?.cnv_remitente_nombre || "").trim();
      }
      if (costoDeliveryEstimadoUsd === null && detCnv.datos_venta?.costoEnvio != null) {
        const est = Number(detCnv.datos_venta.costoEnvio);
        if (Number.isFinite(est) && est >= 0) {
          costoDeliveryEstimadoUsd = Math.round(est * 100) / 100;
        }
      }
    }

    return {
      ok: true,
      conversacionId: convId,
      nombreCliente,
      nombreConfirmado,
      nombreSaludo,
      costoDeliveryEstimadoUsd,
      costoDeliveryRealActualUsd,
      pedidoCodigo,
      sinPedido,
    };
  } catch {
    return {
      ok: true,
      conversacionId: entrada.conversacionId ?? null,
      nombreCliente: "",
      nombreConfirmado: false,
      nombreSaludo: null,
      costoDeliveryEstimadoUsd: null,
      costoDeliveryRealActualUsd: null,
    };
  }
}

/**
 * Registra la foto de entrega en la orden de taller, la marca como ENTREGADO y,
 * opcionalmente, envía la foto + mensaje "Confirma entrega" al WhatsApp del cliente.
 */
export async function registrarFotoEntregaPedidoYConfirmarAction(entrada: {
  negocio: string;
  ordenTallerId?: string | null;
  codigoOrden?: string | null;
  conversacionId?: string | null;
  fotoUrl: string;
  costoDeliveryRealUsd: number;
  enviarConfirmacionWhatsapp: boolean;
  mensajeConfirmacion: string;
}): Promise<
  | {
      ok: true;
      whatsappEnviado: boolean;
      aviso?: string;
      chatCerrado?: boolean;
      datosVentaLimpios?: Record<string, unknown> | null;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    const fotoUrl = String(entrada.fotoUrl || "").trim();
    if (!fotoUrl) return { ok: false, error: "Falta la URL de la fotografía de entrega." };

    const costoDeliveryRaw = Number(entrada.costoDeliveryRealUsd);
    if (
      entrada.costoDeliveryRealUsd == null ||
      !Number.isFinite(costoDeliveryRaw) ||
      costoDeliveryRaw < 0
    ) {
      return {
        ok: false,
        error: "Debes ingresar el valor real pagado al delivery (puede ser 0).",
      };
    }
    const costoDeliveryReal = Math.round(costoDeliveryRaw * 100) / 100;

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const db: any = crearClienteAdmin() ?? (await crearClienteServidor());
    if (!db) return { ok: false, error: "No se pudo conectar con la base de datos." };

    const ahoraIso = new Date().toISOString();
    let ota: any = null;
    if (entrada.ordenTallerId) {
      const { data } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select(
          "ota_id, ota_codigo, ota_proforma_id, ota_conversacion_id, ota_cliente_telefono, ota_detalle_orden"
        )
        .eq("ota_id", entrada.ordenTallerId)
        .eq("ota_negocio", neg)
        .maybeSingle();
      ota = data;
    } else if (entrada.codigoOrden) {
      const { data } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select(
          "ota_id, ota_codigo, ota_proforma_id, ota_conversacion_id, ota_cliente_telefono, ota_detalle_orden"
        )
        .eq("ota_codigo", entrada.codigoOrden)
        .eq("ota_negocio", neg)
        .is("ota_eliminado_en", null)
        .limit(1)
        .maybeSingle();
      ota = data;
    } else if (entrada.conversacionId && /^[0-9a-f-]{36}$/i.test(entrada.conversacionId.trim())) {
      // Si se invocó desde el chat sin indicar orden explícita, vincular automáticamente la última orden activa del chat
      const { data } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select(
          "ota_id, ota_codigo, ota_proforma_id, ota_conversacion_id, ota_cliente_telefono, ota_detalle_orden"
        )
        .eq("ota_negocio", neg)
        .eq("ota_conversacion_id", entrada.conversacionId.trim())
        .is("ota_eliminado_en", null)
        .neq("ota_estado_taller", "ANULADO")
        .order("ota_creado_en", { ascending: false })
        .limit(1)
        .maybeSingle();
      ota = data;
    }

    let convId = String(
      entrada.conversacionId ||
        ota?.ota_conversacion_id ||
        ota?.ota_detalle_orden?.conversacion_id ||
        ""
    ).trim();

    if (!ota?.ota_id && !(convId && /^[0-9a-f-]{36}$/i.test(convId))) {
      return { ok: false, error: "No se encontró la orden en el taller ni un chat vinculado." };
    }

    if (ota?.ota_id) {
      const detOtaActual = (ota.ota_detalle_orden ?? {}) as Record<string, any>;
      const { error: errUpd } = await db
        .schema("comun_comercio")
        .from("com_orden_taller")
        .update({
          ota_evidencia_foto_url: fotoUrl,
          ota_estado_taller: "ENTREGADO",
          ota_entregado_en: ahoraIso,
          ota_detalle_orden: {
            ...detOtaActual,
            costo_delivery_real_usd: costoDeliveryReal,
            costo_delivery_real_actualizado_en: ahoraIso,
          },
          ota_actualizado_en: ahoraIso,
        })
        .eq("ota_id", ota.ota_id);

      if (errUpd) return { ok: false, error: errUpd.message };

      if (ota.ota_proforma_id) {
        try {
          const { data: prfActual } = await db
            .schema("comun_comercio")
            .from("com_proforma")
            .select("prf_detalle_proforma")
            .eq("prf_id", ota.ota_proforma_id)
            .eq("prf_negocio", neg)
            .maybeSingle();
          const detPrfActual = (prfActual?.prf_detalle_proforma ?? {}) as Record<string, any>;
          const logPrfActual = (detPrfActual.logistica_entrega ?? {}) as Record<string, any>;
          await db
            .schema("comun_comercio")
            .from("com_proforma")
            .update({
              prf_estado: "ENTREGADO",
              prf_detalle_proforma: {
                ...detPrfActual,
                costo_delivery_real_usd: costoDeliveryReal,
                costo_delivery_real_actualizado_en: ahoraIso,
                logistica_entrega: {
                  ...logPrfActual,
                  costo_delivery_real_usd: costoDeliveryReal,
                },
              },
              prf_actualizado_en: ahoraIso,
            })
            .eq("prf_id", ota.ota_proforma_id)
            .eq("prf_negocio", neg);
        } catch {
          // No bloquear si la proforma ya fue archivada
        }
      }
    }

    // Respaldo: si la orden no tiene conversacion_id pero sí teléfono, buscar último chat WhatsApp
    if (!(convId && /^[0-9a-f-]{36}$/i.test(convId)) && ota?.ota_cliente_telefono) {
      const tel9 = String(ota.ota_cliente_telefono).replace(/\D/g, "").slice(-9);
      if (tel9.length === 9) {
        try {
          const { data: cnvs } = await db
            .schema("comun_agentes")
            .from("agc_conversacion")
            .select("cnv_id, cnv_remitente_telefono, cnv_remitente_id")
            .eq("cnv_negocio", neg)
            .eq("cnv_canal", "whatsapp")
            .is("cnv_eliminado_en", null)
            .order("cnv_ultimo_mensaje_en", { ascending: false })
            .limit(80);
          const match = (cnvs ?? []).find((c: any) => {
            const cTel = String(c.cnv_remitente_telefono || c.cnv_remitente_id || "")
              .replace(/\D/g, "")
              .slice(-9);
            return cTel === tel9;
          });
          if (match?.cnv_id) convId = String(match.cnv_id);
        } catch {
          // Continuar sin chat vinculado
        }
      }
    }

    let whatsappEnviado = false;
    let aviso: string | undefined;

    // Asignar automáticamente la etiqueta "Entregado" al chat vinculado
    if (convId && /^[0-9a-f-]{36}$/i.test(convId)) {
      try {
        const { data: etqEnt } = await db
          .schema("comun_agentes")
          .from("agc_etiqueta")
          .select("etq_id")
          .eq("etq_negocio", neg)
          .eq("etq_slug", "entregado")
          .is("etq_eliminado_en", null)
          .limit(1)
          .maybeSingle();
        if (etqEnt?.etq_id) {
          const { data: yaExiste } = await db
            .schema("comun_agentes")
            .from("agc_conversacion_etiqueta")
            .select("cet_id")
            .eq("cet_conversacion_id", convId)
            .eq("cet_etiqueta_id", etqEnt.etq_id)
            .is("cet_eliminado_en", null)
            .limit(1)
            .maybeSingle();
          if (!yaExiste?.cet_id) {
            await db
              .schema("comun_agentes")
              .from("agc_conversacion_etiqueta")
              .insert({
                cet_negocio: neg,
                cet_conversacion_id: convId,
                cet_etiqueta_id: etqEnt.etq_id,
                cet_detalle_asignacion: {
                  origen: "AUTO_FOTO_ENTREGA",
                  ordenCodigo: ota?.ota_codigo || entrada.codigoOrden || null,
                },
              });
          }
          // Al confirmar entrega, remover automáticamente "Pagado" y "Seguimiento"
          const { data: etqsQuitar } = await db
            .schema("comun_agentes")
            .from("agc_etiqueta")
            .select("etq_id")
            .eq("etq_negocio", neg)
            .in("etq_slug", ["pagado", "seguimiento"])
            .is("etq_eliminado_en", null);
          const idsQuitar = (etqsQuitar ?? []).map((x: any) => x.etq_id).filter(Boolean);
          if (idsQuitar.length > 0) {
            await db
              .schema("comun_agentes")
              .from("agc_conversacion_etiqueta")
              .update({ cet_eliminado_en: ahoraIso, cet_actualizado_en: ahoraIso })
              .eq("cet_conversacion_id", convId)
              .in("cet_etiqueta_id", idsQuitar)
              .is("cet_eliminado_en", null);
          }
        }
      } catch {
        // Respaldo: el trigger trg_com_orden_taller_auto_etiqueta_entregado también asigna la etiqueta
      }
    }

    if (entrada.enviarConfirmacionWhatsapp) {
      if (convId && /^[0-9a-f-]{36}$/i.test(convId)) {
        const { reenviarMensajeAClienteWhatsappAction } = await import("./acciones-omnicanal");
        const resWa = await reenviarMensajeAClienteWhatsappAction({
          negocio: neg,
          conversacionDestinoId: convId,
          texto: entrada.mensajeConfirmacion.trim(),
          imagenUrl: fotoUrl,
          tituloImagen: `Entrega ${ota?.ota_codigo || entrada.codigoOrden || "Pedido"}`,
        });
        if (resWa.ok) {
          whatsappEnviado = !resWa.avisoWhatsApp;
          if (resWa.avisoWhatsApp) aviso = resWa.avisoWhatsApp;
        } else {
          aviso = resWa.error;
        }
      } else {
        aviso = "Foto guardada; este pedido no tiene un chat de WhatsApp vinculado.";
      }
    }

    // Entrega confirmada en un chat sin pedido: la venta no quedó registrada (no cuenta en Pedidos,
    // Caja ni reportes). No se borran los datos del chat ni se cierra: queda la alerta "Sin pedido".
    if (!ota?.ota_id && convId && /^[0-9a-f-]{36}$/i.test(convId)) {
      try {
        const { data: cnvSin } = await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_detalle_conversacion")
          .eq("cnv_id", convId)
          .maybeSingle();
        const detSin = (cnvSin?.cnv_detalle_conversacion ?? {}) as Record<string, any>;
        const dvSin = (detSin.datos_venta ?? {}) as Record<string, any>;
        const motivoSin =
          "Entrega confirmada sin pedido registrado: registre la venta (Enviar a taller) para que cuente en Pedidos y Caja.";
        await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .update({
            cnv_detalle_conversacion: {
              ...detSin,
              datos_venta: {
                ...dvSin,
                entregaConfirmadaSinPedidoEn: ahoraIso,
                alertaAtencionHumana: true,
                alertaAtencionHumanaTipo: "VENTA_SIN_PEDIDO",
                alertaAtencionHumanaMotivo: motivoSin,
                alertaAtencionHumanaRevisada: false,
              },
            },
            cnv_actualizado_en: ahoraIso,
          })
          .eq("cnv_id", convId);
        await db.schema("comun_agentes").from("agc_mensaje").insert({
          msg_negocio: neg,
          msg_conversacion_id: convId,
          msg_origen: "NOTA_INTERNA",
          msg_autor_nombre: "Alerta Venta sin Pedido",
          msg_contenido: `⚠️ ${motivoSin}`,
          msg_tipo_contenido: "TEXTO",
          msg_estado_entrega: "ENTREGADO",
          msg_detalle_mensaje: { tipo_nota: "VENTA_SIN_PEDIDO", foto_entrega_url: fotoUrl },
        });
      } catch {
        // La confirmación ya se envió; la alerta es un respaldo
      }
      revalidarRutasTienda(neg);
      return {
        ok: true,
        whatsappEnviado,
        aviso: [aviso, "El chat no tiene pedido: quedó con la alerta «Sin pedido» para registrar la venta."]
          .filter(Boolean)
          .join(" "),
        chatCerrado: false,
        datosVentaLimpios: null,
      };
    }

    // Limpiar datos del pedido en el chat y cerrar la conversación automáticamente tras la entrega
    let chatCerrado = false;
    let datosVentaLimpios: Record<string, unknown> | null = null;
    if (convId && /^[0-9a-f-]{36}$/i.test(convId)) {
      try {
        const supabaseUsr = await crearClienteServidor();
        const { data: userData } = await supabaseUsr.auth.getUser();
        const nombreCierre =
          String(
            userData?.user?.user_metadata?.nombre ||
              userData?.user?.user_metadata?.full_name ||
              userData?.user?.email ||
              "Equipo"
          ).trim() || "Equipo";

        const { data: cnvRow } = await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .select("cnv_detalle_conversacion")
          .eq("cnv_id", convId)
          .maybeSingle();

        const detPrev =
          cnvRow?.cnv_detalle_conversacion && typeof cnvRow.cnv_detalle_conversacion === "object"
            ? { ...(cnvRow.cnv_detalle_conversacion as Record<string, unknown>) }
            : {};
        const dvPrev =
          detPrev.datos_venta && typeof detPrev.datos_venta === "object"
            ? (detPrev.datos_venta as Record<string, unknown>)
            : {};

        const codigoEntregado = String(ota?.ota_codigo || entrada.codigoOrden || "").trim() || null;
        // Factura pedida y aún no emitida: se conserva con su alerta y el chat sigue abierto.
        const { facturaPendienteAlCerrarPedido } = await import("./facturacion-cliente");
        const facturaPend = facturaPendienteAlCerrarPedido(dvPrev);
        const dvLimpio: Record<string, unknown> = {
          ...(dvPrev.nombreCliente ? { nombreCliente: dvPrev.nombreCliente } : {}),
          ...(dvPrev.alertaMultiplesLineasNotificada
            ? { alertaMultiplesLineasNotificada: dvPrev.alertaMultiplesLineasNotificada }
            : {}),
          ...(codigoEntregado ? { ultimoPedidoEntregadoCodigo: codigoEntregado } : {}),
          pedidoIniciadoEn: ahoraIso,
          entregadoCerradoEn: ahoraIso,
          alertaAtencionHumanaRevisada: true,
          alertaRevisionHumanaRevisada: true,
          ...facturaPend.conservar,
        };

        const detNuevo: Record<string, unknown> = {
          ...detPrev,
          datos_venta: dvLimpio,
          cierre: {
            motivoCodigo: "VENTA_COMPLETADA",
            motivoEtiqueta: "✅ Venta completada",
            nota: codigoEntregado
              ? `Entrega confirmada con foto (${codigoEntregado})`
              : "Entrega confirmada con foto",
            cerradoEn: ahoraIso,
            cerradoPor: nombreCierre,
          },
        };

        const { error: errCierre } = await db
          .schema("comun_agentes")
          .from("agc_conversacion")
          .update({
            // Con factura pendiente el chat no se cierra: queda a la vista con la alerta "Factura".
            ...(facturaPend.pendiente
              ? { cnv_no_leidos_asesora: 1 }
              : { cnv_estado_atencion: "CERRADO", cnv_no_leidos_asesora: 0 }),
            cnv_recordatorio_en: null,
            cnv_recordatorio_nota: null,
            cnv_detalle_conversacion: facturaPend.pendiente
              ? { ...detPrev, datos_venta: dvLimpio }
              : detNuevo,
            cnv_actualizado_en: ahoraIso,
          })
          .eq("cnv_id", convId);

        if (!errCierre) {
          chatCerrado = !facturaPend.pendiente;
          datosVentaLimpios = dvLimpio;
          if (facturaPend.pendiente) {
            aviso = [aviso, "El cliente pidió factura: el chat sigue abierto con la alerta «Factura»."]
              .filter(Boolean)
              .join(" ");
          }
        }
      } catch {
        // No fallar la operación si el cierre del chat no se pudo aplicar
      }
    }

    revalidarRutasTienda(neg);
    return {
      ok: true,
      whatsappEnviado,
      ...(aviso ? { aviso } : {}),
      chatCerrado,
      datosVentaLimpios,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error al registrar la foto de entrega.",
    };
  }
}

/**
 * Fotos del arreglo terminado y de su tarjeta, tomadas en el taller. Quedan en la orden y, si
 * tiene chat, la asesora recibe una nota para enviárselas al cliente.
 */
export async function registrarFotosTallerOrdenAction(entrada: {
  negocio: string;
  ordenId: string;
  arregloUrl?: string | null;
  tarjetaUrl?: string | null;
}): Promise<{ ok: true; fotos: ReturnType<typeof normalizarFotosTallerPedido> } | { ok: false; error: string }> {
  try {
    const neg = normalizarNegocio(entrada.negocio);
    if (!/^[0-9a-f-]{36}$/i.test(String(entrada.ordenId || ""))) {
      return { ok: false, error: "Pedido no válido." };
    }
    if (!entrada.arregloUrl && !entrada.tarjetaUrl) {
      return { ok: false, error: "Tome o elija al menos una foto." };
    }
    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabaseUsr = await crearClienteServidor();
    const { data: userData } = await supabaseUsr.auth.getUser();
    if (!userData?.user?.id) return { ok: false, error: "Debes iniciar sesión." };
    const nombre =
      String(
        userData.user.user_metadata?.nombre ||
          userData.user.user_metadata?.full_name ||
          userData.user.email ||
          "Taller"
      ).trim() || "Taller";
    const db: any = crearClienteAdmin() ?? supabaseUsr;

    const { data: ota } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select("ota_id, ota_codigo, ota_conversacion_id, ota_detalle_orden")
      .eq("ota_id", entrada.ordenId)
      .eq("ota_negocio", neg)
      .is("ota_eliminado_en", null)
      .maybeSingle();
    if (!ota?.ota_id) {
      return { ok: false, error: "Este pedido aún no está en el taller: las fotos se toman cuando ya se elabora." };
    }
    const ahora = new Date().toISOString();
    const det = (ota.ota_detalle_orden ?? {}) as Record<string, any>;
    const fotos = combinarFotosTaller(det.fotos_taller, entrada, { tomadasEn: ahora, tomadasPor: nombre });
    const { error } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .update({ ota_detalle_orden: { ...det, fotos_taller: fotos }, ota_actualizado_en: ahora })
      .eq("ota_id", ota.ota_id);
    if (error) return { ok: false, error: error.message };

    const convId = String(ota.ota_conversacion_id || det.conversacion_id || "").trim();
    if (/^[0-9a-f-]{36}$/i.test(convId)) {
      try {
        const cuales = [entrada.arregloUrl ? "del arreglo" : null, entrada.tarjetaUrl ? "de la tarjeta" : null]
          .filter(Boolean)
          .join(" y ");
        await db.schema("comun_agentes").from("agc_mensaje").insert({
          msg_negocio: neg,
          msg_conversacion_id: convId,
          msg_origen: "NOTA_INTERNA",
          msg_autor_nombre: "Fotos del Taller",
          msg_contenido:
            `📷 ${nombre} subió la foto ${cuales} del pedido ${ota.ota_codigo}. ` +
            "Puede enviarlas al cliente desde «Pedidos del cliente» en este chat.",
          msg_tipo_contenido: "TEXTO",
          msg_estado_entrega: "ENTREGADO",
          msg_detalle_mensaje: { tipo_nota: "FOTOS_TALLER", pedido: ota.ota_codigo, fotos },
        });
      } catch {
        // Las fotos ya quedaron en el pedido
      }
    }
    revalidarRutasTienda(neg);
    return { ok: true, fotos: normalizarFotosTallerPedido(fotos) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "No se pudieron guardar las fotos." };
  }
}
