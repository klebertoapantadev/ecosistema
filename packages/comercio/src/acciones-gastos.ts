"use server";

import { revalidatePath } from "next/cache";
import { invocarAgentePorNegocio } from "@eco/agentes-ia";
import { crearClienteServidor, crearClienteAdmin } from "@eco/supabase/servidor";
import {
  CATEGORIAS_GASTO,
  METODOS_PAGO_GASTO,
  normalizarTextoComparacionGasto,
  obtenerFechaHoyEcuadorYmdGasto,
  type CategoriaGasto,
  type CategoriaGastoItem,
  type EstadoGasto,
  type GastoRegistro,
  type MetodoPagoGasto,
  type ProveedorGasto,
  type ResultadoLecturaIaGasto,
} from "./gastos";

const ROLES_AUTORIZADOS_GASTOS = new Set(["OPERADOR", "ADMINISTRADOR", "SUPERADMIN"]);

function normalizarNegocioGasto(negocio: string): string {
  return String(negocio || "").trim().toLowerCase() || "tinkay";
}

async function obtenerAdminDb(): Promise<any> {
  return (crearClienteAdmin() ?? (await crearClienteServidor())) as any;
}

async function verificarAccesoStaffGastos(negocio: string): Promise<
  | { ok: true; usuarioId: string; rol: string }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioGasto(negocio);
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, error: "Debes iniciar sesión para acceder a Gastos y Proveedores." };
    }

    const admin = await obtenerAdminDb();
    const { data: usuarioRow } = await admin
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select("usu_id, usu_superadmin_plataforma")
      .eq("usu_id", user.id)
      .maybeSingle();

    if (usuarioRow?.usu_superadmin_plataforma) {
      return { ok: true, usuarioId: user.id, rol: "SUPERADMIN" };
    }

    const { data: membresia } = await admin
      .schema("comun_seguridad")
      .from("seg_membresia")
      .select("mem_rol, mem_estado")
      .eq("mem_usuario_id", user.id)
      .eq("mem_negocio", neg)
      .eq("mem_estado", "ACTIVO")
      .maybeSingle();

    const rol = String(membresia?.mem_rol || "").toUpperCase();
    if (!ROLES_AUTORIZADOS_GASTOS.has(rol)) {
      return {
        ok: false,
        error: "Solo Operadores y Administradores pueden gestionar gastos y proveedores.",
      };
    }

    return { ok: true, usuarioId: user.id, rol };
  } catch (err) {
    return {
      ok: false,
      error: `No se pudo verificar el acceso: ${extraerMensajeErrorGasto(err)}`,
    };
  }
}

function extraerMensajeErrorGasto(err: unknown): string {
  if (!err) return "Error desconocido";
  if (typeof err === "string") return err;
  const anyErr = err as { message?: string; details?: string; hint?: string };
  return anyErr.message || anyErr.details || anyErr.hint || "Error en base de datos";
}

function mapearProveedor(row: any, acumulados?: Map<string, { total: number; count: number }>): ProveedorGasto {
  const stats = acumulados?.get(row.pvg_id);
  return {
    id: row.pvg_id,
    secuencial: Number(row.pvg_secuencial || 0),
    negocio: row.pvg_negocio,
    nombre: row.pvg_nombre,
    alias: row.pvg_alias || null,
    rucCedula: row.pvg_ruc_cedula || null,
    telefono: row.pvg_telefono || null,
    email: row.pvg_email || null,
    banco: row.pvg_banco || null,
    numeroCuenta: row.pvg_numero_cuenta || null,
    categoriaDefecto: (row.pvg_categoria_defecto || "INSUMOS_FLORALES") as CategoriaGasto,
    activo: Boolean(row.pvg_activo),
    creadoEn: row.pvg_creado_en,
    actualizadoEn: row.pvg_actualizado_en,
    totalGastado: stats ? Number(stats.total.toFixed(2)) : 0,
    cantidadGastos: stats ? stats.count : 0,
  };
}

function formatearNombreUsuarioSeg(row: any): string {
  const nombreCompleto = [row?.usu_nombres, row?.usu_apellidos]
    .map((p) => String(p || "").trim())
    .filter(Boolean)
    .join(" ");
  return nombreCompleto || String(row?.usu_correo || "").trim() || "Usuario del sistema";
}

