"use server";

import { crearClienteAdmin, crearClienteServidor } from "@eco/supabase/servidor";
import { obtenerCatalogoProductosAction, obtenerCategoriasAction } from "./acciones";
import { normalizarIdentificadorNegocio } from "./utils/negocio";
import {
  coloresDeFoto,
  normalizarColoresFotos,
  normalizarListaColoresTemporada,
  textoInferenciaColores,
  type ColoresFotosProducto,
  type ReglaPrecioTemporada,
} from "./utils/preciosTemporada";

async function rpcComercio(supabase: any, fn: string, params: Record<string, unknown>) {
  try {
    const res = await supabase.schema("comun_comercio").rpc(fn, params);
    if (!res.error) return res;
    const directo = await supabase.rpc(fn, params);
    return directo.error ? res : directo;
  } catch (err: any) {
    return { data: null, error: { message: String(err?.message || err) } };
  }
}

function negocioDe(negocio?: string): string {
  return normalizarIdentificadorNegocio(negocio).principal;
}

/** Normaliza una regla que llega de la base de datos. */
function aRegla(x: any): ReglaPrecioTemporada | null {
  if (!x || typeof x !== "object") return null;
  const colores = normalizarListaColoresTemporada(x.colores);
  const porcentaje = Number(x.porcentaje);
  const fechaInicio = String(x.fechaInicio || "").slice(0, 10);
  const fechaFin = String(x.fechaFin || "").slice(0, 10);
  if (!colores.length || !Number.isFinite(porcentaje) || !porcentaje) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaInicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) return null;
  return {
    id: String(x.id || ""),
    nombre: String(x.nombre || "Temporada").trim(),
    colores,
    porcentaje,
    fechaInicio,
    fechaFin,
    repetirAnual: x.repetirAnual === true,
    categorias: Array.isArray(x.categorias) ? x.categorias.map((c: unknown) => String(c || "").trim()).filter(Boolean) : [],
    activa: x.activa !== false,
  };
}

export async function normalizarReglasPrecioTemporada(lista: unknown): Promise<ReglaPrecioTemporada[]> {
  return (Array.isArray(lista) ? lista : []).map(aRegla).filter((r): r is ReglaPrecioTemporada => Boolean(r));
}

const cacheReglas = new Map<string, { ms: number; reglas: ReglaPrecioTemporada[] }>();

/**
 * Reglas activas (pública: tienda, checkout y Carolina). Si la migración no está aplicada, lista vacía.
 * `cacheSegundos` evita una consulta por cada mensaje de chat (el checkout la pide sin caché).
 */
export async function obtenerPreciosTemporadaTiendaAction(
  negocio = "tinkay",
  opciones?: { cacheSegundos?: number }
): Promise<ReglaPrecioTemporada[]> {
  const clave = negocioDe(negocio);
  const ttl = Math.max(0, Number(opciones?.cacheSegundos || 0)) * 1000;
  const enCache = cacheReglas.get(clave);
  if (ttl && enCache && Date.now() - enCache.ms < ttl) return enCache.reglas;
  try {
    let cliente: any = null;
    try {
      cliente = crearClienteAdmin();
    } catch {
      cliente = await crearClienteServidor();
    }
    const { data, error } = await rpcComercio(cliente, "com_fn_obtener_precios_temporada_tienda", {
      p_negocio: negocioDe(negocio),
    });
    if (error) return enCache?.reglas ?? [];
    const reglas = await normalizarReglasPrecioTemporada(data);
    cacheReglas.set(clave, { ms: Date.now(), reglas });
    return reglas;
  } catch {
    return enCache?.reglas ?? [];
  }
}

