"use server";

// Sincroniza los gastos y ventas que se registraron SIN CONEXIÓN en el celular.
// Al volver internet: Aria lee la foto del comprobante, se completan los campos que se puedan
// y se registra con el VALOR que puso la persona. Cada registro trae un uuid creado en el
// celular: si la sincronización se repite (señal intermitente), no se duplica.

import { crearClienteAdmin, crearClienteServidor } from "@eco/supabase/servidor";
import { analizarComprobanteGastoIaAction, registrarGastoAction } from "./acciones-gastos";
import {
  analizarComprobanteVentaIaAction,
  registrarVentaManualAction,
} from "./acciones-ventas-manuales";
import { METODOS_PAGO_GASTO, type MetodoPagoGasto } from "./gastos";
import { METODOS_PAGO_VENTA, type MetodoPagoVenta } from "./ventas-manuales";

export interface EntradaSincronizacionSinConexion {
  uuid: string;
  negocio: string;
  monto: number;
  metodoPago?: string | null;
  nota?: string | null;
  fotoDataUrl?: string | null;
  capturadoEn: string;
  responsableNombre?: string | null;
}

export type ResultadoSincronizacionSinConexion =
  | { ok: true; yaExistia?: boolean; revisar?: string[] }
  | { ok: false; error: string; requiereSesion?: boolean };