function mapearGasto(
  row: any,
  proveedoresMap?: Map<string, { nombre: string; alias: string | null }>,
  usuariosMap?: Map<string, string>
): GastoRegistro {
  const prov = row.gas_proveedor_id ? proveedoresMap?.get(row.gas_proveedor_id) : undefined;
  const detalle = (row.gas_detalle_gasto && typeof row.gas_detalle_gasto === "object"
    ? row.gas_detalle_gasto
    : {}) as Record<string, any>;
  const registradoPorId = row.gas_registrado_por ? String(row.gas_registrado_por) : null;
  const registradoPorNombre = registradoPorId
    ? usuariosMap?.get(registradoPorId) || "Usuario del sistema"
    : "Importación / Sistema";

  return {
    id: row.gas_id,
    secuencial: Number(row.gas_secuencial || 0),
    negocio: row.gas_negocio,
    proveedorId: row.gas_proveedor_id || null,
    proveedorNombre: prov?.nombre || detalle.proveedor_nombre_respaldo || null,
    proveedorAlias: prov?.alias || null,
    fechaGasto: row.gas_fecha_gasto,
    categoria: (row.gas_categoria || "OTROS") as CategoriaGasto,
    descripcion: row.gas_descripcion || "",
    monto: Number(row.gas_monto || 0),
    comisionBancaria: Number(row.gas_comision_bancaria || 0),
    ivaComision: Number(row.gas_iva_comision || 0),
    montoTotal: Number(row.gas_monto_total || 0),
    metodoPago: (row.gas_metodo_pago || "TRANSFERENCIA") as MetodoPagoGasto,
    bancoOrigen: row.gas_banco_origen || null,
    numeroComprobante: row.gas_numero_comprobante || null,
    comprobanteUrl: row.gas_comprobante_url || null,
    estado: (row.gas_estado || "REGISTRADO") as EstadoGasto,
    origenRegistro: (row.gas_origen_registro || "MANUAL") as GastoRegistro["origenRegistro"],
    notas: detalle.notas ? String(detalle.notas) : null,
    registradoPorId,
    registradoPorNombre,
    creadoEn: row.gas_creado_en,
    actualizadoEn: row.gas_actualizado_en,
  };
}