export async function listarPreciosTemporadaAction(
  negocio = "tinkay"
): Promise<{ ok: true; reglas: ReglaPrecioTemporada[] } | { ok: false; error: string; migracionPendiente?: boolean }> {
  try {
    const supabase = await crearClienteServidor();
    const { data, error } = await rpcComercio(supabase, "com_fn_listar_precios_temporada", {
      p_negocio: negocioDe(negocio),
    });
    if (error) {
      const msg = String(error.message || "");
      const pendiente = /does not exist|could not find|schema cache/i.test(msg);
      return {
        ok: false,
        error: pendiente ? "Falta aplicar la migración de precios de temporada." : msg,
        migracionPendiente: pendiente,
      };
    }
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudieron cargar las temporadas.") };
    return { ok: true, reglas: await normalizarReglasPrecioTemporada(data.reglas) };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

export async function guardarPrecioTemporadaAction(
  negocio: string,
  regla: Partial<ReglaPrecioTemporada>
): Promise<{ ok: true; regla: ReglaPrecioTemporada } | { ok: false; error: string }> {
  try {
    const supabase = await crearClienteServidor();
    const { data, error } = await rpcComercio(supabase, "com_fn_guardar_precio_temporada", {
      p_negocio: negocioDe(negocio),
      p_regla: {
        ...(regla.id ? { id: regla.id } : {}),
        nombre: String(regla.nombre || "").trim(),
        colores: normalizarListaColoresTemporada(regla.colores || []),
        porcentaje: Number(regla.porcentaje),
        fechaInicio: regla.fechaInicio,
        fechaFin: regla.fechaFin,
        repetirAnual: Boolean(regla.repetirAnual),
        categorias: regla.categorias || [],
        activa: regla.activa !== false,
      },
    });
    if (error) return { ok: false, error: String(error.message || "No se pudo guardar.") };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo guardar.") };
    const r = aRegla(data.regla);
    return r ? { ok: true, regla: r } : { ok: false, error: "Respuesta inválida." };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

export async function eliminarPrecioTemporadaAction(
  negocio: string,
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const supabase = await crearClienteServidor();
    const { data, error } = await rpcComercio(supabase, "com_fn_eliminar_precio_temporada", {
      p_negocio: negocioDe(negocio),
      p_id: id,
    });
    if (error) return { ok: false, error: String(error.message || "No se pudo eliminar.") };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo eliminar.") };
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

// ---------------------------------------------------------------------------------------------
// Colores de las fotos
// ---------------------------------------------------------------------------------------------

export interface FotoColoresProducto {
  url: string;
  /** «Foto principal», «Galería» o el nombre del tamaño */
  origen: string;
  colores: string[];
  /** true = deducidos del nombre (nadie los revisó) */
  automatico: boolean;
}

export interface ProductoColoresFotos {
  productoId: string;
  nombre: string;
  categoria: string;
  categoriaSlug: string;
  activo: boolean;
  /** Etiquetas guardadas a mano (para guardar sin perder las de otras fotos) */
  coloresFotos: ColoresFotosProducto;
  fotos: FotoColoresProducto[];
}

function urlsDe(valor: unknown): string[] {
  return (Array.isArray(valor) ? valor : [])
    .map((u) => String(u || "").trim())
    .filter((u) => /^https?:\/\//i.test(u) || u.startsWith("/"));
}

/** Fotos de todos los productos con sus colores (para revisar y corregir). */
export async function obtenerColoresFotosProductosAction(
  negocio = "tinkay"
): Promise<{ ok: true; productos: ProductoColoresFotos[] } | { ok: false; error: string }> {
  try {
    const neg = negocioDe(negocio);
    const [productos, categorias] = await Promise.all([
      obtenerCatalogoProductosAction(neg, undefined, true),
      obtenerCategoriasAction(neg),
    ]);
    const salida: ProductoColoresFotos[] = [];
    for (const p of productos) {
      const det = p.pro_detalle_producto || {};
      const coloresFotos = normalizarColoresFotos(det.colores_fotos);
      const descripcion = textoInferenciaColores(p.pro_descripcion, det.descripcion_corta);
      const vistas = new Set<string>();
      const fotos: FotoColoresProducto[] = [];
      const agregar = (url: string, origen: string, variante?: string) => {
        if (!url || vistas.has(url)) return;
        vistas.add(url);
        const c = coloresDeFoto({ url, coloresFotos, nombre: p.pro_nombre, variante, descripcion });
        fotos.push({ url, origen, colores: c.colores, automatico: c.automatico });
      };
      for (const u of urlsDe([det.imagen_url])) agregar(u, "Foto principal");
      for (const u of urlsDe(det.galeria_urls)) agregar(u, "Galería");
      for (const v of p.variantes || []) {
        if (v.var_activo === false) continue;
        const vd = v.var_detalle_variante || {};
        for (const u of urlsDe([vd.portada_url, ...(Array.isArray(vd.galeria_urls) ? vd.galeria_urls : [])])) {
          agregar(u, v.var_nombre || "Tamaño", v.var_nombre);
        }
      }
      if (!fotos.length) continue;
      const cat =
        categorias.find((c) => c.ctg_id === p.pro_categoria_principal_id || c.ctg_slug === p.pro_categoria_principal_id) ||
        null;
      salida.push({
        productoId: p.pro_id,
        nombre: p.pro_nombre,
        categoria: cat?.ctg_nombre || p.categoria?.ctg_nombre || "Sin categoría",
        categoriaSlug: cat?.ctg_slug || p.categoria?.ctg_slug || "",
        activo: p.pro_activo !== false,
        coloresFotos,
        fotos,
      });
    }
    salida.sort((a, b) => Number(b.activo) - Number(a.activo) || a.categoria.localeCompare(b.categoria) || a.nombre.localeCompare(b.nombre));
    return { ok: true, productos: salida };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

/** Guarda el mapa completo de colores por foto de un producto. */
export async function guardarColoresFotosProductoAction(
  negocio: string,
  productoId: string,
  coloresFotos: ColoresFotosProducto
): Promise<{ ok: true; coloresFotos: ColoresFotosProducto } | { ok: false; error: string }> {
  try {
    const limpio = normalizarColoresFotos(coloresFotos);
    const supabase = await crearClienteServidor();
    const { data, error } = await rpcComercio(supabase, "com_fn_guardar_colores_fotos_producto", {
      p_negocio: negocioDe(negocio),
      p_producto_id: productoId,
      p_colores: limpio,
    });
    if (error) return { ok: false, error: String(error.message || "No se pudo guardar.") };
    if (!data?.ok) return { ok: false, error: String(data?.error || "No se pudo guardar.") };
    return { ok: true, coloresFotos: normalizarColoresFotos(data.coloresFotos) };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

// ---------------------------------------------------------------------------------------------
// Validación en el servidor (checkout)
// ---------------------------------------------------------------------------------------------

export interface ContextoColoresProductoServidor {
  nombre: string;
  descripcion: string;
  coloresFotos: ColoresFotosProducto;
  categorias: string[];
  variantes: Record<string, string>;
}

/**
 * Datos de los productos para recalcular colores y categorías en el servidor.
 * Busca por pro_id o slug. Devuelve un mapa por el identificador recibido.
 */
export async function obtenerContextoColoresProductosServidor(
  negocio: string,
  ids: string[]
): Promise<Record<string, ContextoColoresProductoServidor>> {
  const salida: Record<string, ContextoColoresProductoServidor> = {};
  const unicos = Array.from(new Set(ids.map((i) => String(i || "").trim()).filter(Boolean)));
  if (!unicos.length) return salida;
  let admin: any;
  try {
    admin = crearClienteAdmin();
  } catch {
    return salida;
  }
  const neg = negocioDe(negocio);
  const uuids = unicos.filter((i) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(i));
  const slugs = unicos.filter((i) => !uuids.includes(i));
  const filtros: string[] = [];
  if (uuids.length) filtros.push(`pro_id.in.(${uuids.join(",")})`);
  if (slugs.length) filtros.push(`pro_slug.in.(${slugs.map((s) => `"${s.replace(/"/g, "")}"`).join(",")})`);
  const { data: prods } = await admin
    .schema("comun_comercio")
    .from("com_producto")
    .select("pro_id, pro_slug, pro_nombre, pro_descripcion, pro_categoria_principal_id, pro_detalle_producto, com_variante(var_sku, var_nombre)")
    .eq("pro_negocio", neg)
    .or(filtros.join(","));
  const catIds = Array.from(
    new Set((prods || []).map((p: any) => p.pro_categoria_principal_id).filter(Boolean))
  ) as string[];
  const slugPorCat: Record<string, string> = {};
  if (catIds.length) {
    const { data: cats } = await admin
      .schema("comun_comercio")
      .from("com_categoria")
      .select("ctg_id, ctg_slug")
      .in("ctg_id", catIds);
    for (const c of cats || []) slugPorCat[c.ctg_id] = c.ctg_slug || c.ctg_id;
  }
  for (const p of prods || []) {
    const det = p.pro_detalle_producto || {};
    const categorias = [
      slugPorCat[p.pro_categoria_principal_id] || p.pro_categoria_principal_id,
      ...(Array.isArray(det.categorias_secundarias) ? det.categorias_secundarias : []),
      det.categoria_origen_slug,
    ]
      .map((c: unknown) => String(c || "").trim())
      .filter(Boolean);
    const variantes: Record<string, string> = {};
    for (const v of p.com_variante || []) if (v?.var_sku) variantes[v.var_sku] = v.var_nombre || "";
    const ctx: ContextoColoresProductoServidor = {
      nombre: p.pro_nombre || "",
      descripcion: textoInferenciaColores(p.pro_descripcion, det.descripcion_corta),
      coloresFotos: normalizarColoresFotos(det.colores_fotos),
      categorias,
      variantes,
    };
    salida[p.pro_id] = ctx;
    if (p.pro_slug) salida[p.pro_slug] = ctx;
  }
  return salida;
}
