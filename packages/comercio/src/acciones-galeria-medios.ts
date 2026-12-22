"use server";

import { revalidatePath } from "next/cache";
import { normalizarIdentificadorNegocio } from "./utils/negocio";
import {
  BUCKET_GALERIA_CATALOGO,
  aplicarCambiosGaleria,
  indexarUsosGaleria,
  normalizarMetadatosGaleria,
  type CambioGaleria,
  type MedioBiblioteca,
  type MetadatosGaleria,
  type UsoMedioGaleria,
} from "./galeria-medios";

const CLAVE_CFG_GALERIA = "galeria_medios";
const MAX_ARCHIVOS_GALERIA = 5000;
const PROFUNDIDAD_MAXIMA_CARPETAS = 4;

function variantesCodigoNegocio(principal: string): string[] {
  const neg = principal.trim().toLowerCase();
  return [...new Set([neg, neg.toUpperCase()])];
}

/** Solo el equipo del negocio (administración, operación o ventas) usa la biblioteca. */
async function verificarEquipoGaleria(negocioRaw: string): Promise<
  | { ok: true; db: any; principal: string; esAdmin: boolean }
  | { ok: false; error: string }
> {
  const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase: any = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sesión expirada. Vuelve a iniciar sesión." };

  const { principal } = normalizarIdentificadorNegocio(negocioRaw || "tinkay");
  const db: any = crearClienteAdmin() ?? supabase;

  const [resUsu, resMem] = await Promise.all([
    db
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select("usu_correo, usu_superadmin_plataforma")
      .eq("usu_id", user.id)
      .maybeSingle(),
    db
      .schema("comun_seguridad")
      .from("seg_membresia")
      .select("mem_rol, seg_membresia_perfil(seg_perfil(per_clave))")
      .eq("mem_usuario_id", user.id)
      .eq("mem_estado", "ACTIVO")
      .in("mem_negocio", variantesCodigoNegocio(principal)),
  ]);

  const correo = String(resUsu?.data?.usu_correo || user.email || "").trim().toLowerCase();
  const esSuper =
    Boolean(resUsu?.data?.usu_superadmin_plataforma) ||
    (principal === "tinkay" && correo === "tinkay.uio@gmail.com");
  const rolesAdmin = new Set(["SUPERADMIN", "ADMINISTRADOR", "ADMIN"]);
  const rolesEquipo = new Set([...rolesAdmin, "OPERADOR", "VENTAS", "VENDEDOR", "ASESOR", "TALLER"]);
  let esAdmin = esSuper;
  let esEquipo = esSuper;
  for (const m of Array.isArray(resMem?.data) ? resMem.data : []) {
    const claves = [
      String(m?.mem_rol || "").toUpperCase(),
      ...(Array.isArray(m?.seg_membresia_perfil) ? m.seg_membresia_perfil : []).map((mp: any) =>
        String(mp?.seg_perfil?.per_clave || "").toUpperCase()
      ),
    ];
    for (const c of claves) {
      if (rolesAdmin.has(c)) esAdmin = true;
      if (rolesEquipo.has(c)) esEquipo = true;
    }
  }
  if (!esEquipo) return { ok: false, error: "La biblioteca de imágenes es solo para el equipo del negocio." };
  return { ok: true, db, principal, esAdmin };
}