async function subirComprobanteGastoStorage(
  negocio: string,
  dataUrl: string
): Promise<{ url: string | null; error?: string }> {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    return { url: null, error: "Formato de imagen inválido." };
  }
  const mime = match[1] ?? "image/jpeg";
  const base64 = match[2] ?? "";
  const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
  const buffer = Buffer.from(base64, "base64");
  const ruta = `${negocio}/gastos-comprobantes/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const admin = await obtenerAdminDb();
  const { error } = await admin.storage.from("comun-publico").upload(ruta, buffer, {
    contentType: mime,
    upsert: false,
  });

  if (error) {
    return { url: null, error: error.message };
  }

  const { data } = admin.storage.from("comun-publico").getPublicUrl(ruta);
  return { url: data?.publicUrl || null };
}

async function resolverOCrearProveedor(params: {
  negocio: string;
  proveedorId?: string | null;
  autoCrearProveedor?: boolean;
  proveedorNombre?: string | null;
  proveedorAlias?: string | null;
  proveedorRucCedula?: string | null;
  proveedorBanco?: string | null;
  proveedorCuenta?: string | null;
  categoriaDefecto?: CategoriaGasto;
}): Promise<{ proveedorId: string | null; proveedorCreado?: ProveedorGasto | null }> {
  if (params.proveedorId) {
    return { proveedorId: params.proveedorId, proveedorCreado: null };
  }
  const nombreLimpio = String(params.proveedorNombre || "").trim();
  if (!nombreLimpio || !params.autoCrearProveedor) {
    return { proveedorId: null, proveedorCreado: null };
  }

  const admin = await obtenerAdminDb();
  const { data: existentes } = await admin
    .schema("comun_comercio")
    .from("com_proveedor_gasto")
    .select("*")
    .eq("pvg_negocio", params.negocio)
    .is("pvg_eliminado_en", null);

  const normNombre = normalizarTextoComparacionGasto(nombreLimpio);
  const cuentaLimpia = String(params.proveedorCuenta || "").replace(/[^0-9a-zA-Z]/g, "");

  const coincidencia = (existentes || []).find((p: any) => {
    const pNorm = normalizarTextoComparacionGasto(p.pvg_nombre);
    const pAlias = normalizarTextoComparacionGasto(p.pvg_alias);
    if (pNorm === normNombre || (pAlias && pAlias === normNombre)) return true;
    if (normNombre.length >= 6 && (pNorm.includes(normNombre) || normNombre.includes(pNorm))) return true;
    if (cuentaLimpia.length >= 4 && p.pvg_numero_cuenta) {
      const pCuenta = String(p.pvg_numero_cuenta).replace(/[^0-9a-zA-Z]/g, "");
      if (pCuenta.endsWith(cuentaLimpia.slice(-4))) return true;
    }
    return false;
  });

  if (coincidencia) {
    return { proveedorId: coincidencia.pvg_id, proveedorCreado: null };
  }

  const { data: nuevo, error } = await admin
    .schema("comun_comercio")
    .from("com_proveedor_gasto")
    .insert({
      pvg_negocio: params.negocio,
      pvg_nombre: nombreLimpio,
      pvg_alias: params.proveedorAlias?.trim() || null,
      pvg_ruc_cedula: params.proveedorRucCedula?.trim() || null,
      pvg_banco: params.proveedorBanco?.trim() || null,
      pvg_numero_cuenta: params.proveedorCuenta?.trim() || null,
      pvg_categoria_defecto: params.categoriaDefecto || "INSUMOS_FLORALES",
      pvg_activo: true,
      pvg_detalle_proveedor: { creado_desde_recibo_ia: true },
    })
    .select("*")
    .single();

  if (error || !nuevo) {
    return { proveedorId: null, proveedorCreado: null };
  }

  return {
    proveedorId: nuevo.pvg_id,
    proveedorCreado: mapearProveedor(nuevo),
  };
}

export async function obtenerPanelGastosYProveedoresAction(negocio: string): Promise<{
  ok: boolean;
  gastos: GastoRegistro[];
  proveedores: ProveedorGasto[];
  categorias?: CategoriaGastoItem[];
  migracionPendiente?: boolean;
  error?: string;
}> {
  const neg = normalizarNegocioGasto(negocio);
  const auth = await verificarAccesoStaffGastos(neg);
  if (!auth.ok) {
    return { ok: false, gastos: [], proveedores: [], error: auth.error };
  }

  try {
    const admin = await obtenerAdminDb();
    const [{ data: provRows, error: errProv }, { data: gastoRows, error: errGasto }, { data: catRows }] =
      await Promise.all([
        admin
          .schema("comun_comercio")
          .from("com_proveedor_gasto")
          .select("*")
          .eq("pvg_negocio", neg)
          .is("pvg_eliminado_en", null)
          .order("pvg_nombre", { ascending: true }),
        admin
          .schema("comun_comercio")
          .from("com_gasto")
          .select("*")
          .eq("gas_negocio", neg)
          .is("gas_eliminado_en", null)
          .order("gas_fecha_gasto", { ascending: false })
          .order("gas_secuencial", { ascending: false })
          .limit(500),
        admin
          .schema("comun_comercio")
          .from("com_categoria_gasto")
          .select("*")
          .eq("cga_negocio", neg)
          .is("cga_eliminado_en", null)
          .order("cga_orden", { ascending: true })
          .order("cga_nombre", { ascending: true }),
      ]);

    const errMsg = extraerMensajeErrorGasto(errProv || errGasto);
    if (errProv || errGasto) {
      const esTablaFaltante =
        errMsg.includes("does not exist") ||
        errMsg.includes("Could not find the table") ||
        errMsg.includes("schema cache");
      return {
        ok: false,
        gastos: [],
        proveedores: [],
        migracionPendiente: esTablaFaltante,
        error: errMsg,
      };
    }

    const proveedoresMap = new Map<string, { nombre: string; alias: string | null }>();
    for (const p of provRows || []) {
      proveedoresMap.set(p.pvg_id, { nombre: p.pvg_nombre, alias: p.pvg_alias || null });
    }

    const acumulados = new Map<string, { total: number; count: number }>();
    for (const g of gastoRows || []) {
      if (g.gas_estado === "ANULADO" || !g.gas_proveedor_id) continue;
      const prev = acumulados.get(g.gas_proveedor_id) || { total: 0, count: 0 };
      prev.total += Number(g.gas_monto_total || 0);
      prev.count += 1;
      acumulados.set(g.gas_proveedor_id, prev);
    }

    const usuariosIds = Array.from(
      new Set(
        (gastoRows || [])
          .map((g: any) => (g.gas_registrado_por ? String(g.gas_registrado_por) : ""))
          .filter(Boolean)
      )
    );
    const usuariosMap = new Map<string, string>();
    if (usuariosIds.length > 0) {
      const { data: usrRows } = await admin
        .schema("comun_seguridad")
        .from("seg_usuario")
        .select("usu_id, usu_nombres, usu_apellidos, usu_correo")
        .in("usu_id", usuariosIds);
      for (const u of usrRows || []) {
        usuariosMap.set(String(u.usu_id), formatearNombreUsuarioSeg(u));
      }
    }

    const categoriasMapeadas: CategoriaGastoItem[] =
      catRows && catRows.length > 0
        ? catRows.map((c: any) => ({
            id: c.cga_id,
            negocio: c.cga_negocio,
            codigo: c.cga_codigo,
            nombre: c.cga_nombre,
            orden: Number(c.cga_orden || 10),
            activo: Boolean(c.cga_activo),
          }))
        : CATEGORIAS_GASTO.map((c, idx) => ({
            id: c.codigo,
            negocio: neg,
            codigo: c.codigo,
            nombre: c.etiqueta,
            orden: idx + 1,
            activo: true,
          }));

    return {
      ok: true,
      gastos: (gastoRows || []).map((g: any) => mapearGasto(g, proveedoresMap, usuariosMap)),
      proveedores: (provRows || []).map((p: any) => mapearProveedor(p, acumulados)),
      categorias: categoriasMapeadas,
    };
  } catch (err) {
    return {
      ok: false,
      gastos: [],
      proveedores: [],
      error: extraerMensajeErrorGasto(err),
    };
  }
}

export async function registrarGastoAction(params: {
  negocio: string;
  fechaGasto: string;
  categoria: CategoriaGasto;
  descripcion: string;
  monto: number;
  comisionBancaria?: number;
  ivaComision?: number;
  metodoPago: MetodoPagoGasto;
  bancoOrigen?: string | null;
  numeroComprobante?: string | null;
  comprobanteDataUrl?: string | null;
  comprobanteUrl?: string | null;
  proveedorId?: string | null;
  autoCrearProveedor?: boolean;
  proveedorNombre?: string | null;
  proveedorAlias?: string | null;
  proveedorRucCedula?: string | null;
  proveedorBanco?: string | null;
  proveedorCuenta?: string | null;
  origenRegistro?: "MANUAL" | "IA_RECIBO";
  notas?: string | null;
  confirmarDuplicado?: boolean;
  /** Datos extra en gas_detalle_gasto (ej. uuid_offline de un registro hecho sin conexión). */
  detalleExtra?: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  gasto?: GastoRegistro;
  proveedorCreado?: ProveedorGasto | null;
  requiereConfirmacionDuplicado?: boolean;
  duplicadoExistente?: {
    id: string;
    fechaGasto: string;
    montoTotal: number;
    descripcion: string;
    numeroComprobante: string | null;
  };
  error?: string;
}> {
  const neg = normalizarNegocioGasto(params.negocio);
  const auth = await verificarAccesoStaffGastos(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const descripcion = String(params.descripcion || "").trim();
  const monto = Number(params.monto || 0);
  const comision = Number(params.comisionBancaria || 0);
  const iva = Number(params.ivaComision || 0);
  const total = Number((monto + comision + iva).toFixed(2));
  const fechaReal = params.fechaGasto || obtenerFechaHoyEcuadorYmdGasto();
  const compLimpio = String(params.numeroComprobante || "").trim();

  if (!descripcion) {
    return { ok: false, error: "Ingresa una descripción para el gasto." };
  }
  if (!Number.isFinite(monto) || monto <= 0) {
    return { ok: false, error: "El monto debe ser mayor a $0.00." };
  }

  try {
    const admin = await obtenerAdminDb();

    // Control de duplicados en servidor (alerta y exige confirmación explícita)
    if (!params.confirmarDuplicado) {
      let dup: any = null;
      if (compLimpio.length >= 3) {
        const { data: porComp } = await admin
          .schema("comun_comercio")
          .from("com_gasto")
          .select("gas_id, gas_fecha_gasto, gas_monto_total, gas_descripcion, gas_numero_comprobante")
          .eq("gas_negocio", neg)
          .is("gas_eliminado_en", null)
          .neq("gas_estado", "ANULADO")
          .ilike("gas_numero_comprobante", compLimpio)
          .limit(1)
          .maybeSingle();
        if (porComp) dup = porComp;
      }
      if (!dup && params.proveedorId) {
        const { data: porFechaMonto } = await admin
          .schema("comun_comercio")
          .from("com_gasto")
          .select("gas_id, gas_fecha_gasto, gas_monto_total, gas_descripcion, gas_numero_comprobante")
          .eq("gas_negocio", neg)
          .eq("gas_fecha_gasto", fechaReal)
          .eq("gas_monto_total", total)
          .eq("gas_proveedor_id", params.proveedorId)
          .is("gas_eliminado_en", null)
          .neq("gas_estado", "ANULADO")
          .limit(1)
          .maybeSingle();
        if (porFechaMonto) dup = porFechaMonto;
      }
      if (dup) {
        return {
          ok: false,
          requiereConfirmacionDuplicado: true,
          duplicadoExistente: {
            id: dup.gas_id,
            fechaGasto: dup.gas_fecha_gasto,
            montoTotal: Number(dup.gas_monto_total || 0),
            descripcion: dup.gas_descripcion || "",
            numeroComprobante: dup.gas_numero_comprobante || null,
          },
          error: "Ya existe un comprobante similar registrado.",
        };
      }
    }

    let comprobanteUrl = params.comprobanteUrl || null;
    if (params.comprobanteDataUrl && params.comprobanteDataUrl.startsWith("data:image/")) {
      const up = await subirComprobanteGastoStorage(neg, params.comprobanteDataUrl);
      if (up.url) comprobanteUrl = up.url;
    }

    const { proveedorId, proveedorCreado } = await resolverOCrearProveedor({
      negocio: neg,
      proveedorId: params.proveedorId,
      autoCrearProveedor: params.autoCrearProveedor,
      proveedorNombre: params.proveedorNombre,
      proveedorAlias: params.proveedorAlias,
      proveedorRucCedula: params.proveedorRucCedula,
      proveedorBanco: params.proveedorBanco,
      proveedorCuenta: params.proveedorCuenta,
      categoriaDefecto: params.categoria,
    });

    const { data, error } = await admin
      .schema("comun_comercio")
      .from("com_gasto")
      .insert({
        gas_negocio: neg,
        gas_proveedor_id: proveedorId,
        gas_fecha_gasto: params.fechaGasto || obtenerFechaHoyEcuadorYmdGasto(),
        gas_categoria: params.categoria || "OTROS",
        gas_descripcion: descripcion,
        gas_monto: Number(monto.toFixed(2)),
        gas_comision_bancaria: Number(comision.toFixed(2)),
        gas_iva_comision: Number(iva.toFixed(2)),
        gas_monto_total: total,
        gas_metodo_pago: params.metodoPago || "TRANSFERENCIA",
        gas_banco_origen: params.bancoOrigen?.trim() || null,
        gas_numero_comprobante: params.numeroComprobante?.trim() || null,
        gas_comprobante_url: comprobanteUrl,
        gas_estado: "REGISTRADO",
        gas_origen_registro: params.origenRegistro || "MANUAL",
        gas_registrado_por: auth.usuarioId,
        gas_editado_por: auth.usuarioId,
        gas_detalle_gasto: {
          ...(params.detalleExtra ?? {}),
          notas: params.notas?.trim() || null,
          proveedor_nombre_respaldo: params.proveedorNombre?.trim() || null,
        },
      })
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: extraerMensajeErrorGasto(error) };
    }

    const usuariosMap = new Map<string, string>();
    const { data: usrRow } = await admin
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select("usu_id, usu_nombres, usu_apellidos, usu_correo")
      .eq("usu_id", auth.usuarioId)
      .maybeSingle();
    if (usrRow) {
      usuariosMap.set(String(usrRow.usu_id), formatearNombreUsuarioSeg(usrRow));
    }

    revalidatePath("/panel/gastos");
    return {
      ok: true,
      gasto: mapearGasto(data, undefined, usuariosMap),
      proveedorCreado: proveedorCreado || null,
    };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorGasto(err) };
  }
}

export async function actualizarGastoAction(params: {
  negocio: string;
  id: string;
  fechaGasto: string;
  categoria: CategoriaGasto;
  descripcion: string;
  monto: number;
  comisionBancaria?: number;
  ivaComision?: number;
  metodoPago: MetodoPagoGasto;
  bancoOrigen?: string | null;
  numeroComprobante?: string | null;
  estado?: EstadoGasto;
  proveedorId?: string | null;
  autoCrearProveedor?: boolean;
  proveedorNombre?: string | null;
  comprobanteDataUrl?: string | null;
  comprobanteUrl?: string | null;
  notas?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const neg = normalizarNegocioGasto(params.negocio);
  const auth = await verificarAccesoStaffGastos(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const descripcion = String(params.descripcion || "").trim();
  const monto = Number(params.monto || 0);
  const comision = Number(params.comisionBancaria || 0);
  const iva = Number(params.ivaComision || 0);
  const total = Number((monto + comision + iva).toFixed(2));

  if (!descripcion || monto <= 0) {
    return { ok: false, error: "Descripción y monto mayor a $0.00 son obligatorios." };
  }

  try {
    let comprobanteUrl = params.comprobanteUrl ?? undefined;
    if (params.comprobanteDataUrl && params.comprobanteDataUrl.startsWith("data:image/")) {
      const up = await subirComprobanteGastoStorage(neg, params.comprobanteDataUrl);
      if (up.url) comprobanteUrl = up.url;
    }

    const { proveedorId } = await resolverOCrearProveedor({
      negocio: neg,
      proveedorId: params.proveedorId,
      autoCrearProveedor: params.autoCrearProveedor,
      proveedorNombre: params.proveedorNombre,
      categoriaDefecto: params.categoria,
    });

    const payload: Record<string, any> = {
      gas_proveedor_id: proveedorId,
      gas_fecha_gasto: params.fechaGasto,
      gas_categoria: params.categoria,
      gas_descripcion: descripcion,
      gas_monto: Number(monto.toFixed(2)),
      gas_comision_bancaria: Number(comision.toFixed(2)),
      gas_iva_comision: Number(iva.toFixed(2)),
      gas_monto_total: total,
      gas_metodo_pago: params.metodoPago,
      gas_banco_origen: params.bancoOrigen?.trim() || null,
      gas_numero_comprobante: params.numeroComprobante?.trim() || null,
      gas_estado: params.estado || "REGISTRADO",
      gas_editado_por: auth.usuarioId,
      gas_actualizado_en: new Date().toISOString(),
      gas_detalle_gasto: {
        notas: params.notas?.trim() || null,
        proveedor_nombre_respaldo: params.proveedorNombre?.trim() || null,
      },
    };
    if (comprobanteUrl !== undefined) {
      payload.gas_comprobante_url = comprobanteUrl;
    }

    const admin = await obtenerAdminDb();
    const { error } = await admin
      .schema("comun_comercio")
      .from("com_gasto")
      .update(payload)
      .eq("gas_id", params.id)
      .eq("gas_negocio", neg);

    if (error) {
      return { ok: false, error: extraerMensajeErrorGasto(error) };
    }

    revalidatePath("/panel/gastos");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorGasto(err) };
  }
}

export async function eliminarGastoAction(params: {
  negocio: string;
  id: string;
}): Promise<{ ok: boolean; error?: string }> {
  const neg = normalizarNegocioGasto(params.negocio);
  const auth = await verificarAccesoStaffGastos(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  try {
    const admin = await obtenerAdminDb();
    const { data, error } = await admin
      .schema("comun_comercio")
      .rpc("com_fn_eliminar_gasto", {
        p_negocio: neg,
        p_gasto_id: params.id,
      });

    if (error) {
      return { ok: false, error: extraerMensajeErrorGasto(error) };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo eliminar el gasto.") };
    }

    revalidatePath("/panel/gastos");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorGasto(err) };
  }
}

export async function guardarProveedorGastoAction(params: {
  negocio: string;
  id?: string | null;
  nombre: string;
  alias?: string | null;
  rucCedula?: string | null;
  telefono?: string | null;
  email?: string | null;
  banco?: string | null;
  numeroCuenta?: string | null;
  categoriaDefecto?: CategoriaGasto;
  activo?: boolean;
}): Promise<{ ok: boolean; proveedor?: ProveedorGasto; error?: string }> {
  const neg = normalizarNegocioGasto(params.negocio);
  const auth = await verificarAccesoStaffGastos(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const nombre = String(params.nombre || "").trim();
  if (!nombre) {
    return { ok: false, error: "El nombre del proveedor es obligatorio." };
  }

  try {
    const admin = await obtenerAdminDb();
    const payload = {
      pvg_negocio: neg,
      pvg_nombre: nombre,
      pvg_alias: params.alias?.trim() || null,
      pvg_ruc_cedula: params.rucCedula?.trim() || null,
      pvg_telefono: params.telefono?.trim() || null,
      pvg_email: params.email?.trim() || null,
      pvg_banco: params.banco?.trim() || null,
      pvg_numero_cuenta: params.numeroCuenta?.trim() || null,
      pvg_categoria_defecto: params.categoriaDefecto || "INSUMOS_FLORALES",
      pvg_activo: params.activo ?? true,
      pvg_actualizado_en: new Date().toISOString(),
    };

    const query = params.id
      ? admin
          .schema("comun_comercio")
          .from("com_proveedor_gasto")
          .update(payload)
          .eq("pvg_id", params.id)
          .eq("pvg_negocio", neg)
          .select("*")
          .single()
      : admin
          .schema("comun_comercio")
          .from("com_proveedor_gasto")
          .insert(payload)
          .select("*")
          .single();

    const { data, error } = await query;
    if (error || !data) {
      return { ok: false, error: extraerMensajeErrorGasto(error) };
    }

    revalidatePath("/panel/gastos");
    return { ok: true, proveedor: mapearProveedor(data) };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorGasto(err) };
  }
}

export async function guardarCategoriaGastoAction(params: {
  negocio: string;
  id?: string | null;
  nombre: string;
  orden?: number;
  activo?: boolean;
}): Promise<{ ok: boolean; categoria?: CategoriaGastoItem; error?: string }> {
  const neg = normalizarNegocioGasto(params.negocio);
  const auth = await verificarAccesoStaffGastos(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const nombre = String(params.nombre || "").trim();
  if (!nombre) {
    return { ok: false, error: "El nombre de la categoría es obligatorio." };
  }

  try {
    const admin = await obtenerAdminDb();
    if (params.id && !params.id.includes("_")) {
      const { data, error } = await admin
        .schema("comun_comercio")
        .from("com_categoria_gasto")
        .update({
          cga_nombre: nombre,
          cga_orden: Number(params.orden ?? 10),
          cga_activo: params.activo ?? true,
          cga_actualizado_en: new Date().toISOString(),
        })
        .eq("cga_id", params.id)
        .eq("cga_negocio", neg)
        .select("*")
        .single();
      if (error || !data) return { ok: false, error: extraerMensajeErrorGasto(error) };
      revalidatePath("/panel/gastos");
      return {
        ok: true,
        categoria: {
          id: data.cga_id,
          negocio: data.cga_negocio,
          codigo: data.cga_codigo,
          nombre: data.cga_nombre,
          orden: Number(data.cga_orden || 10),
          activo: Boolean(data.cga_activo),
        },
      };
    }

    const baseCodigo = nombre
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || `CAT_${Date.now()}`;

    const { data, error } = await admin
      .schema("comun_comercio")
      .from("com_categoria_gasto")
      .insert({
        cga_negocio: neg,
        cga_codigo: baseCodigo,
        cga_nombre: nombre,
        cga_orden: Number(params.orden ?? 20),
        cga_activo: params.activo ?? true,
      })
      .select("*")
      .single();

    if (error || !data) return { ok: false, error: extraerMensajeErrorGasto(error) };
    revalidatePath("/panel/gastos");
    return {
      ok: true,
      categoria: {
        id: data.cga_id,
        negocio: data.cga_negocio,
        codigo: data.cga_codigo,
        nombre: data.cga_nombre,
        orden: Number(data.cga_orden || 20),
        activo: Boolean(data.cga_activo),
      },
    };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorGasto(err) };
  }
}

export async function analizarComprobanteGastoIaAction(params: {
  negocio: string;
  imagenDataUrl: string;
}): Promise<{ ok: boolean; datos?: ResultadoLecturaIaGasto; error?: string }> {
  const neg = normalizarNegocioGasto(params.negocio);
  const auth = await verificarAccesoStaffGastos(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const match = String(params.imagenDataUrl || "").match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) {
    return { ok: false, error: "Sube o toma una foto válida del comprobante (JPG, PNG o WebP)." };
  }
  const mimeType = match[1] ?? "image/jpeg";
  const base64Data = match[2] ?? "";

  const hoyYmd = obtenerFechaHoyEcuadorYmdGasto();
  let listaCategorias = CATEGORIAS_GASTO.map((c) => ({ codigo: String(c.codigo), nombre: String(c.etiqueta) }));
  try {
    const admin = await obtenerAdminDb();
    const { data: catRows } = await admin
      .schema("comun_comercio")
      .from("com_categoria_gasto")
      .select("cga_codigo, cga_nombre")
      .eq("cga_negocio", neg)
      .eq("cga_activo", true)
      .is("cga_eliminado_en", null)
      .order("cga_orden", { ascending: true });
    if (catRows && catRows.length > 0) {
      listaCategorias = catRows.map((c: any) => ({ codigo: c.cga_codigo, nombre: c.cga_nombre }));
    }
  } catch {
    // usar respaldo por defecto
  }
  const categoriasPermitidas = listaCategorias.map((c) => c.codigo).join(" | ");
  const metodosPermitidos = METODOS_PAGO_GASTO.map((m) => m.codigo).join(" | ");

  const prompt = `Eres ARIA, asistente financiera y contable para una floristería en Ecuador (${neg}). Hoy es ${hoyYmd}.
