import { crearClienteServidor, crearClienteAdmin } from "@eco/supabase/servidor";
import {
  esPerfilPermitidoEnNegocio,
  normalizarNegocioCanonico,
  obtenerCatalogoPerfilesNegocio,
  obtenerNombrePerfilNegocio,
} from "./catalogo-perfiles-negocio";

export interface UsuarioConMembresia {
  usu_id: string;
  usu_nombres: string | null;
  usu_apellidos: string | null;
  usu_correo: string;
  // PLT-003 regla 3: un usuario puede tener varios perfiles a la vez en el
  // mismo negocio, asi que esto es una lista, no un valor. Ordenada por nivel
  // descendente para que el mas alto se lea primero.
  perfiles: string[];
  nivelMaximo: number;
  mem_estado: string;
}

export interface PerfilAsignable {
  clave: string;
  nombre: string;
  nivel: number;
}

// Catalogo de perfiles asignables (PLT-003 regla 4 & 6). Excluye los no
// asignables y filtra estrictamente los perfiles pertenecientes al negocio indicado.
export async function obtenerPerfilesAsignables(negocio: string = "tranqi"): Promise<PerfilAsignable[]> {
  const negCanon = normalizarNegocioCanonico(negocio);
  const catalogoFallback = obtenerCatalogoPerfilesNegocio(negCanon, false).map((p) => ({
    clave: p.clave,
    nombre: p.nombre,
    nivel: p.nivel,
  }));

  try {
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase
      .schema("comun_seguridad")
      .from("seg_perfil")
      .select("per_clave, per_nombre, per_nivel, per_negocios, per_nombres_por_negocio")
      .eq("per_activo", true)
      .eq("per_asignable", true)
      .order("per_nivel", { ascending: true });

    if (error || !data || data.length === 0) {
      return catalogoFallback;
    }

    const filtrados = data
      .filter((p) => {
        const clave = String(p.per_clave || "").toUpperCase().trim();
        if (!esPerfilPermitidoEnNegocio(clave, negCanon, false)) return false;
        if (Array.isArray(p.per_negocios) && p.per_negocios.length > 0) {
          return p.per_negocios.map((n) => normalizarNegocioCanonico(n)).includes(negCanon);
        }
        return true;
      })
      .map((p) => {
        const clave = String(p.per_clave || "").toUpperCase().trim();
        const mapaNombres =
          p.per_nombres_por_negocio && typeof p.per_nombres_por_negocio === "object"
            ? (p.per_nombres_por_negocio as Record<string, string>)
            : null;
        const nombreNegocio = mapaNombres?.[negCanon] || obtenerNombrePerfilNegocio(clave, negCanon);
        return {
          clave,
          nombre: nombreNegocio,
          nivel: p.per_nivel,
        };
      });

    if (filtrados.length === 0) {
      return catalogoFallback;
    }

    const mapaExistentes = new Map(filtrados.map((p) => [p.clave, p]));
    for (const def of catalogoFallback) {
      if (!mapaExistentes.has(def.clave)) {
        mapaExistentes.set(def.clave, def);
      }
    }

    return Array.from(mapaExistentes.values()).sort((a, b) => a.nivel - b.nivel);
  } catch {
    return catalogoFallback;
  }
}

function resolverFiltroNegocio(negocioRaw: string): { canon: string; variantes: string[] } {
  const limpio = (negocioRaw || "").trim().toLowerCase();
  if (limpio === "tranqi" || limpio === "tranq" || limpio === "legal") {
    return { canon: "tranqi", variantes: ["tranqi", "TRANQI", "tranq", "TRANQ", "legal", "LEGAL"] };
  }
  if (limpio === "tinkay" || limpio === "tnk") {
    return { canon: "tinkay", variantes: ["tinkay", "TINKAY", "tnk", "TNK"] };
  }
  if (limpio === "fastfix" || limpio === "ffh") {
    return { canon: "fastfix", variantes: ["fastfix", "FASTFIX", "ffh", "FFH"] };
  }
  if (limpio === "margaritas" || limpio === "mrg") {
    return { canon: "margaritas", variantes: ["margaritas", "MARGARITAS", "mrg", "MRG"] };
  }
  const base = (negocioRaw || "").trim();
  return {
    canon: base.toLowerCase(),
    variantes: Array.from(new Set([base.toLowerCase(), base.toUpperCase()])).filter(Boolean),
  };
}