/** Recorre todas las carpetas del negocio dentro del bucket (paginado). */
async function listarArchivosRecursivo(
  db: any,
  prefijo: string,
  profundidad: number,
  salida: MedioBiblioteca[]
): Promise<void> {
  if (profundidad > PROFUNDIDAD_MAXIMA_CARPETAS || salida.length >= MAX_ARCHIVOS_GALERIA) return;
  const subcarpetas: string[] = [];
  for (let offset = 0; offset < MAX_ARCHIVOS_GALERIA; offset += 1000) {
    const { data, error } = await db.storage.from(BUCKET_GALERIA_CATALOGO).list(prefijo, {
      limit: 1000,
      offset,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (error || !Array.isArray(data)) break;
    for (const f of data) {
      if (!f?.name || f.name === ".emptyFolderPlaceholder") continue;
      const ruta = `${prefijo}/${f.name}`;
      // Las carpetas vienen sin id ni metadata
      if (f.id === null || (!f.id && !f.metadata)) {
        subcarpetas.push(ruta);
        continue;
      }
      const mime = String(f.metadata?.mimetype || "");
      const esImagen = mime.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(f.name);
      if (!esImagen) continue;
      const { data: pub } = db.storage.from(BUCKET_GALERIA_CATALOGO).getPublicUrl(ruta);
      const partes = ruta.split("/");
      salida.push({
        ruta,
        nombreArchivo: f.name,
        carpeta: partes.slice(1, -1).join("/") || "general",
        urlPublica: pub?.publicUrl || "",
        tamanioBytes: Number(f.metadata?.size) || 0,
        creadoEn: f.created_at || f.updated_at || null,
        tipoMime: mime || "image/jpeg",
        usos: [],
      });
      if (salida.length >= MAX_ARCHIVOS_GALERIA) return;
    }
    if (data.length < 1000) break;
  }
  for (const sub of subcarpetas) {
    await listarArchivosRecursivo(db, sub, profundidad + 1, salida);
  }
}

async function leerMetadatosGaleria(
  db: any,
  principal: string
): Promise<{ meta: MetadatosGaleria; cfgId: string | null; detalle: Record<string, unknown> }> {
  const { data } = await db
    .schema("comun_configuracion")
    .from("cfg_negocio")
    .select("cfg_id, cfg_detalle_configuracion")
    .in("cfg_negocio", variantesCodigoNegocio(principal))
    .limit(1)
    .maybeSingle();
  const detalle = (data?.cfg_detalle_configuracion ?? {}) as Record<string, unknown>;
  return {
    meta: normalizarMetadatosGaleria(detalle[CLAVE_CFG_GALERIA]),
    cfgId: data?.cfg_id ?? null,
    detalle,
  };
}

/** Dónde se usa cada foto: productos (cualquier campo) y la configuración de la tienda (banners, logos…). */
async function indexarUsos(
  db: any,
  principal: string,
  detalleCfg: Record<string, unknown>
): Promise<Map<string, UsoMedioGaleria[]>> {
  const fuentes: Array<{ uso: UsoMedioGaleria; texto: string }> = [];
  try {
    const { data } = await db
      .schema("comun_comercio")
      .from("com_producto")
      .select("*")
      .in("pro_negocio", variantesCodigoNegocio(principal))
      .is("pro_eliminado_en", null);
    const productos = Array.isArray(data) ? data : [];
    const usoPorProducto = new Map<string, UsoMedioGaleria>();
    for (const p of productos) {
      const uso: UsoMedioGaleria = {
        tipo: "PRODUCTO",
        id: String(p.pro_id),
        nombre: String(p.pro_nombre || "Producto sin nombre"),
        activo: p.pro_activo !== false,
      };
      usoPorProducto.set(uso.id, uso);
      fuentes.push({ uso, texto: JSON.stringify(p) });
    }
    // Las fotos de variantes/tamaños (S, M, L…) se guardan en com_variante: cuentan como uso del producto
    if (usoPorProducto.size > 0) {
      const ids = [...usoPorProducto.keys()];
      for (let i = 0; i < ids.length; i += 200) {
        const { data: variantes } = await db
          .schema("comun_comercio")
          .from("com_variante")
          .select("*")
          .in("var_producto_id", ids.slice(i, i + 200));
        for (const v of Array.isArray(variantes) ? variantes : []) {
          const uso = usoPorProducto.get(String(v.var_producto_id));
          if (uso) fuentes.push({ uso, texto: JSON.stringify(v) });
        }
      }
    }
  } catch {
    // Sin productos: la biblioteca igual se muestra
  }
  try {
    const { data: categorias } = await db
      .schema("comun_comercio")
      .from("com_categoria")
      .select("*")
      .in("ctg_negocio", variantesCodigoNegocio(principal))
      .is("ctg_eliminado_en", null);
    for (const c of Array.isArray(categorias) ? categorias : []) {
      fuentes.push({
        uso: { tipo: "TIENDA", id: `categoria:${c.ctg_id}`, nombre: `Categoría ${c.ctg_nombre || ""}`.trim() },
        texto: JSON.stringify(c),
      });
    }
  } catch {
    // Sin categorías
  }
  const { [CLAVE_CFG_GALERIA]: _omitida, ...restoCfg } = detalleCfg;
  for (const [seccion, valor] of Object.entries(restoCfg)) {
    if (!valor || typeof valor !== "object") continue;
    fuentes.push({
      uso: { tipo: "TIENDA", id: seccion, nombre: seccion.replace(/[_-]+/g, " ") },
      texto: JSON.stringify(valor),
    });
  }
  return indexarUsosGaleria(fuentes);
}

export interface BibliotecaGaleria {
  medios: MedioBiblioteca[];
  meta: MetadatosGaleria;
  esAdmin: boolean;
  truncada: boolean;
}

export async function obtenerBibliotecaGaleriaAction(
  negocio: string
): Promise<{ ok: true; biblioteca: BibliotecaGaleria } | { ok: false; error: string }> {
  try {
    const acceso = await verificarEquipoGaleria(negocio);
    if (!acceso.ok) return acceso;
    const { db, principal } = acceso;

    const medios: MedioBiblioteca[] = [];
    await listarArchivosRecursivo(db, principal, 0, medios);
    const { meta, detalle } = await leerMetadatosGaleria(db, principal);
    const usos = await indexarUsos(db, principal, detalle);
    for (const m of medios) m.usos = usos.get(m.ruta) ?? [];
    medios.sort(
      (a, b) => new Date(b.creadoEn || 0).getTime() - new Date(a.creadoEn || 0).getTime()
    );
    return {
      ok: true,
      biblioteca: {
        medios,
        meta,
        esAdmin: acceso.esAdmin,
        truncada: medios.length >= MAX_ARCHIVOS_GALERIA,
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudo cargar la biblioteca de imágenes.",
    };
  }
}

/** Guarda álbumes, títulos, notas y etiquetas (no mueve ni renombra archivos). */
export async function guardarCambiosGaleriaAction(
  negocio: string,
  cambios: CambioGaleria[]
): Promise<{ ok: true; meta: MetadatosGaleria } | { ok: false; error: string }> {
  try {
    const acceso = await verificarEquipoGaleria(negocio);
    if (!acceso.ok) return acceso;
    if (!Array.isArray(cambios) || cambios.length === 0) {
      const { meta } = await leerMetadatosGaleria(acceso.db, acceso.principal);
      return { ok: true, meta };
    }
    const { db, principal } = acceso;
    const { meta, cfgId, detalle } = await leerMetadatosGaleria(db, principal);
    if (!cfgId) return { ok: false, error: "No existe la configuración del negocio para guardar la galería." };
    const nueva = aplicarCambiosGaleria(meta, cambios.slice(0, 500));
    const { error } = await db
      .schema("comun_configuracion")
      .from("cfg_negocio")
      .update({ cfg_detalle_configuracion: { ...detalle, [CLAVE_CFG_GALERIA]: nueva } })
      .eq("cfg_id", cfgId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, meta: nueva };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudieron guardar los cambios de la galería.",
    };
  }
}

/**
 * Elimina archivos de la biblioteca. Las fotos que algún producto o la tienda usan
 * solo se eliminan si se confirma expresamente (`incluirEnUso`) y solo un administrador puede hacerlo.
 */
export async function eliminarMediosGaleriaAction(
  negocio: string,
  rutas: string[],
  opciones: { incluirEnUso?: boolean } = {}
): Promise<
  | { ok: true; eliminadas: string[]; omitidasEnUso: string[] }
  | { ok: false; error: string }
> {
  try {
    const acceso = await verificarEquipoGaleria(negocio);
    if (!acceso.ok) return acceso;
    if (!acceso.esAdmin) {
      return { ok: false, error: "Solo un administrador puede eliminar imágenes de la biblioteca." };
    }
    const { db, principal } = acceso;
    const propias = [...new Set(rutas)].filter(
      (r) => typeof r === "string" && r.startsWith(`${principal}/`) && !r.includes("..")
    );
    if (propias.length === 0) return { ok: true, eliminadas: [], omitidasEnUso: [] };

    const { meta, cfgId, detalle } = await leerMetadatosGaleria(db, principal);
    const usos = await indexarUsos(db, principal, detalle);
    const enUso = propias.filter((r) => (usos.get(r)?.length ?? 0) > 0);
    const aEliminar = opciones.incluirEnUso ? propias : propias.filter((r) => !enUso.includes(r));

    if (aEliminar.length > 0) {
      const { error } = await db.storage.from(BUCKET_GALERIA_CATALOGO).remove(aEliminar);
      if (error) return { ok: false, error: error.message };
      if (cfgId) {
        const nueva = aplicarCambiosGaleria(meta, [{ tipo: "OLVIDAR_MEDIOS", rutas: aEliminar }]);
        await db
          .schema("comun_configuracion")
          .from("cfg_negocio")
          .update({ cfg_detalle_configuracion: { ...detalle, [CLAVE_CFG_GALERIA]: nueva } })
          .eq("cfg_id", cfgId);
      }
      revalidatePath("/panel/galeria");
    }
    return {
      ok: true,
      eliminadas: aEliminar,
      omitidasEnUso: opciones.incluirEnUso ? [] : enUso,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "No se pudieron eliminar las imágenes.",
    };
  }
}