Analiza la imagen de este comprobante de gasto (transferencia bancaria Banco Pichincha / Produbanco / Guayaquil / Solidario, recibo Deuna!, factura comercial, nota de venta o pago de servicios básicos) y extrae TODA la información posible.
Responde EXCLUSIVAMENTE un objeto JSON válido sin markdown ni texto adicional con estas claves exactas:
{
  "fechaGasto": "YYYY-MM-DD o null",
  "proveedorNombre": "nombre completo del beneficiario / comercio / empresa que recibe el pago, o null",
  "proveedorAlias": "nombre corto comercial si se deduce (ej. Nayeflor, Oasis, EPMAPS), o null",
  "proveedorRucCedula": "RUC o cédula si consta, o null",
  "proveedorBanco": "banco destino del proveedor si consta (ej. Banco Pichincha, Banco Solidario), o null",
  "proveedorCuenta": "cuenta destino parcial o completa si consta (ej. *** *** 8033), o null",
  "monto": 0.00,
  "comisionBancaria": 0.00,
  "ivaComision": 0.00,
  "montoTotal": 0.00,
  "metodoPago": "${metodosPermitidos}",
  "bancoOrigen": "banco o cuenta de origen (ej. Banco Pichincha 220 672 3981, Deuna), o null",
  "numeroComprobante": "número de comprobante o transacción, o null",
  "categoriaSugerida": "${categoriasPermitidas}",
  "descripcionSugerida": "descripción corta y clara del gasto (ej. Motivo del comprobante o compra en proveedor)"
}
Reglas:
- Si el recibo es Deuna!, metodoPago = "DEUNA". Si es pago de agua/luz/internet, metodoPago = "PAGO_SERVICIOS".
- monto es el valor principal transferido o pagado; montoTotal = monto + comisionBancaria + ivaComision.
- Si la fecha dice "14 de diciembre de 2026" o "14 dic 2026", devuélvela como "2026-12-14".`;

  let jsonIa: Record<string, any> | null = null;
  let modeloUsado = "";
  let comprobanteUrlSubido: string | null = null;
  let errorAria: string | null = null;

  // Prioridad 1: ARIA oficial del ecosistema (@eco/agentes-ia + Vault cfg_aria), igual que Tranqi y Conteo de Rosas
  try {
    const supabaseSrv = await crearClienteServidor();
    const {
      data: { session },
    } = await supabaseSrv.auth.getSession();
    const up = await subirComprobanteGastoStorage(neg, params.imagenDataUrl);
    if (up.url) {
      comprobanteUrlSubido = up.url;
      const respAria = await invocarAgentePorNegocio(neg, prompt, {
        imageUrls: [up.url],
        accessToken: session?.access_token,
        tiempoMaximoMs: 45000,
      });
      const rawAria = String(respAria?.response || "").trim();
      const mJson = rawAria.match(/\{[\s\S]*\}/);
      if (mJson) {
        jsonIa = JSON.parse(mJson[0]);
        modeloUsado = "ARIA";
      }
    } else if (up.error) {
      errorAria = up.error;
    }
  } catch (err) {
    errorAria = extraerMensajeErrorGasto(err);
  }

  // Prioridad 2 (respaldo): OpenRouter multimodal
  if (!jsonIa) {
    const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
    if (openRouterKey) {
      for (const modelo of ["google/gemini-2.5-flash", "google/gemini-2.0-flash-001"]) {
        try {
          const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${openRouterKey}`,
            },
            body: JSON.stringify({
              model: modelo,
              temperature: 0.1,
              messages: [
                {
                  role: "user",
                  content: [
                    { type: "text", text: prompt },
                    { type: "image_url", image_url: { url: params.imagenDataUrl } },
                  ],
                },
              ],
            }),
            signal: AbortSignal.timeout(25000),
          });
          if (res.ok) {
            const payload: any = await res.json().catch(() => null);
            const rawTxt = String(payload?.choices?.[0]?.message?.content || "").trim();
            const mJson = rawTxt.match(/\{[\s\S]*\}/);
            if (mJson) {
              jsonIa = JSON.parse(mJson[0]);
              modeloUsado = modelo;
              break;
            }
          }
        } catch {
          // intentar siguiente modelo
        }
      }
    }
  }

  // Prioridad 3 (respaldo): Gemini API directo
  if (!jsonIa) {
    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ""
    ).trim();
    if (geminiKey) {
      for (const modelo of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      { text: prompt },
                      { inline_data: { mime_type: mimeType, data: base64Data } },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: "application/json",
                },
              }),
              signal: AbortSignal.timeout(25000),
            }
          );
          if (res.ok) {
            const payload: any = await res.json().catch(() => null);
            const rawTxt = String(payload?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
            const mJson = rawTxt.match(/\{[\s\S]*\}/);
            if (mJson) {
              jsonIa = JSON.parse(mJson[0]);
              modeloUsado = modelo;
              break;
            }
          }
        } catch {
          // intentar siguiente modelo
        }
      }
    }
  }

  if (!jsonIa) {
    return {
      ok: false,
      error: errorAria
        ? `ARIA no pudo analizar el comprobante: ${errorAria}`
        : "ARIA no devolvió datos legibles del comprobante. Verifica que el agente ARIA esté activo en /panel/aria.",
    };
  }

  const monto = Number(jsonIa.monto || 0) || 0;
  const comision = Number(jsonIa.comisionBancaria || 0) || 0;
  const iva = Number(jsonIa.ivaComision || 0) || 0;
  const montoTotal = Number(jsonIa.montoTotal || 0) || Number((monto + comision + iva).toFixed(2));

  const categoriaValida = listaCategorias.some((c) => c.codigo === jsonIa?.categoriaSugerida)
    ? (jsonIa.categoriaSugerida as CategoriaGasto)
    : "INSUMOS_FLORALES";
  const metodoValido = METODOS_PAGO_GASTO.some((m) => m.codigo === jsonIa?.metodoPago)
    ? (jsonIa.metodoPago as MetodoPagoGasto)
    : "TRANSFERENCIA";

  // Buscar si el proveedor ya existe en el directorio del negocio
  let proveedorExistenteId: string | null = null;
  let proveedorExistenteNombre: string | null = null;

  if (jsonIa.proveedorNombre || jsonIa.proveedorCuenta) {
    const admin = await obtenerAdminDb();
    const { data: provs } = await admin
      .schema("comun_comercio")
      .from("com_proveedor_gasto")
      .select("pvg_id, pvg_nombre, pvg_alias, pvg_numero_cuenta")
      .eq("pvg_negocio", neg)
      .is("pvg_eliminado_en", null);

    const normBusq = normalizarTextoComparacionGasto(jsonIa.proveedorNombre);
    const cuentaBusq = String(jsonIa.proveedorCuenta || "").replace(/[^0-9a-zA-Z]/g, "");

    const matchProv = (provs || []).find((p: any) => {
      const pNorm = normalizarTextoComparacionGasto(p.pvg_nombre);
      const pAlias = normalizarTextoComparacionGasto(p.pvg_alias);
      if (normBusq && (pNorm === normBusq || (pAlias && pAlias === normBusq))) return true;
      if (normBusq.length >= 6 && (pNorm.includes(normBusq) || normBusq.includes(pNorm))) return true;
      if (cuentaBusq.length >= 4 && p.pvg_numero_cuenta) {
        const pCta = String(p.pvg_numero_cuenta).replace(/[^0-9a-zA-Z]/g, "");
        if (pCta.endsWith(cuentaBusq.slice(-4))) return true;
      }
      return false;
    });

    if (matchProv) {
      proveedorExistenteId = matchProv.pvg_id;
      proveedorExistenteNombre = matchProv.pvg_nombre;
    }
  }

  return {
    ok: true,
    datos: {
      fechaGasto: jsonIa.fechaGasto || hoyYmd,
      proveedorNombre: jsonIa.proveedorNombre || null,
      proveedorAlias: jsonIa.proveedorAlias || null,
      proveedorRucCedula: jsonIa.proveedorRucCedula || null,
      proveedorBanco: jsonIa.proveedorBanco || null,
      proveedorCuenta: jsonIa.proveedorCuenta || null,
      monto: monto > 0 ? monto : null,
      comisionBancaria: comision,
      ivaComision: iva,
      montoTotal: montoTotal > 0 ? montoTotal : null,
      metodoPago: metodoValido,
      bancoOrigen: jsonIa.bancoOrigen || null,
      numeroComprobante: jsonIa.numeroComprobante || null,
      categoriaSugerida: categoriaValida,
      descripcionSugerida: jsonIa.descripcionSugerida || null,
      proveedorExistenteId,
      proveedorExistenteNombre,
      comprobanteUrl: comprobanteUrlSubido,
      modeloIa: modeloUsado,
    },
  };
}