// Busca estrictamente entre los usuarios registrados en el negocio indicado
export async function buscarUsuarios(
  consulta: string,
  negocio: string,
): Promise<{ data: UsuarioConMembresia[]; error: string | null }> {
  const supabase = await crearClienteServidor();
  const adminSupabase = crearClienteAdmin() || supabase;

  // 1. Normalizar el negocio para consultar estrictamente sus propias membresías
  const { canon: negocioCanon, variantes: negociosFiltro } = resolverFiltroNegocio(negocio);

  // 1b. Consultar primero vía RPC SECURITY DEFINER para garantizar listado completo sin depender de service_role en Vercel
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: rpcRes, error: rpcErr } = await (supabase.schema("comun_seguridad") as any).rpc(
      "seg_fn_listar_usuarios_negocio",
      {
        p_negocio: negocioCanon,
        p_consulta: consulta.trim(),
      }
    );

    if (!rpcErr && rpcRes?.ok && Array.isArray(rpcRes.usuarios)) {
      const listaRpc: UsuarioConMembresia[] = rpcRes.usuarios.map((u: any) => {
        const perfilesDb: Array<{ clave: string; nivel: number }> = Array.isArray(u.perfiles_db)
          ? u.perfiles_db
          : [];
        let listaClaves = perfilesDb.map((p) => {
          const c = String(p.clave || "").toUpperCase();
          return negocioCanon === "tinkay" && c === "VENDEDOR" ? "VENTAS" : c;
        });

        if (u.mem_rol) {
          const rolMem =
            negocioCanon === "tinkay" && String(u.mem_rol).toUpperCase() === "VENDEDOR"
              ? "VENTAS"
              : String(u.mem_rol).toUpperCase();
          if (!listaClaves.includes(rolMem)) {
            listaClaves.push(rolMem);
          }
        }

        const correoLower = String(u.usu_correo || "").toLowerCase().trim();
        const esPropietarioTinkay =
          correoLower === "tinkay.uio@gmail.com" || correoLower === "kleber.toapanta.ch@gmail.com";

        if (negocioCanon === "tinkay" && !esPropietarioTinkay) {
          const tieneRolExplicitoTinkay = Boolean(u.roles_explicitos_tinkay);
          if (!tieneRolExplicitoTinkay) {
            listaClaves = listaClaves.filter(
              (c) => c !== "SUPERADMIN" && c !== "ADMINISTRADOR" && c !== "ADMIN"
            );
          } else {
            listaClaves = listaClaves.filter((c) => c !== "SUPERADMIN");
          }
        }

        if (!listaClaves.includes("CLIENTE")) {
          listaClaves.push("CLIENTE");
        }
        listaClaves = listaClaves.filter((c) => esPerfilPermitidoEnNegocio(c, negocioCanon, true));

        let nMax = 10;
        for (const c of listaClaves) {
          if (c === "SUPERADMIN") nMax = Math.max(nMax, 100);
          else if (c === "ADMIN" || c === "ADMINISTRADOR") nMax = Math.max(nMax, 80);
          else if (c === "ABOGADO" || c === "TECNICO") nMax = Math.max(nMax, 50);
          else if (c === "OPERADOR" || c === "AUXILIAR") nMax = Math.max(nMax, 30);
          else if (c === "VENTAS" || c === "VENDEDOR") nMax = Math.max(nMax, 20);
          else if (c === "TALLER" || c === "FLORISTA") nMax = Math.max(nMax, 18);
          else if (c === "DELIVERY" || c === "REPARTIDOR") nMax = Math.max(nMax, 15);
          else if (c === "DELIVERY_EXTERNO" || c === "SUBCONTRATADO") nMax = Math.max(nMax, 12);
        }

        if (negocioCanon === "tinkay") {
          if (esPropietarioTinkay) {
            listaClaves = Array.from(new Set(["SUPERADMIN", "ADMINISTRADOR", ...listaClaves]));
            nMax = 100;
          }
        } else if (
          u.usu_superadmin_plataforma ||
          correoLower === "kleber.toapanta.ch@gmail.com" ||
          correoLower === "jesus251296@gmail.com"
        ) {
          listaClaves = Array.from(new Set(["SUPERADMIN", ...listaClaves]));
          nMax = 100;
        }

        return {
          usu_id: u.usu_id,
          usu_nombres: u.usu_nombres ?? null,
          usu_apellidos: u.usu_apellidos ?? null,
          usu_correo: u.usu_correo,
          perfiles: Array.from(new Set(listaClaves)),
          nivelMaximo: nMax,
          mem_estado: u.mem_estado || "ACTIVO",
        };
      });

      return { data: listaRpc, error: null };
    }
  } catch {
    // Continuar con fallback de consultas directas
  }

  // 2. Traer las membresías que pertenecen estrictamente a este negocio (cero cruce con otros negocios)
  const qMem = adminSupabase
    .schema("comun_seguridad")
    .from("seg_membresia")
    .select("mem_id, mem_usuario_id, mem_estado, mem_negocio, mem_rol")
    .in("mem_negocio", negociosFiltro);

  let { data: membresiasNegocio, error: errMem } = await qMem;
  if (errMem || !membresiasNegocio) {
    const resMemServ = await supabase
      .schema("comun_seguridad")
      .from("seg_membresia")
      .select("mem_id, mem_usuario_id, mem_estado, mem_negocio, mem_rol")
      .in("mem_negocio", negociosFiltro);
    membresiasNegocio = resMemServ.data || [];
  }

  const idsFiltrados = Array.from(new Set((membresiasNegocio || []).map((m) => m.mem_usuario_id)));

  if (idsFiltrados.length === 0) {
    return { data: [], error: null };
  }

  // 3. Traer directamente los usuarios registrados que pertenecen a este negocio
  let query = adminSupabase
    .schema("comun_seguridad")
    .from("seg_usuario")
    .select(
      "usu_id, usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma, usu_detalle_usuario"
    )
    .in("usu_id", idsFiltrados)
    .order("usu_creado_en", { ascending: false })
    .limit(50);

  const texto = consulta.trim();
  if (texto) {
    const escapado = texto.replace(/[%,]/g, "");
    query = query.or(
      `usu_nombres.ilike.%${escapado}%,usu_apellidos.ilike.%${escapado}%,usu_correo.ilike.%${escapado}%`,
    );
  }

  let { data: usuarios, error } = await query;
  if (error || !usuarios || usuarios.length === 0) {
    // Fallback a cliente servidor si adminSupabase fallo
    let qServ = supabase
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select(
        "usu_id, usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma, usu_detalle_usuario"
      )
      .in("usu_id", idsFiltrados)
      .order("usu_creado_en", { ascending: false })
      .limit(50);
    if (texto) {
      const escapado = texto.replace(/[%,]/g, "");
      qServ = qServ.or(
        `usu_nombres.ilike.%${escapado}%,usu_apellidos.ilike.%${escapado}%,usu_correo.ilike.%${escapado}%`,
      );
    }
    const resServ = await qServ;
    if (resServ.data && resServ.data.length > 0) {
      usuarios = resServ.data;
      error = null;
    }
  }

  if (error) return { data: [], error: error.message };
  if (!usuarios || usuarios.length === 0) return { data: [], error: null };

  // 4. Mapear membresías específicas del negocio
  const mapaMembresia = new Map<string, any>();
  (membresiasNegocio || []).forEach((m) => {
    mapaMembresia.set(m.mem_usuario_id, m);
  });

  // 5. Traer perfiles asociados directamente por mem_id (solo de este negocio)
  const memIds = Array.from(mapaMembresia.values()).map((m) => m.mem_id).filter(Boolean);
  const mapaPerfilesMembresia = new Map<string, Array<{ per_clave: string; per_nivel: number }>>();

  if (memIds.length > 0) {
    const { data: mpData } = await adminSupabase
      .schema("comun_seguridad")
      .from("seg_membresia_perfil")
      .select("mpe_membresia_id, seg_perfil(per_clave, per_nivel)")
      .in("mpe_membresia_id", memIds);

    (mpData || []).forEach((row: any) => {
      if (row.seg_perfil && row.mpe_membresia_id) {
        const list = mapaPerfilesMembresia.get(row.mpe_membresia_id) || [];
        list.push(row.seg_perfil);
        mapaPerfilesMembresia.set(row.mpe_membresia_id, list);
      }
    });
  }

  // 6. Construir resultado tipado para la tabla
  const resultado: UsuarioConMembresia[] = usuarios.map((u) => {
    const m = mapaMembresia.get(u.usu_id);
    const perfilesRaw = m?.mem_id ? (mapaPerfilesMembresia.get(m.mem_id) || []) : [];
    const perfilesOrdenados = [...perfilesRaw].sort((a, b) => b.per_nivel - a.per_nivel);

    let listaClaves = perfilesOrdenados.map((p) => {
      const c = p.per_clave.toUpperCase();
      return negocioCanon === "tinkay" && c === "VENDEDOR" ? "VENTAS" : c;
    });
    if (m?.mem_rol) {
      const rolMembresia =
        negocioCanon === "tinkay" && m.mem_rol.toUpperCase() === "VENDEDOR"
          ? "VENTAS"
          : m.mem_rol.toUpperCase();
      if (!listaClaves.includes(rolMembresia)) {
        listaClaves.push(rolMembresia);
      }
    }

    const correoLower = (u.usu_correo || "").toLowerCase().trim();
    const esPropietarioTinkay =
      correoLower === "tinkay.uio@gmail.com" || correoLower === "kleber.toapanta.ch@gmail.com";

    // En Tinkay, ningún usuario ajeno a los propietarios hereda SUPERADMIN de plataforma por accidente
    if (negocioCanon === "tinkay" && !esPropietarioTinkay) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const tieneRolExplicitoTinkay = Boolean((u as any)?.usu_detalle_usuario?.roles_explicitos_tinkay);
      if (!tieneRolExplicitoTinkay) {
        listaClaves = listaClaves.filter((c) => c !== "SUPERADMIN" && c !== "ADMINISTRADOR" && c !== "ADMIN");
      } else {
        listaClaves = listaClaves.filter((c) => c !== "SUPERADMIN");
      }
    }

    if (!listaClaves.includes("CLIENTE")) {
      listaClaves.push("CLIENTE");
    }
    listaClaves = listaClaves.filter((c) => esPerfilPermitidoEnNegocio(c, negocioCanon, true));

    let nMax = 10;
    for (const c of listaClaves) {
      if (c === "SUPERADMIN") nMax = Math.max(nMax, 100);
      else if (c === "ADMIN" || c === "ADMINISTRADOR") nMax = Math.max(nMax, 80);
      else if (c === "ABOGADO" || c === "TECNICO") nMax = Math.max(nMax, 50);
      else if (c === "OPERADOR" || c === "AUXILIAR") nMax = Math.max(nMax, 30);
      else if (c === "VENTAS" || c === "VENDEDOR") nMax = Math.max(nMax, 20);
      else if (c === "TALLER" || c === "FLORISTA") nMax = Math.max(nMax, 18);
      else if (c === "DELIVERY" || c === "REPARTIDOR") nMax = Math.max(nMax, 15);
      else if (c === "DELIVERY_EXTERNO" || c === "SUBCONTRATADO") nMax = Math.max(nMax, 12);
    }

    if (negocioCanon === "tinkay") {
      if (esPropietarioTinkay) {
        listaClaves = Array.from(new Set(["SUPERADMIN", ...listaClaves]));
        nMax = 100;
      }
    } else if (
      u.usu_superadmin_plataforma ||
      correoLower === "kleber.toapanta.ch@gmail.com" ||
      correoLower === "jesus251296@gmail.com"
    ) {
      listaClaves = Array.from(new Set(["SUPERADMIN", ...listaClaves]));
      nMax = 100;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const regNegocio = (u as any)?.usu_detalle_usuario?.registros_negocio?.[negocioCanon];

    return {
      usu_id: u.usu_id,
      usu_nombres: regNegocio?.nombres ?? u.usu_nombres,
      usu_apellidos: regNegocio?.apellidos ?? u.usu_apellidos,
      usu_correo: u.usu_correo,
      perfiles: Array.from(new Set(listaClaves)),
      nivelMaximo: nMax,
      mem_estado: m?.mem_estado || "ACTIVO",
    };
  });

  return { data: resultado, error: null };
}
