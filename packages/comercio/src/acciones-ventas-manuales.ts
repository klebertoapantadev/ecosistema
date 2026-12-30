"use server";

import { revalidatePath } from "next/cache";
import { invocarAgentePorNegocio } from "@eco/agentes-ia";
import { crearClienteAdmin, crearClienteServidor } from "@eco/supabase/servidor";
import {
  CATEGORIAS_VENTA,
  CUENTAS_DESTINO_VENTA,
  METODOS_PAGO_VENTA,
  ORIGENES_VENTA,
  TIPOS_ARREGLO_VENTA,
  inferirCategoriaPorTipoArreglo,
  obtenerFechaHoyEcuadorYmdVenta,
  obtenerHoraAhoraEcuadorHmVenta,
  type CategoriaVenta,
  type EstadoVentaManual,
  type MetodoPagoVenta,
  type OrigenVentaManual,
  type PedidoVinculableResumen,
  type ResultadoLecturaIaVenta,
  type TipoArregloVenta,
  type VentaManualRegistro,
} from "./ventas-manuales";

const ROLES_LECTURA_REGISTRO_VENTAS = new Set([
  "VENTAS",
  "OPERADOR",
  "ADMINISTRADOR",
  "SUPERADMIN",
]);
const ROLES_VALIDACION_VENTAS = new Set(["OPERADOR", "ADMINISTRADOR", "SUPERADMIN"]);

function normalizarNegocioVenta(negocio: string): string {
  return String(negocio || "").trim().toLowerCase() || "tinkay";
}

function extraerMensajeErrorVenta(err: unknown): string {
  if (!err) return "Error desconocido";
  if (typeof err === "string") return err;
  const anyErr = err as { message?: string; details?: string; hint?: string };
  return anyErr.message || anyErr.details || anyErr.hint || "Error en base de datos";
}

async function obtenerAdminDb(): Promise<any> {
  return (crearClienteAdmin() ?? (await crearClienteServidor())) as any;
}

async function verificarAccesoStaffVentas(negocio: string): Promise<
  | {
      ok: true;
      usuarioId: string;
      usuarioNombre: string;
      rol: string;
      puedeValidar: boolean;
      puedeEliminar: boolean;
    }
  | { ok: false; error: string }
> {
  try {
    const neg = normalizarNegocioVenta(negocio);
    const supabase = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, error: "Debes iniciar sesión para acceder a Ventas y Transferencias." };
    }

    const admin = await obtenerAdminDb();
    const { data: usuarioRow } = await admin
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select("usu_id, usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma")
      .eq("usu_id", user.id)
      .maybeSingle();

    const nombreCompleto =
      [usuarioRow?.usu_nombres, usuarioRow?.usu_apellidos]
        .map((p) => String(p || "").trim())
        .filter(Boolean)
        .join(" ") ||
      String(user.email || "Usuario Tinkay");

    if (usuarioRow?.usu_superadmin_plataforma) {
      return {
        ok: true,
        usuarioId: user.id,
        usuarioNombre: nombreCompleto,
        rol: "SUPERADMIN",
        puedeValidar: true,
        puedeEliminar: true,
      };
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
    if (!ROLES_LECTURA_REGISTRO_VENTAS.has(rol)) {
      return {
        ok: false,
        error: "Solo personal de Ventas, Operadores y Administradores pueden gestionar ventas manuales.",
      };
    }

    const puedeValidar = ROLES_VALIDACION_VENTAS.has(rol);
    return {
      ok: true,
      usuarioId: user.id,
      usuarioNombre: nombreCompleto,
      rol,
      puedeValidar,
      puedeEliminar: puedeValidar,
    };
  } catch (err) {
    return {
      ok: false,
      error: `No se pudo verificar acceso: ${extraerMensajeErrorVenta(err)}`,
    };
  }
}

function normalizarCategoriaVenta(
  categoria: string | null | undefined,
  tipoArreglo: string | null | undefined
): CategoriaVenta {
  const candidata = String(categoria || "").trim().toUpperCase();
  const existe = CATEGORIAS_VENTA.find((c) => c.codigo === candidata);
  if (existe) return existe.codigo;
  return inferirCategoriaPorTipoArreglo(tipoArreglo);
}

function formatearFechaHoraEcuadorDesdeIso(iso: string | null | undefined): {
  fecha: string;
  hora: string | null;
} {
  if (!iso) {
    return { fecha: obtenerFechaHoyEcuadorYmdVenta(), hora: null };
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { fecha: String(iso).slice(0, 10) || obtenerFechaHoyEcuadorYmdVenta(), hora: null };
  }
  try {
    const fecha = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Guayaquil",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
    const hora = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Guayaquil",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
    return { fecha, hora };
  } catch {
    return { fecha: d.toISOString().slice(0, 10), hora: null };
  }
}

function mapearVentaManual(row: any): VentaManualRegistro {
  const detalle =
    row.vmn_detalle_venta && typeof row.vmn_detalle_venta === "object"
      ? (row.vmn_detalle_venta as Record<string, any>)
      : {};

  return {
    id: row.vmn_id,
    secuencial: Number(row.vmn_secuencial || 0),
    negocio: row.vmn_negocio,
    origenVenta: (row.vmn_origen_venta || "LOCAL_DIRECTO") as OrigenVentaManual,
    categoriaVenta:
      row.vmn_categoria_venta || inferirCategoriaPorTipoArreglo(row.vmn_tipo_arreglo),
    ordenTallerId: row.vmn_orden_taller_id || null,
    codigoPedido: row.vmn_codigo_pedido || null,
    fechaVenta: row.vmn_fecha_venta,
    horaVenta: row.vmn_hora_venta || null,
    tipoArreglo: row.vmn_tipo_arreglo || "POR_CLASIFICAR",
    descripcion: row.vmn_descripcion || "",
    clienteNombre: row.vmn_cliente_nombre || null,
    monto: Number(row.vmn_monto || 0),
    recargoPasarela: Number(row.vmn_recargo_pasarela || 0),
    montoTotal: Number(row.vmn_monto_total || 0),
    metodoPago: (row.vmn_metodo_pago || "TRANSFERENCIA") as MetodoPagoVenta,
    bancoOrigen: row.vmn_banco_origen || null,
    cuentaDestino: row.vmn_cuenta_destino || null,
    numeroComprobante: row.vmn_numero_comprobante || null,
    comprobanteUrl: row.vmn_comprobante_url || null,
    estado: (row.vmn_estado || "PENDIENTE_VALIDACION") as EstadoVentaManual,
    origenRegistro: (row.vmn_origen_registro || "MANUAL") as VentaManualRegistro["origenRegistro"],
    registradoPorId: row.vmn_registrado_por || null,
    registradoPorNombre: row.vmn_registrado_por_nombre || null,
    validadoPorId: row.vmn_validado_por || null,
    validadoPorNombre: row.vmn_validado_por_nombre || null,
    validadoEn: row.vmn_validado_en || null,
    notas: detalle.notas ? String(detalle.notas) : null,
    fuenteWhatsapp: detalle.fuente_whatsapp ? String(detalle.fuente_whatsapp) : null,
    esCollage: Boolean(detalle.es_collage),
    creadoEn: row.vmn_creado_en,
    actualizadoEn: row.vmn_actualizado_en,
  };
}

