import { crearClienteServidor, crearClienteAdmin } from "@eco/supabase/servidor";
import {
  claveNegocioCanonica,
  perteneceAlNegocio,
  proyectarPerfilPorNegocio,
} from "./negocio";

// Server-only. No importar desde un client component.

export async function obtenerSesionActual() {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function obtenerMembresia(usuarioId: string, negocio: string) {
  const supabase = await crearClienteServidor();
  const db = crearClienteAdmin() ?? supabase;
  const negocioCanon = claveNegocioCanonica(negocio);
  const { data, error } = await db
    .schema("comun_seguridad")
    .from("seg_membresia")
    .select("*")
    .eq("mem_usuario_id", usuarioId)
    .eq("mem_estado", "ACTIVO")
    .order("mem_creado_en", { ascending: true });

  if (error) {
    console.error("[identidad] obtenerMembresia falló:", error.message);
    return null;
  }

  const filasNegocio = (data ?? []).filter((m) => perteneceAlNegocio(m.mem_negocio, negocioCanon));
  if (filasNegocio.length === 0) return null;

  return filasNegocio.find((m) => m.mem_negocio === negocioCanon) ?? filasNegocio[0] ?? null;
}

export async function obtenerPerfilActual(negocio?: string) {
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: perfil } = await supabase
    .schema("comun_seguridad")
    .from("seg_usuario")
    .select("*")
    .eq("usu_id", user.id)
    .maybeSingle();

  if (!perfil) return null;
  if (!negocio) return { ...perfil, tiene_membresia_negocio: true };

  const membresia = await obtenerMembresia(user.id, claveNegocioCanonica(negocio));
  const proyectado = proyectarPerfilPorNegocio(
    perfil,
    negocio,
    Boolean(membresia),
    membresia?.mem_rol ?? null,
    membresia?.mem_creado_en ?? null
  );
  if (!proyectado) return null;

  return {
    ...proyectado,
    tiene_membresia_negocio: Boolean(membresia || perfil.usu_superadmin_plataforma),
  };
}

export type PerfilUsuario = NonNullable<Awaited<ReturnType<typeof obtenerPerfilActual>>>;

// PLT-003 reglas 3 y 4: claves de perfil que el usuario actual tiene en un
// negocio, y su nivel jerarquico maximo. Ambos salen de RPC y no de una
// consulta directa: la verdad vive en seg_membresia_perfil, y las funciones
// resuelven ya el caso del superadmin de plataforma, que no necesita membresia.
export async function obtenerPerfiles(negocio: string): Promise<string[]> {
  const supabase = await crearClienteServidor();
  const negocioNorm = (negocio || "TRANQ").toUpperCase();
  const { data } = await supabase.schema("comun_seguridad").rpc("seg_fn_perfiles", { p_negocio: negocioNorm });
  let perfiles = (data as string[] | null) ?? [];
  if (perfiles.length === 0) {
    const negocioLower = negocioNorm === "TRANQ" ? "tranqi" : negocio.trim().toLowerCase();
    const { data: dataLower } = await supabase.schema("comun_seguridad").rpc("seg_fn_perfiles", { p_negocio: negocioLower });
    if (dataLower && dataLower.length > 0) perfiles = dataLower;
  }
  return perfiles;
}

export async function obtenerNivelMaximo(negocio: string): Promise<number> {
  const supabase = await crearClienteServidor();
  const negocioNorm = (negocio || "TRANQ").toUpperCase();
  const { data } = await supabase.schema("comun_seguridad").rpc("seg_fn_nivel_maximo", { p_negocio: negocioNorm });
  let nivel = (data as number | null) ?? 0;
  if (nivel === 0) {
    const negocioLower = negocioNorm === "TRANQ" ? "tranqi" : negocio.trim().toLowerCase();
    const { data: dataLower } = await supabase.schema("comun_seguridad").rpc("seg_fn_nivel_maximo", { p_negocio: negocioLower });
    if (dataLower && dataLower > 0) nivel = dataLower;
  }
  return nivel;
}

// PLT-011: que widgets ve el usuario actual en un negocio. SUPERADMIN (flag
// de plataforma) ve todos sin necesidad de fila en seg_rol_widget.
export async function obtenerWidgetsVisibles(usuarioId: string, esSuperadmin: boolean, negocio: string) {
  const supabase = await crearClienteServidor();

  if (esSuperadmin) {
    const { data } = await supabase
      .schema("comun_seguridad")
      .from("seg_widget")
      .select("wdg_clave, wdg_nombre")
      .eq("wdg_negocio", negocio)
      .eq("wdg_activo", true);
    return data ?? [];
  }

  // PLT-003 regla 3: un usuario puede tener varios perfiles a la vez, asi que
  // lo que ve es la UNION de los widgets de todos ellos. Antes se filtraba por
  // `membresia.mem_rol`, una sola clave: un CLIENTE + ABOGADO habria visto
  // solo los widgets de uno de los dos, sin aviso.
  const perfiles = await obtenerPerfiles(negocio);
  if (perfiles.length === 0) return [];

  const { data: asignaciones } = await supabase
    .schema("comun_seguridad")
    .from("seg_rol_widget")
    .select("rlw_widget_id")
    .eq("rlw_negocio", negocio)
    .in("rlw_rol", perfiles)
    .eq("rlw_visible", true);

  if (!asignaciones || asignaciones.length === 0) return [];

  const { data: widgets } = await supabase
    .schema("comun_seguridad")
    .from("seg_widget")
    .select("wdg_clave, wdg_nombre")
    .in(
      "wdg_id",
      asignaciones.map((a) => a.rlw_widget_id),
    )
    .eq("wdg_activo", true);

  return widgets ?? [];
}