function fechaHoraEcuador(iso: string): { fecha: string; hora: string; legible: string } {
  const d = Number.isNaN(new Date(iso).getTime()) ? new Date() : new Date(iso);
  return {
    fecha: d.toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" }),
    hora: d.toLocaleTimeString("es-EC", {
      timeZone: "America/Guayaquil",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
    legible: d.toLocaleString("es-EC", { timeZone: "America/Guayaquil", dateStyle: "short", timeStyle: "short" }),
  };
}

function validarEntrada(e: EntradaSincronizacionSinConexion): string | null {
  if (!/^[0-9a-f-]{36}$/i.test(String(e.uuid || ""))) return "Registro sin identificador válido.";
  if (!Number.isFinite(Number(e.monto)) || Number(e.monto) <= 0) return "El valor debe ser mayor a $0.00.";
  if (e.fotoDataUrl && !/^data:image\/[a-zA-Z0-9+.-]+;base64,/.test(e.fotoDataUrl)) {
    return "La foto guardada no es válida.";
  }
  return null;
}

async function verificarSesion(): Promise<boolean> {
  try {
    const supabase: any = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return Boolean(user);
  } catch {
    return false;
  }
}

async function yaSincronizado(
  tabla: "com_gasto" | "com_venta_manual",
  negocio: string,
  uuid: string
): Promise<boolean> {
  const admin: any = crearClienteAdmin();
  if (!admin) return false;
  const columnaNegocio = tabla === "com_gasto" ? "gas_negocio" : "vmn_negocio";
  const columnaDetalle = tabla === "com_gasto" ? "gas_detalle_gasto" : "vmn_detalle_venta";
  const columnaId = tabla === "com_gasto" ? "gas_id" : "vmn_id";
  const { data } = await admin
    .schema("comun_comercio")
    .from(tabla)
    .select(columnaId)
    .eq(columnaNegocio, negocio)
    .eq(`${columnaDetalle}->>uuid_offline`, uuid)
    .limit(1);
  return Array.isArray(data) && data.length > 0;
}

function textoNotas(
  e: EntradaSincronizacionSinConexion,
  revisar: string[],
  extra?: string | null
): string {
  const { legible } = fechaHoraEcuador(e.capturadoEn);
  const partes = [
    `📴 Registrado sin conexión por ${e.responsableNombre?.trim() || "el equipo"} el ${legible}.`,
    ...revisar.map((r) => `⚠️ Revisar: ${r}`),
    e.nota?.trim() || null,
    extra || null,
  ];
  return partes.filter(Boolean).join("\n");
}

export async function sincronizarGastoSinConexionAction(
  e: EntradaSincronizacionSinConexion
): Promise<ResultadoSincronizacionSinConexion> {
  const invalido = validarEntrada(e);
  if (invalido) return { ok: false, error: invalido };
  if (!(await verificarSesion())) {
    return { ok: false, error: "Inicia sesión para sincronizar.", requiereSesion: true };
  }
  const negocio = String(e.negocio || "tinkay").trim().toLowerCase();
  if (await yaSincronizado("com_gasto", negocio, e.uuid)) return { ok: true, yaExistia: true };

  const monto = Math.round(Number(e.monto) * 100) / 100;
  const { fecha } = fechaHoraEcuador(e.capturadoEn);
  const revisar: string[] = [];

  // 1. Aria lee la foto (si falla, se registra igual con lo que puso la persona)
  let ia: Awaited<ReturnType<typeof analizarComprobanteGastoIaAction>>["datos"] | undefined;
  if (e.fotoDataUrl) {
    const resIa = await analizarComprobanteGastoIaAction({ negocio, imagenDataUrl: e.fotoDataUrl }).catch(
      () => null
    );
    if (resIa?.ok && resIa.datos) ia = resIa.datos;
    else revisar.push("Aria no pudo leer la foto; completa proveedor y categoría.");
  }
  const totalIa = ia?.montoTotal ?? ia?.monto ?? null;
  if (totalIa != null && Math.abs(Number(totalIa) - monto) > 0.01) {
    revisar.push(`el comprobante dice $${Number(totalIa).toFixed(2)} y se ingresó $${monto.toFixed(2)}.`);
  }

  const metodoElegido = METODOS_PAGO_GASTO.some((m) => m.codigo === e.metodoPago)
    ? (e.metodoPago as MetodoPagoGasto)
    : null;
  const base = {
    negocio,
    fechaGasto: ia?.fechaGasto || fecha,
    categoria: ia?.categoriaSugerida || "OTROS",
    descripcion: ia?.descripcionSugerida?.trim() || "Gasto registrado sin conexión",
    monto,
    metodoPago: metodoElegido ?? ia?.metodoPago ?? ("EFECTIVO" as MetodoPagoGasto),
    bancoOrigen: ia?.bancoOrigen ?? null,
    numeroComprobante: ia?.numeroComprobante ?? null,
    comprobanteDataUrl: e.fotoDataUrl || null,
    proveedorId: ia?.proveedorExistenteId ?? null,
    autoCrearProveedor: Boolean(!ia?.proveedorExistenteId && ia?.proveedorNombre),
    proveedorNombre: ia?.proveedorNombre ?? null,
    proveedorAlias: ia?.proveedorAlias ?? null,
    proveedorRucCedula: ia?.proveedorRucCedula ?? null,
    proveedorBanco: ia?.proveedorBanco ?? null,
    proveedorCuenta: ia?.proveedorCuenta ?? null,
    origenRegistro: (ia ? "IA_RECIBO" : "MANUAL") as "IA_RECIBO" | "MANUAL",
    detalleExtra: {
      uuid_offline: e.uuid,
      registrado_sin_conexion: true,
      capturado_en: e.capturadoEn,
      responsable_sin_conexion: e.responsableNombre ?? null,
    },
  };

  // 2. Registrar. Si parece repetido, se registra igual y queda marcado para revisión.
  let res = await registrarGastoAction({ ...base, notas: textoNotas(e, revisar) });
  if (!res.ok && res.requiereConfirmacionDuplicado) {
    const dup = res.duplicadoExistente;
    revisar.push(
      `posible duplicado de un gasto del ${dup?.fechaGasto ?? "?"} por $${Number(dup?.montoTotal ?? 0).toFixed(2)}${dup?.numeroComprobante ? ` (comprobante ${dup.numeroComprobante})` : ""}.`
    );
    res = await registrarGastoAction({
      ...base,
      notas: textoNotas(e, revisar),
      confirmarDuplicado: true,
      detalleExtra: { ...base.detalleExtra, posible_duplicado: dup?.id ?? true },
    });
  }
  if (!res.ok) return { ok: false, error: res.error || "No se pudo registrar el gasto." };
  return { ok: true, revisar };
}

export async function sincronizarVentaSinConexionAction(
  e: EntradaSincronizacionSinConexion
): Promise<ResultadoSincronizacionSinConexion> {
  const invalido = validarEntrada(e);
  if (invalido) return { ok: false, error: invalido };
  if (!(await verificarSesion())) {
    return { ok: false, error: "Inicia sesión para sincronizar.", requiereSesion: true };
  }
  const negocio = String(e.negocio || "tinkay").trim().toLowerCase();
  if (await yaSincronizado("com_venta_manual", negocio, e.uuid)) return { ok: true, yaExistia: true };

  const monto = Math.round(Number(e.monto) * 100) / 100;
  const { fecha, hora } = fechaHoraEcuador(e.capturadoEn);
  const revisar: string[] = [];

  let ia: Awaited<ReturnType<typeof analizarComprobanteVentaIaAction>>["datos"] | undefined;
  if (e.fotoDataUrl) {
    const resIa = await analizarComprobanteVentaIaAction({ negocio, imagenDataUrl: e.fotoDataUrl }).catch(
      () => null
    );
    if (resIa?.ok && resIa.datos) ia = resIa.datos;
    else revisar.push("Aria no pudo leer la foto; completa cliente y tipo de arreglo.");
  }
  const totalIa = ia?.montoTotal ?? ia?.monto ?? null;
  if (totalIa != null && Math.abs(Number(totalIa) - monto) > 0.01) {
    revisar.push(`el comprobante dice $${Number(totalIa).toFixed(2)} y se ingresó $${monto.toFixed(2)}.`);
  }

  const metodoElegido = METODOS_PAGO_VENTA.some((m) => m.codigo === e.metodoPago)
    ? (e.metodoPago as MetodoPagoVenta)
    : null;
  const base = {
    negocio,
    origenVenta: ia?.origenVentaSugerido ?? "LOCAL_DIRECTO",
    categoriaVenta: ia?.categoriaVentaSugerida,
    fechaVenta: ia?.fechaVenta || fecha,
    horaVenta: ia?.horaVenta || hora,
    tipoArreglo: ia?.tipoArregloSugerido || "POR_CLASIFICAR",
    descripcion: ia?.descripcionSugerida?.trim() || "Venta registrada sin conexión",
    clienteNombre: ia?.clienteNombre ?? null,
    monto,
    metodoPago: metodoElegido ?? ia?.metodoPago ?? ((e.fotoDataUrl ? "TRANSFERENCIA" : "EFECTIVO") as MetodoPagoVenta),
    bancoOrigen: ia?.bancoOrigen ?? null,
    cuentaDestino: ia?.cuentaDestino ?? null,
    numeroComprobante: ia?.numeroComprobante ?? null,
    comprobanteDataUrl: e.fotoDataUrl || null,
    origenRegistro: (ia ? "IA_COMPROBANTE" : "MANUAL") as "IA_COMPROBANTE" | "MANUAL",
    esCollage: Boolean(ia?.esCollage),
    detalleExtra: {
      uuid_offline: e.uuid,
      registrado_sin_conexion: true,
      capturado_en: e.capturadoEn,
      responsable_sin_conexion: e.responsableNombre ?? null,
    },
  };

  let res = await registrarVentaManualAction({ ...base, notas: textoNotas(e, revisar) });
  if (!res.ok && res.duplicadoDetectado) {
    const dup = res.duplicadoDetectado as any;
    revisar.push(
      `posible duplicado de una venta del ${dup?.fechaVenta ?? "?"} por $${Number(dup?.montoTotal ?? 0).toFixed(2)}.`
    );
    res = await registrarVentaManualAction({
      ...base,
      notas: textoNotas(e, revisar),
      forzarDuplicado: true,
      detalleExtra: { ...base.detalleExtra, posible_duplicado: dup?.id ?? true },
    });
  }
  if (!res.ok) return { ok: false, error: res.error || "No se pudo registrar la venta." };
  return { ok: true, revisar };
}