async function subirComprobanteVentaStorage(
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
  const ruta = `${negocio}/ventas-comprobantes/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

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

export async function obtenerPanelVentasManualesAction(negocio: string): Promise<{
  ok: boolean;
  ventas: VentaManualRegistro[];
  pedidosVinculables: PedidoVinculableResumen[];
  usuarioActualNombre: string;
  rolActual: string;
  puedeValidar: boolean;
  puedeEliminar: boolean;
  migracionPendiente?: boolean;
  error?: string;
}> {
  const neg = normalizarNegocioVenta(negocio);
  const auth = await verificarAccesoStaffVentas(neg);
  if (!auth.ok) {
    return {
      ok: false,
      ventas: [],
      pedidosVinculables: [],
      usuarioActualNombre: "",
      rolActual: "",
      puedeValidar: false,
      puedeEliminar: false,
      error: auth.error,
    };
  }

  try {
    const admin = await obtenerAdminDb();
    const [
      { data: ventasRows, error: ventasErr },
      { data: pedidosRows },
      { data: convenioRow },
      { data: exequialesRows },
      { data: ordenesConValorRows },
      { data: cxcAbonosRows },
      { data: cxcAplicacionesRows },
    ] = await Promise.all([
      admin
        .schema("comun_comercio")
        .from("com_venta_manual")
        .select("*")
        .eq("vmn_negocio", neg)
        .is("vmn_eliminado_en", null)
        .order("vmn_fecha_venta", { ascending: false })
        .order("vmn_secuencial", { ascending: false })
        .limit(800),
      admin
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select(
          "ota_id, ota_codigo, ota_cliente_solicita, ota_producto_resumen, ota_total_usd, ota_fecha_entrega, ota_clasificacion_pedido"
        )
        .eq("ota_negocio", neg)
        .is("ota_eliminado_en", null)
        .order("ota_creado_en", { ascending: false })
        .limit(120),
      admin
        .schema("comun_comercio")
        .from("com_convenio_entrega")
        .select("cve_detalle_convenio")
        .eq("cve_negocio", neg)
        .eq("cve_codigo", "EXEQUIALES_IESS")
        .is("cve_eliminado_en", null)
        .maybeSingle(),
      admin
        .schema("comun_comercio")
        .from("com_entrega_evidencia")
        .select(
          "ent_id, ent_codigo_ot, ent_entregador_nombre, ent_fallecido_destinatario, ent_fecha_servicio, ent_capturado_en, ent_descripcion_servicio, ent_sala_servicio, ent_coordinador_nombre, ent_foto_url, ent_factura_referencia, ent_observaciones, ent_estado, ent_detalle_entrega, ent_creado_en, ent_actualizado_en"
        )
        .eq("ent_negocio", neg)
        .is("ent_eliminado_en", null)
        .in("ent_estado", ["ENTREGADA_PENDIENTE_INFORME", "INCLUIDA_EN_INFORME"])
        .order("ent_fecha_servicio", { ascending: false })
        .limit(1500),
      admin
        .schema("comun_comercio")
        .from("com_orden_taller")
        .select(
          "ota_id, ota_codigo, ota_origen_tipo, ota_cliente_solicita, ota_destinatario_fallecido, ota_producto_resumen, ota_clasificacion_pedido, ota_estado_taller, ota_estado_pago, ota_metodo_pago, ota_fecha_entrega, ota_total_usd, ota_monto_pagado_usd, ota_pagado_en, ota_observaciones, ota_enviado_nombre, ota_detalle_orden, ota_creado_en, ota_actualizado_en"
        )
        .eq("ota_negocio", neg)
        .is("ota_eliminado_en", null)
        .neq("ota_estado_taller", "ANULADO")
        .gt("ota_total_usd", 0)
        .order("ota_fecha_entrega", { ascending: false })
        .limit(800),
      admin
        .schema("comun_comercio")
        .from("com_cuenta_cobrar_abono")
        .select("*")
        .eq("cca_negocio", neg)
        .eq("cca_tipo_deudor", "CLIENTE_CREDITO")
        .is("cca_eliminado_en", null)
        .order("cca_fecha_pago", { ascending: false })
        .order("cca_creado_en", { ascending: false })
        .limit(500),
      admin
        .schema("comun_comercio")
        .from("com_cuenta_cobrar_aplicacion")
        .select("cap_abono_id, cap_monto_aplicado, cap_detalle_aplicacion")
        .eq("cap_negocio", neg)
        .eq("cap_tipo_origen", "ORDEN_TALLER")
        .is("cap_eliminado_en", null)
        .limit(1000),
    ]);

    if (ventasErr) {
      const msg = extraerMensajeErrorVenta(ventasErr);
      const migracionPendiente =
        msg.includes("does not exist") || msg.includes("42P01") || msg.includes("schema cache");
      return {
        ok: false,
        ventas: [],
        pedidosVinculables: [],
        usuarioActualNombre: auth.usuarioNombre,
        rolActual: auth.rol,
        puedeValidar: auth.puedeValidar,
        puedeEliminar: auth.puedeEliminar,
        migracionPendiente,
        error: msg,
      };
    }

    const precioExequialDefecto =
      Number((convenioRow?.cve_detalle_convenio as Record<string, any> | null)?.precio_unitario_usd) ||
      19.5;

    const ventasExequiales: VentaManualRegistro[] = (exequialesRows || []).map((row: any) => {
      const detalle =
        row.ent_detalle_entrega && typeof row.ent_detalle_entrega === "object"
          ? (row.ent_detalle_entrega as Record<string, any>)
          : {};
      const { fecha, hora } = formatearFechaHoraEcuadorDesdeIso(
        row.ent_fecha_servicio || row.ent_capturado_en
      );
      const montoUnitario = Number(
        (Number(detalle.valor_unitario_usd) || precioExequialDefecto).toFixed(2)
      );
      const pagado = Boolean(detalle.pagado === true);
      const descPartes = [
        row.ent_codigo_ot,
        row.ent_sala_servicio,
        row.ent_coordinador_nombre,
      ]
        .map((p) => String(p || "").trim())
        .filter(Boolean);

      return {
        id: `exq-${row.ent_id}`,
        secuencial: 0,
        negocio: neg,
        origenVenta: "EXEQUIALES_IESS",
        categoriaVenta: "EXEQUIALES",
        ordenTallerId: null,
        codigoPedido: row.ent_codigo_ot || null,
        fechaVenta: fecha,
        horaVenta: hora,
        tipoArreglo: "SET_CONDOLENCIAS",
        descripcion:
          descPartes.join(" · ") ||
          row.ent_descripcion_servicio ||
          "Set condolencias (3 arreglos)",
        clienteNombre: row.ent_fallecido_destinatario || "Exequiales IESS",
        monto: montoUnitario,
        recargoPasarela: 0,
        montoTotal: montoUnitario,
        metodoPago: "CONVENIO_IESS",
        bancoOrigen: "Convenio Exequiales IESS",
        cuentaDestino: "Convenio Exequiales IESS",
        numeroComprobante: row.ent_codigo_ot || null,
        comprobanteUrl: row.ent_foto_url || detalle.foto_original_url || null,
        estado: pagado ? "VALIDADA" : "PENDIENTE_VALIDACION",
        origenRegistro: "EXEQUIALES_AUTO",
        registradoPorId: null,
        registradoPorNombre:
          String(row.ent_entregador_nombre || "").trim() ||
          String(row.ent_coordinador_nombre || "").trim() ||
          "Convenio IESS",
        validadoPorId: null,
        validadoPorNombre: pagado
          ? row.ent_factura_referencia || "Facturada y Pagada"
          : null,
        validadoEn: pagado ? row.ent_actualizado_en || null : null,
        notas: row.ent_observaciones || null,
        fuenteWhatsapp: null,
        esCollage: false,
        esExequialAuto: true,
        entregaExequialId: row.ent_id,
        salaServicio: row.ent_sala_servicio || null,
        coordinadorNombre: row.ent_coordinador_nombre || null,
        facturaReferencia: row.ent_factura_referencia || null,
        creadoEn: row.ent_creado_en || row.ent_fecha_servicio || new Date().toISOString(),
        actualizadoEn: row.ent_actualizado_en || row.ent_creado_en || new Date().toISOString(),
      };
    });

    const ordenesManualesYaRegistradas = new Set(
      (ventasRows || [])
        .map((v: any) => (v?.vmn_orden_taller_id ? String(v.vmn_orden_taller_id) : ""))
        .filter(Boolean)
    );
    const codigosManualesYaRegistrados = new Set(
      (ventasRows || [])
        .map((v: any) => (v?.vmn_codigo_pedido ? String(v.vmn_codigo_pedido).trim().toUpperCase() : ""))
        .filter(Boolean)
    );

    const ESTADOS_PAGO_CONFIRMADOS = new Set([
      "PAGADO",
      "APROBADA",
      "NUEVO_CONFIRMADO",
      "ORDEN_CONFIRMADA",
      "RESERVADA_70",
      "EN_PREPARACION",
      "EN_RUTA",
      "ENTREGADO",
      "ENTREGADO_CONFIRMADO",
    ]);

    const ventasDesdePedidos: VentaManualRegistro[] = (ordenesConValorRows || [])
      .filter((row: any) => {
        const clasif = String(row?.ota_clasificacion_pedido || "").toUpperCase();
        if (clasif === "EXEQUIALES") return false;
        const estadoPagoRaw = String(row?.ota_estado_pago || "").trim().toUpperCase();
        const metodoRaw = String(row?.ota_metodo_pago || "").trim().toUpperCase();
        const detRow =
          row?.ota_detalle_orden && typeof row.ota_detalle_orden === "object"
            ? (row.ota_detalle_orden as Record<string, any>)
            : {};
        // Las órdenes a crédito se proyectan como venta únicamente por sus cobros reales en fecha de pago (com_cuenta_cobrar_abono)
        if (
          metodoRaw === "CREDITO" ||
          estadoPagoRaw === "CREDITO_PENDIENTE" ||
          estadoPagoRaw === "CREDITO_PARCIAL" ||
          Boolean(detRow.ultimo_abono_cxc_id)
        ) {
          return false;
        }
        if (ordenesManualesYaRegistradas.has(String(row.ota_id))) return false;
        const cod = String(row?.ota_codigo || "").trim().toUpperCase();
        if (cod && codigosManualesYaRegistrados.has(cod)) return false;
        return Number(row?.ota_total_usd || 0) > 0;
      })
      .map((row: any) => {
        const clasif = String(row.ota_clasificacion_pedido || "DOMICILIO").toUpperCase();
        const catVenta: CategoriaVenta =
          clasif === "CONDOLENCIAS"
            ? "CONDOLENCIAS"
            : clasif === "EVENTOS" || clasif === "MOBILIARIO"
              ? "EVENTOS"
              : "FLORISTERIA_OCASIONES";
        const montoTotal = Number(Number(row.ota_total_usd || 0).toFixed(2));
        const montoPagado = Number(Number(row.ota_monto_pagado_usd || 0).toFixed(2));
        const saldoPendiente = Number(Math.max(0, montoTotal - montoPagado).toFixed(2));
        const estadoPagoRaw = String(row.ota_estado_pago || "").trim().toUpperCase();
        const metodoRaw = String(row.ota_metodo_pago || "").trim().toUpperCase();
        const esCredito =
          metodoRaw === "CREDITO" ||
          estadoPagoRaw === "CREDITO_PENDIENTE" ||
          estadoPagoRaw === "CREDITO_PARCIAL";
        const pagadoTotalCredito =
          estadoPagoRaw === "PAGADO" || saldoPendiente <= 0.005;
        const pedidoConfirmado = esCredito
          ? pagadoTotalCredito
          : ESTADOS_PAGO_CONFIRMADOS.has(estadoPagoRaw);

        const fechaStr = String(row.ota_fecha_entrega || "").trim();
        const fechaNorm = /^\d{4}-\d{2}-\d{2}$/.test(fechaStr)
          ? fechaStr
          : formatearFechaHoraEcuadorDesdeIso(row.ota_creado_en).fecha;
        const horaNorm = formatearFechaHoraEcuadorDesdeIso(row.ota_creado_en).hora || "12:00";
        const det =
          row.ota_detalle_orden && typeof row.ota_detalle_orden === "object"
            ? (row.ota_detalle_orden as Record<string, any>)
            : {};

        return {
          id: esCredito ? `crd-${row.ota_id}` : `ped-${row.ota_id}`,
          secuencial: 0,
          negocio: neg,
          origenVenta: esCredito
            ? "CREDITO_CLIENTE"
            : String(row.ota_origen_tipo || "").toUpperCase() === "VENTA_TIENDA"
              ? "PEDIDO_WEB"
              : "PEDIDO_TIENDA",
          categoriaVenta: catVenta,
          ordenTallerId: String(row.ota_id),
          codigoPedido: row.ota_codigo || null,
          fechaVenta: fechaNorm,
          horaVenta: esCredito ? "12:00" : horaNorm,
          tipoArreglo: inferirCategoriaPorTipoArreglo(row.ota_producto_resumen || "")
            ? "ARREGLO_FLORAL"
            : "POR_CLASIFICAR",
          descripcion: String(row.ota_producto_resumen || "Pedido floral"),
          clienteNombre: String(row.ota_cliente_solicita || "Cliente"),
          monto: montoTotal,
          recargoPasarela: 0,
          montoTotal,
          metodoPago: esCredito ? "CREDITO" : metodoRaw || "MANUAL",
          bancoOrigen: null,
          cuentaDestino: esCredito ? "Cuentas por Cobrar (VIP)" : "Pedido de Tienda",
          numeroComprobante: det.ultimo_pago_cxc_comprobante
            ? String(det.ultimo_pago_cxc_comprobante)
            : row.ota_codigo || null,
          comprobanteUrl: null,
          estado: pedidoConfirmado ? "VALIDADA" : "PENDIENTE_VALIDACION",
          origenRegistro: esCredito ? "CREDITO_AUTO" : "PEDIDO_AUTO",
          registradoPorId: null,
          registradoPorNombre: String(
            det.registrado_por_nombre ||
              det.creado_por?.nombre ||
              row.ota_enviado_nombre ||
              "Equipo"
          ),
          validadoPorId: null,
          validadoPorNombre: pedidoConfirmado
            ? esCredito
              ? "Cobrado en CxC"
              : "Pago Confirmado"
            : null,
          validadoEn: pedidoConfirmado
            ? row.ota_pagado_en || row.ota_actualizado_en || null
            : null,
          notas: row.ota_observaciones || null,
          fuenteWhatsapp: null,
          esCollage: false,
          esCreditoAuto: esCredito,
          esPedidoAuto: !esCredito,
          saldoPendienteCredito: esCredito ? saldoPendiente : null,
          creadoEn: row.ota_creado_en || new Date().toISOString(),
          actualizadoEn: row.ota_actualizado_en || row.ota_creado_en || new Date().toISOString(),
        };
      });

    const pedidosVinculables: PedidoVinculableResumen[] = (pedidosRows || []).map((p: any) => ({
      id: p.ota_id,
      codigo: p.ota_codigo || "SIN-COD",
      clienteNombre: p.ota_cliente_solicita || "Cliente",
      productoResumen: p.ota_producto_resumen || "",
      totalUsd: Number(p.ota_total_usd || 0),
      fechaEntrega: p.ota_fecha_entrega || null,
      clasificacion: p.ota_clasificacion_pedido || null,
    }));

    const mapaAplicacionesCxc = new Map<
      string,
      { codigos: string[]; tieneParcial: boolean }
    >();
    for (const ap of Array.isArray(cxcAplicacionesRows) ? cxcAplicacionesRows : []) {
      const abId = String(ap?.cap_abono_id || "");
      if (!abId) continue;
      const prev = mapaAplicacionesCxc.get(abId) ?? { codigos: [], tieneParcial: false };
      const cod = String(ap?.cap_detalle_aplicacion?.codigo || "").trim();
      if (cod && !prev.codigos.includes(cod)) prev.codigos.push(cod);
      if (ap?.cap_detalle_aplicacion?.pago_total === false) prev.tieneParcial = true;
      mapaAplicacionesCxc.set(abId, prev);
    }

    const normalizarMetodoCobroCxc = (m: unknown): MetodoPagoVenta => {
      const raw = String(m || "").trim().toUpperCase();
      if (raw === "EFECTIVO") return "EFECTIVO";
      if (raw === "DEUNA") return "DEUNA";
      if (raw === "TARJETA" || raw === "TARJETA_PAGOPLUX" || raw === "PLUX") {
        return "TARJETA_PAGOPLUX";
      }
      if (raw === "TARJETA_PAYPHONE") return "TARJETA_PAYPHONE";
      if (raw === "TRANSFERENCIA") return "TRANSFERENCIA";
      return "OTRO";
    };

    const ventasDesdeCobrosCxC: VentaManualRegistro[] = (
      Array.isArray(cxcAbonosRows) ? cxcAbonosRows : []
    ).map((ab: any) => {
      const abId = String(ab.cca_id);
      const apl = mapaAplicacionesCxc.get(abId);
      const fechaRaw = String(ab.cca_fecha_pago || "").trim().slice(0, 10);
      const fechaPagoNorm = /^\d{4}-\d{2}-\d{2}$/.test(fechaRaw)
        ? fechaRaw
        : formatearFechaHoraEcuadorDesdeIso(ab.cca_creado_en).fecha;
      const horaPagoNorm = formatearFechaHoraEcuadorDesdeIso(ab.cca_creado_en).hora || "12:00";
      const aplicado = Number(ab.cca_monto_aplicado || 0);
      const totalAb = Number(ab.cca_monto_total || 0);
      const montoEfectivo = Number((aplicado > 0 ? aplicado : totalAb).toFixed(2));
      const codigosTexto = apl?.codigos?.join(", ") || "";
      const sufijoParcial = apl?.tieneParcial ? " (Abono parcial)" : "";

      return {
        id: `cxc-${abId}`,
        secuencial: Number(ab.cca_secuencial || 0),
        negocio: neg,
        origenVenta: "COBRO_CXC",
        categoriaVenta: "COBRO_CXC",
        ordenTallerId: null,
        codigoPedido: codigosTexto || null,
        fechaVenta: fechaPagoNorm,
        horaVenta: horaPagoNorm,
        tipoArreglo: "POR_CLASIFICAR",
        descripcion: `Cobro de valores pendientes${sufijoParcial}${codigosTexto ? ` · ${codigosTexto}` : ""}`,
        clienteNombre: String(ab.cca_deudor_nombre || "Cliente VIP"),
        monto: montoEfectivo,
        recargoPasarela: 0,
        montoTotal: montoEfectivo,
        metodoPago: normalizarMetodoCobroCxc(ab.cca_metodo_pago),
        bancoOrigen: ab.cca_banco_origen ? String(ab.cca_banco_origen) : null,
        cuentaDestino: "Cuentas por Cobrar (VIP)",
        numeroComprobante: ab.cca_numero_comprobante
          ? String(ab.cca_numero_comprobante)
          : codigosTexto || null,
        comprobanteUrl: ab.cca_comprobante_url ? String(ab.cca_comprobante_url) : null,
        estado: "VALIDADA",
        origenRegistro: "CREDITO_AUTO",
        registradoPorId: ab.cca_registrado_por ? String(ab.cca_registrado_por) : null,
        registradoPorNombre: String(ab.cca_registrado_por_nombre || "Administrador"),
        validadoPorId: null,
        validadoPorNombre: apl?.tieneParcial ? "Abono Parcial CxC" : "Cobro Total CxC",
        validadoEn: ab.cca_creado_en || null,
        notas: ab.cca_observaciones ? String(ab.cca_observaciones) : null,
        fuenteWhatsapp: null,
        esCollage: false,
        esCreditoAuto: true,
        saldoPendienteCredito: null,
        creadoEn: ab.cca_creado_en || new Date().toISOString(),
        actualizadoEn: ab.cca_actualizado_en || ab.cca_creado_en || new Date().toISOString(),
      };
    });

    const ventasUnificadas = [
      ...(ventasRows || []).map(mapearVentaManual),
      ...ventasExequiales,
      ...ventasDesdeCobrosCxC,
      ...ventasDesdePedidos,
    ].sort(
      (a, b) => {
        const cmpFecha = b.fechaVenta.localeCompare(a.fechaVenta);
        if (cmpFecha !== 0) return cmpFecha;
        const cmpHora = String(b.horaVenta || "").localeCompare(String(a.horaVenta || ""));
        if (cmpHora !== 0) return cmpHora;
        return String(b.codigoPedido || "").localeCompare(String(a.codigoPedido || ""));
      }
    );

    return {
      ok: true,
      ventas: ventasUnificadas,
      pedidosVinculables,
      usuarioActualNombre: auth.usuarioNombre,
      rolActual: auth.rol,
      puedeValidar: auth.puedeValidar,
      puedeEliminar: auth.puedeEliminar,
    };
  } catch (err) {
    return {
      ok: false,
      ventas: [],
      pedidosVinculables: [],
      usuarioActualNombre: auth.usuarioNombre,
      rolActual: auth.rol,
      puedeValidar: auth.puedeValidar,
      puedeEliminar: auth.puedeEliminar,
      error: extraerMensajeErrorVenta(err),
    };
  }
}

export async function registrarVentaManualAction(params: {
  negocio: string;
  origenVenta?: OrigenVentaManual;
  categoriaVenta?: string;
  ordenTallerId?: string | null;
  codigoPedido?: string | null;
  fechaVenta: string;
  horaVenta?: string | null;
  tipoArreglo: string;
  descripcion: string;
  clienteNombre?: string | null;
  monto: number;
  recargoPasarela?: number;
  metodoPago: MetodoPagoVenta;
  bancoOrigen?: string | null;
  cuentaDestino?: string | null;
  numeroComprobante?: string | null;
  comprobanteDataUrl?: string | null;
  comprobanteUrl?: string | null;
  notas?: string | null;
  origenRegistro?: VentaManualRegistro["origenRegistro"];
  esCollage?: boolean;
  forzarDuplicado?: boolean;
  /** Datos extra en vmn_detalle_venta (ej. uuid_offline de un registro hecho sin conexión). */
  detalleExtra?: Record<string, unknown>;
}): Promise<{
  ok: boolean;
  venta?: VentaManualRegistro;
  duplicadoDetectado?: VentaManualRegistro;
  error?: string;
}> {
  const neg = normalizarNegocioVenta(params.negocio);
  const auth = await verificarAccesoStaffVentas(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const monto = Number(params.monto || 0);
  const recargo = Number(params.recargoPasarela || 0);
  if (!Number.isFinite(monto) || monto <= 0) {
    return { ok: false, error: "El monto de la venta debe ser mayor a $0.00." };
  }
  const montoTotal = Number((monto + (Number.isFinite(recargo) ? recargo : 0)).toFixed(2));
  const fechaVenta = String(params.fechaVenta || obtenerFechaHoyEcuadorYmdVenta()).trim();
  const horaVenta = String(params.horaVenta || obtenerHoraAhoraEcuadorHmVenta()).trim() || null;
  const numComprobante = params.numeroComprobante?.trim() || null;

  try {
    const admin = await obtenerAdminDb();

    if (!params.forzarDuplicado) {
      let queryDup = admin
        .schema("comun_comercio")
        .from("com_venta_manual")
        .select("*")
        .eq("vmn_negocio", neg)
        .is("vmn_eliminado_en", null);

      if (numComprobante && numComprobante.length >= 4) {
        queryDup = queryDup.eq("vmn_numero_comprobante", numComprobante);
      } else {
        queryDup = queryDup.eq("vmn_fecha_venta", fechaVenta).eq("vmn_monto_total", montoTotal);
      }

      const { data: existentes } = await queryDup.limit(3);
      const posible = (existentes || []).find((r: any) => {
        if (numComprobante && numComprobante.length >= 4) return true;
        const cNuevo = (params.clienteNombre || "").trim().toLowerCase();
        const cExist = String(r.vmn_cliente_nombre || "").trim().toLowerCase();
        return Boolean(cNuevo && cExist && cNuevo === cExist);
      });

      if (posible) {
        return {
          ok: false,
          duplicadoDetectado: mapearVentaManual(posible),
          error: "Ya existe un comprobante/venta similar registrada.",
        };
      }
    }

    let comprobanteUrlFinal = params.comprobanteUrl?.trim() || null;
    if (!comprobanteUrlFinal && params.comprobanteDataUrl) {
      const subida = await subirComprobanteVentaStorage(neg, params.comprobanteDataUrl);
      if (subida.url) comprobanteUrlFinal = subida.url;
    }

    const origenLimpio = params.origenVenta && ORIGENES_VENTA.some((o) => o.codigo === params.origenVenta)
      ? params.origenVenta
      : "LOCAL_DIRECTO";
    const metodoLimpio = METODOS_PAGO_VENTA.some((m) => m.codigo === params.metodoPago)
      ? params.metodoPago
      : "TRANSFERENCIA";

    const detalle: Record<string, unknown> = { ...(params.detalleExtra ?? {}) };
    if (params.notas?.trim()) detalle.notas = params.notas.trim();
    if (params.esCollage) detalle.es_collage = true;

    const categoriaLimpia = normalizarCategoriaVenta(params.categoriaVenta, params.tipoArreglo);

    const { data, error } = await admin
      .schema("comun_comercio")
      .from("com_venta_manual")
      .insert({
        vmn_negocio: neg,
        vmn_origen_venta: origenLimpio,
        vmn_categoria_venta: categoriaLimpia,
        vmn_orden_taller_id: params.ordenTallerId || null,
        vmn_codigo_pedido: params.codigoPedido?.trim() || null,
        vmn_fecha_venta: fechaVenta,
        vmn_hora_venta: horaVenta,
        vmn_tipo_arreglo: params.tipoArreglo?.trim() || "POR_CLASIFICAR",
        vmn_descripcion:
          params.descripcion?.trim() ||
          `Venta ${origenLimpio === "LOCAL_DIRECTO" ? "local" : "registrada"}`,
        vmn_cliente_nombre: params.clienteNombre?.trim() || null,
        vmn_monto: Number(monto.toFixed(2)),
        vmn_recargo_pasarela: Number((Number.isFinite(recargo) ? recargo : 0).toFixed(2)),
        vmn_monto_total: montoTotal,
        vmn_metodo_pago: metodoLimpio,
        vmn_banco_origen: params.bancoOrigen?.trim() || null,
        vmn_cuenta_destino: params.cuentaDestino?.trim() || null,
        vmn_numero_comprobante: numComprobante,
        vmn_comprobante_url: comprobanteUrlFinal,
        vmn_estado: "PENDIENTE_VALIDACION",
        vmn_origen_registro: params.origenRegistro || "MANUAL",
        vmn_registrado_por: auth.usuarioId,
        vmn_registrado_por_nombre: auth.usuarioNombre,
        vmn_detalle_venta: detalle,
      })
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: extraerMensajeErrorVenta(error) };
    }

    revalidatePath("/panel/ventas");
    return { ok: true, venta: mapearVentaManual(data) };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorVenta(err) };
  }
}

export async function actualizarVentaManualAction(params: {
  negocio: string;
  id: string;
  origenVenta: OrigenVentaManual;
  categoriaVenta?: string;
  ordenTallerId?: string | null;
  codigoPedido?: string | null;
  fechaVenta: string;
  horaVenta?: string | null;
  tipoArreglo: string;
  descripcion: string;
  clienteNombre?: string | null;
  monto: number;
  recargoPasarela?: number;
  metodoPago: MetodoPagoVenta;
  bancoOrigen?: string | null;
  cuentaDestino?: string | null;
  numeroComprobante?: string | null;
  comprobanteDataUrl?: string | null;
  comprobanteUrl?: string | null;
  notas?: string | null;
}): Promise<{ ok: boolean; venta?: VentaManualRegistro; error?: string }> {
  const neg = normalizarNegocioVenta(params.negocio);
  const auth = await verificarAccesoStaffVentas(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const monto = Number(params.monto || 0);
  const recargo = Number(params.recargoPasarela || 0);
  if (!Number.isFinite(monto) || monto <= 0) {
    return { ok: false, error: "El monto debe ser mayor a $0.00." };
  }
  const montoTotal = Number((monto + (Number.isFinite(recargo) ? recargo : 0)).toFixed(2));

  try {
    const admin = await obtenerAdminDb();
    const { data: actual } = await admin
      .schema("comun_comercio")
      .from("com_venta_manual")
      .select("vmn_detalle_venta, vmn_comprobante_url")
      .eq("vmn_id", params.id)
      .eq("vmn_negocio", neg)
      .is("vmn_eliminado_en", null)
      .maybeSingle();

    if (!actual) {
      return { ok: false, error: "Venta no encontrada." };
    }

    let comprobanteUrlFinal = params.comprobanteUrl?.trim() || actual.vmn_comprobante_url || null;
    if (params.comprobanteDataUrl) {
      const subida = await subirComprobanteVentaStorage(neg, params.comprobanteDataUrl);
      if (subida.url) comprobanteUrlFinal = subida.url;
    }

    const detallePrevio =
      actual.vmn_detalle_venta && typeof actual.vmn_detalle_venta === "object"
        ? { ...actual.vmn_detalle_venta }
        : {};
    if (params.notas?.trim()) {
      detallePrevio.notas = params.notas.trim();
    } else {
      delete detallePrevio.notas;
    }

    const categoriaLimpia = normalizarCategoriaVenta(params.categoriaVenta, params.tipoArreglo);

    const { data, error } = await admin
      .schema("comun_comercio")
      .from("com_venta_manual")
      .update({
        vmn_origen_venta: params.origenVenta || "LOCAL_DIRECTO",
        vmn_categoria_venta: categoriaLimpia,
        vmn_orden_taller_id: params.ordenTallerId || null,
        vmn_codigo_pedido: params.codigoPedido?.trim() || null,
        vmn_fecha_venta: params.fechaVenta,
        vmn_hora_venta: params.horaVenta?.trim() || null,
        vmn_tipo_arreglo: params.tipoArreglo?.trim() || "POR_CLASIFICAR",
        vmn_descripcion: params.descripcion?.trim() || "Venta registrada",
        vmn_cliente_nombre: params.clienteNombre?.trim() || null,
        vmn_monto: Number(monto.toFixed(2)),
        vmn_recargo_pasarela: Number((Number.isFinite(recargo) ? recargo : 0).toFixed(2)),
        vmn_monto_total: montoTotal,
        vmn_metodo_pago: params.metodoPago || "TRANSFERENCIA",
        vmn_banco_origen: params.bancoOrigen?.trim() || null,
        vmn_cuenta_destino: params.cuentaDestino?.trim() || null,
        vmn_numero_comprobante: params.numeroComprobante?.trim() || null,
        vmn_comprobante_url: comprobanteUrlFinal,
        vmn_editado_por: auth.usuarioId,
        vmn_actualizado_en: new Date().toISOString(),
        vmn_detalle_venta: detallePrevio,
      })
      .eq("vmn_id", params.id)
      .eq("vmn_negocio", neg)
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: extraerMensajeErrorVenta(error) };
    }

    revalidatePath("/panel/ventas");
    return { ok: true, venta: mapearVentaManual(data) };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorVenta(err) };
  }
}

export async function cambiarEstadoVentaManualAction(params: {
  negocio: string;
  id: string;
  nuevoEstado: EstadoVentaManual;
  motivo?: string | null;
}): Promise<{ ok: boolean; error?: string }> {
  const neg = normalizarNegocioVenta(params.negocio);
  const auth = await verificarAccesoStaffVentas(neg);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.puedeValidar) {
    return {
      ok: false,
      error: "Solo Operadores o Administradores pueden validar o anular transferencias.",
    };
  }

  try {
    const supabase = await crearClienteServidor();
    const { data, error } = await (supabase as any)
      .schema("comun_comercio")
      .rpc("com_fn_cambiar_estado_venta_manual", {
        p_negocio: neg,
        p_venta_id: params.id,
        p_nuevo_estado: params.nuevoEstado,
        p_motivo: params.motivo || null,
      });

    if (error) {
      return { ok: false, error: extraerMensajeErrorVenta(error) };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo cambiar el estado.") };
    }

    revalidatePath("/panel/ventas");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorVenta(err) };
  }
}

export async function eliminarVentaManualAction(params: {
  negocio: string;
  id: string;
}): Promise<{ ok: boolean; error?: string }> {
  const neg = normalizarNegocioVenta(params.negocio);
  const auth = await verificarAccesoStaffVentas(neg);
  if (!auth.ok) return { ok: false, error: auth.error };
  if (!auth.puedeEliminar) {
    return { ok: false, error: "Solo Operadores o Administradores pueden eliminar registros." };
  }

  try {
    const supabase = await crearClienteServidor();
    const { data, error } = await (supabase as any)
      .schema("comun_comercio")
      .rpc("com_fn_eliminar_venta_manual", {
        p_negocio: neg,
        p_venta_id: params.id,
      });

    if (error) {
      return { ok: false, error: extraerMensajeErrorVenta(error) };
    }
    if (data && data.ok === false) {
      return { ok: false, error: String(data.error || "No se pudo eliminar el registro.") };
    }

    revalidatePath("/panel/ventas");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: extraerMensajeErrorVenta(err) };
  }
}

export async function analizarComprobanteVentaIaAction(params: {
  negocio: string;
  imagenDataUrl: string;
}): Promise<{ ok: boolean; datos?: ResultadoLecturaIaVenta; error?: string }> {
  const neg = normalizarNegocioVenta(params.negocio);
  const auth = await verificarAccesoStaffVentas(neg);
  if (!auth.ok) return { ok: false, error: auth.error };

  const match = String(params.imagenDataUrl || "").match(
    /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/
  );
  if (!match) {
    return {
      ok: false,
      error: "Sube o toma una foto válida del comprobante (JPG, PNG o WebP).",
    };
  }
  const mimeType = match[1] ?? "image/jpeg";
  const base64Data = match[2] ?? "";

  const hoyYmd = obtenerFechaHoyEcuadorYmdVenta();
  const tiposPermitidos = TIPOS_ARREGLO_VENTA.map((t) => t.codigo).join(" | ");
  const categoriasPermitidas = CATEGORIAS_VENTA.map((c) => c.codigo).join(" | ");
  const metodosPermitidos = METODOS_PAGO_VENTA.map((m) => m.codigo).join(" | ");
  const cuentasConocidas = CUENTAS_DESTINO_VENTA.join(" | ");

  const prompt = `Eres ARIA, asistente contable de ${neg} Floristería en Ecuador. Hoy es ${hoyYmd}.
Analiza esta foto o captura de pantalla de una VENTA / INGRESO recibido (transferencia Banco Pichincha, DeUna! clásico blanco o morado d!, Produbanco app o correo Gmail Produbanco enlínea, PayPhone Tinkay G&F, Banco del Austro, Banco Bolivariano, o collage de dos comprobantes juntos en la misma imagen).
Extrae TODOS los datos posibles y responde EXCLUSIVAMENTE un JSON válido sin markdown:
{
  "fechaVenta": "YYYY-MM-DD o null",
  "horaVenta": "HH:MM en formato 24 horas o null",
  "clienteNombre": "nombre del ordenante o quien paga (NO confundir con Toapanta Chancusi Kleber Manuel o Tinkay que son el beneficiario), o null",
  "monto": 0.00,
  "recargoPasarela": 0.00,
  "montoTotal": 0.00,
  "metodoPago": "${metodosPermitidos}",
  "bancoOrigen": "banco o app emisora (ej. Banco Pichincha, DeUna!, Produbanco, PayPhone, Banco del Austro, Banco Bolivariano), o null",
  "cuentaDestino": "${cuentasConocidas}",
  "numeroComprobante": "número de comprobante/transacción (si es collage de 2 fotos, concatena ambos separados por ' / '), o null",
  "tipoArregloSugerido": "${tiposPermitidos}",
  "categoriaVentaSugerida": "${categoriasPermitidas}",
  "descripcionSugerida": "motivo/concepto visible o arreglo indicado (si consta), o null",
  "origenVentaSugerido": "LOCAL_DIRECTO | PEDIDO",
  "esCollage": false,
  "fechaContableDiferente": "si muestra fecha contable futura de fin de semana distinta al día de operación o null"
}
Reglas críticas de Ecuador y Tinkay:
- NUNCA pongas a "Kleber Manuel Toapanta Chancusi" ni "Tinkay" en clienteNombre: ellos son la cuenta DESTINO de la tienda.
- Si es correo Gmail de "Produbanco enlínea", suele venir fecha MM/DD/YYYY (ej. 12/08/2026 es 2026-12-08, ¡no 12 de agosto si estamos en diciembre!).
- Si es PayPhone "TRANSACCIÓN COMPLETA" para Tinkay G&F: el monto grande arriba suele incluir recargo (ej. USD 42.00) y el valor pequeño abajo indica la base (ej. 40). Entonces monto = 40, recargoPasarela = 2, montoTotal = 42.
- Si ves DOS comprobantes pegados en la misma imagen (collage), suma ambos montos (ej. 50 + 2 = 52), pon esCollage = true y une ambos números de comprobante con " / ".
- Si se nota que es foto tomada con otro celular a la pantalla de un cliente en el local/mostrador con DeUna!, o transferencia recibida en el local, devuelve siempre origenVentaSugerido = "LOCAL_DIRECTO".
- Deduce tipoArregloSugerido solo si hay pista clara en el motivo (ej. "Bouquet..." -> BOUQUET, "Ramo..." -> RAMO, "Abanico..." -> ABANICO, "Condolenci..." -> CONDOLENCIAS, "Pedestal" -> PEDESTAL, "Box" -> BOX_FLORAL); si no hay pista, devuelve "POR_CLASIFICAR".`;

  let jsonIa: Record<string, any> | null = null;
  let modeloUsado = "";
  let comprobanteUrlSubido: string | null = null;
  let errorAria: string | null = null;

  try {
    const supabaseSrv = await crearClienteServidor();
    const {
      data: { session },
    } = await supabaseSrv.auth.getSession();
    const up = await subirComprobanteVentaStorage(neg, params.imagenDataUrl);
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
    errorAria = extraerMensajeErrorVenta(err);
  }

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
            const rawTxt = String(
              payload?.candidates?.[0]?.content?.parts?.[0]?.text || ""
            ).trim();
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
        : "ARIA no devolvió datos legibles del comprobante.",
    };
  }

  const monto = Number(jsonIa.monto || 0) || 0;
  const recargo = Number(jsonIa.recargoPasarela || 0) || 0;
  const montoTotal =
    Number(jsonIa.montoTotal || 0) || Number((monto + recargo).toFixed(2));

  const tipoValido = TIPOS_ARREGLO_VENTA.some((t) => t.codigo === jsonIa?.tipoArregloSugerido)
    ? (jsonIa.tipoArregloSugerido as TipoArregloVenta)
    : "POR_CLASIFICAR";
  const metodoValido = METODOS_PAGO_VENTA.some((m) => m.codigo === jsonIa?.metodoPago)
    ? (jsonIa.metodoPago as MetodoPagoVenta)
    : "TRANSFERENCIA";
  const origenValido: OrigenVentaManual = "LOCAL_DIRECTO";
  const categoriaSugerida = normalizarCategoriaVenta(
    jsonIa?.categoriaVentaSugerida,
    tipoValido
  );

  return {
    ok: true,
    datos: {
      fechaVenta: jsonIa.fechaVenta || hoyYmd,
      horaVenta: jsonIa.horaVenta || null,
      clienteNombre: jsonIa.clienteNombre || null,
      monto: monto > 0 ? monto : null,
      recargoPasarela: recargo,
      montoTotal: montoTotal > 0 ? montoTotal : null,
      metodoPago: metodoValido,
      bancoOrigen: jsonIa.bancoOrigen || null,
      cuentaDestino: jsonIa.cuentaDestino || null,
      numeroComprobante: jsonIa.numeroComprobante || null,
      tipoArregloSugerido: tipoValido,
      categoriaVentaSugerida: categoriaSugerida,
      descripcionSugerida: jsonIa.descripcionSugerida || null,
      origenVentaSugerido: origenValido,
      esCollage: Boolean(jsonIa.esCollage),
      fechaContableDiferente: jsonIa.fechaContableDiferente || null,
      comprobanteUrl: comprobanteUrlSubido,
      modeloIa: modeloUsado,
    },
  };
}
