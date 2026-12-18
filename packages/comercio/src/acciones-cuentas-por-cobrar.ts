"use server";

import { revalidatePath } from "next/cache";
import {
  agruparQuincenaEcuador,
  calcularDiasAntiguedadEcuador,
  FECHA_CORTE_EXEQUIALES_CXC,
  normalizarFechaEcuadorYmdCxC,
  type AbonoCxCAplicacionDetalle,
  type AbonoCxCRegistro,
  type ClienteCreditoCxC,
  type ItemPendienteCxC,
  type PanelCuentasPorCobrar,
  type ResumenDeudorCxC,
  type TipoDeudorCxC,
} from "./cuentas-por-cobrar";

const TARIFA_EXEQUIALES_POR_DEFECTO = 19.5;
const BUCKET_PUBLICO = "comun-publico";

function normalizarNegocioCxC(negocio: string): string {
  const n = (negocio || "tinkay").trim().toLowerCase();
  if (n.includes("margarita")) return "margaritas";
  if (n.includes("tinkay")) return "tinkay";
  return n || "tinkay";
}

function redondear2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function limpiarTerminoOrPostgrest(texto: string): string {
  return String(texto || "")
    .trim()
    .replace(/[,()%*\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extraerUltimos9DigitosTel(tel?: string | null): string {
  const dig = String(tel ?? "").replace(/\D/g, "");
  return dig.length >= 7 ? dig.slice(-9) : "";
}

async function resolverContextoActorCxC(negocioRaw: string) {
  const neg = normalizarNegocioCxC(negocioRaw);
  const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
  const supabase = await crearClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false as const,
      error: "Inicia sesión para acceder a Cuentas por Cobrar.",
    };
  }

  const db: any = crearClienteAdmin() ?? supabase;
  const [{ data: uRow }, { data: mems }] = await Promise.all([
    db
      .schema("comun_seguridad")
      .from("seg_usuario")
      .select("usu_nombres, usu_apellidos, usu_correo, usu_superadmin_plataforma")
      .eq("usu_id", user.id)
      .maybeSingle(),
    db
      .schema("comun_seguridad")
      .from("seg_membresia")
      .select("mem_rol, seg_membresia_perfil(seg_perfil(per_clave))")
      .eq("mem_usuario_id", user.id)
      .eq("mem_estado", "ACTIVO")
      .ilike("mem_negocio", neg),
  ]);

  const correo = String(uRow?.usu_correo || user.email || "").trim().toLowerCase();
  const esSuper =
    Boolean(uRow?.usu_superadmin_plataforma) ||
    (neg === "tinkay" && correo === "tinkay.uio@gmail.com");

  const rolesSet = new Set<string>();
  for (const m of Array.isArray(mems) ? mems : []) {
    if (m?.mem_rol) rolesSet.add(String(m.mem_rol).toUpperCase());
    const perfiles = Array.isArray(m?.seg_membresia_perfil) ? m.seg_membresia_perfil : [];
    for (const mp of perfiles) {
      if (mp?.seg_perfil?.per_clave) {
        rolesSet.add(String(mp.seg_perfil.per_clave).toUpperCase());
      }
    }
  }

  const esAdminCxC =
    esSuper ||
    rolesSet.has("ADMINISTRADOR") ||
    rolesSet.has("SUPERADMIN") ||
    rolesSet.has("ADMIN");
  const esOperadorCxC = esAdminCxC || rolesSet.has("OPERADOR");
  const puedeVerCxC =
    esOperadorCxC ||
    rolesSet.has("VENTAS") ||
    rolesSet.has("VENDEDOR") ||
    rolesSet.has("ASESOR");

  const usuarioActualNombre =
    [uRow?.usu_nombres, uRow?.usu_apellidos].filter(Boolean).join(" ").trim() ||
    correo ||
    "Equipo";

  return {
    ok: true as const,
    neg,
    supabase,
    db,
    userId: user.id,
    usuarioActualNombre,
    esAdminCxC,
    esOperadorCxC,
    puedeVerCxC,
  };
}

/**
 * Carga completa del tablero de Cuentas por Cobrar:
 * - Clientes con crédito (VIP / Corporativo / Convenio) y sus órdenes pendientes.
 * - Convenio Exequiales IESS desde el corte 2026-12-01 (entregas no pagadas a $19.50).
 * - Historial de cobros/abonos aplicados.
 */
export async function obtenerPanelCuentasPorCobrarAction(
  negocio: string
): Promise<{ ok: true; datos: PanelCuentasPorCobrar } | { ok: false; error: string }> {
  try {
    const ctx = await resolverContextoActorCxC(negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.puedeVerCxC) {
      return {
        ok: false,
        error: "No tienes permisos para consultar Cuentas por Cobrar.",
      };
    }

    const { neg, db, usuarioActualNombre, esAdminCxC, esOperadorCxC } = ctx;
    const hoyYmd = normalizarFechaEcuadorYmdCxC();
    const mesActualPrefix = hoyYmd.slice(0, 7);

    const [resClientes, resOrdenes, resConvenio, resEntregas, resAbonos, resAplicaciones] =
      await Promise.all([
        db
          .schema("comun_comercio")
          .from("com_cliente")
          .select(
            "cli_id, cli_nombre, cli_telefono, cli_correo, cli_identificacion, cli_tiene_credito, cli_etiqueta_credito, cli_total_compras, cli_monto_acumulado"
          )
          .eq("cli_negocio", neg)
          .is("cli_eliminado_en", null)
          .order("cli_tiene_credito", { ascending: false })
          .order("cli_nombre", { ascending: true })
          .limit(700),
        db
          .schema("comun_comercio")
          .from("com_orden_taller")
          .select(
            "ota_id, ota_codigo, ota_cliente_id, ota_cliente_solicita, ota_cliente_telefono, ota_destinatario_fallecido, ota_producto_resumen, ota_clasificacion_pedido, ota_estado_taller, ota_estado_pago, ota_metodo_pago, ota_fecha_entrega, ota_pagado_en, ota_observaciones, ota_total_usd, ota_monto_pagado_usd, ota_detalle_orden"
          )
          .eq("ota_negocio", neg)
          .is("ota_eliminado_en", null)
          .neq("ota_estado_taller", "ANULADO")
          .or("ota_estado_pago.in.(CREDITO_PENDIENTE,CREDITO_PARCIAL),ota_metodo_pago.eq.CREDITO")
          .order("ota_fecha_entrega", { ascending: false })
          .limit(500),
        db
          .schema("comun_comercio")
          .from("com_convenio_entrega")
          .select("cve_id, cve_codigo, cve_nombre, cve_detalle_convenio")
          .eq("cve_negocio", neg)
          .is("cve_eliminado_en", null)
          .limit(10),
        db
          .schema("comun_comercio")
          .from("com_entrega_evidencia")
          .select(
            "ent_id, ent_codigo_ot, ent_fallecido_destinatario, ent_descripcion_servicio, ent_sala_servicio, ent_coordinador_nombre, ent_fecha_servicio, ent_estado, ent_factura_referencia, ent_detalle_entrega"
          )
          .eq("ent_negocio", neg)
          .is("ent_eliminado_en", null)
          .gte("ent_fecha_servicio", `${FECHA_CORTE_EXEQUIALES_CXC}T00:00:00-05:00`)
          .order("ent_fecha_servicio", { ascending: false })
          .limit(500),
        db
          .schema("comun_comercio")
          .from("com_cuenta_cobrar_abono")
          .select("*")
          .eq("cca_negocio", neg)
          .is("cca_eliminado_en", null)
          .order("cca_fecha_pago", { ascending: false })
          .order("cca_creado_en", { ascending: false })
          .limit(200),
        db
          .schema("comun_comercio")
          .from("com_cuenta_cobrar_aplicacion")
          .select("*")
          .eq("cap_negocio", neg)
          .is("cap_eliminado_en", null)
          .limit(800),
      ]);

    const todosClientes: ClienteCreditoCxC[] = (
      Array.isArray(resClientes?.data) ? resClientes.data : []
    ).map((c: any) => ({
      id: String(c.cli_id),
      nombre: String(c.cli_nombre || "Cliente").trim(),
      telefono: c.cli_telefono ? String(c.cli_telefono) : null,
      correo: c.cli_correo ? String(c.cli_correo) : null,
      identificacion: c.cli_identificacion ? String(c.cli_identificacion) : null,
      tieneCredito: Boolean(c.cli_tiene_credito),
      etiquetaCredito: c.cli_etiqueta_credito ? String(c.cli_etiqueta_credito) : null,
      totalCompras: Number(c.cli_total_compras) || 0,
      montoAcumulado: redondear2(Number(c.cli_monto_acumulado) || 0),
    }));

    const mapaClientesPorId = new Map<string, ClienteCreditoCxC>(
      todosClientes.map((c) => [c.id, c])
    );
    const clientesCredito = todosClientes.filter((c) => c.tieneCredito);

    const convenioExeq = (Array.isArray(resConvenio?.data) ? resConvenio.data : []).find((cv: any) =>
      String(cv?.cve_codigo || "").toUpperCase().includes("EXEQUIAL")
    ) ?? (Array.isArray(resConvenio?.data) ? resConvenio.data[0] : null);

    const tarifaConfig = Number(
      convenioExeq?.cve_detalle_convenio?.precio_unitario_usd ?? TARIFA_EXEQUIALES_POR_DEFECTO
    );
    const tarifaExequialesUsd =
      Number.isFinite(tarifaConfig) && tarifaConfig > 0
        ? redondear2(tarifaConfig)
        : TARIFA_EXEQUIALES_POR_DEFECTO;
    const nombreConvenioExeq = String(
      convenioExeq?.cve_nombre || "Convenio Exequiales IESS"
    ).trim();
    const codigoConvenioExeq = String(
      convenioExeq?.cve_codigo || "EXEQUIALES_IESS"
    ).trim();

    const itemsPendientes: ItemPendienteCxC[] = [];

    // 1) Órdenes a crédito de com_orden_taller (no exequiales)
    for (const o of Array.isArray(resOrdenes?.data) ? resOrdenes.data : []) {
      const clasif = String(o.ota_clasificacion_pedido || "DOMICILIO").toUpperCase();
      if (clasif === "EXEQUIALES") continue;

      const estadoPagoRaw = String(o.ota_estado_pago || "CREDITO_PENDIENTE").toUpperCase();
      if (estadoPagoRaw === "PAGADO") continue;

      const montoTotal = redondear2(Number(o.ota_total_usd) || 0);
      const montoPagado = redondear2(Number(o.ota_monto_pagado_usd) || 0);
      const saldoPendiente = redondear2(Math.max(0, montoTotal - montoPagado));
      if (saldoPendiente <= 0.005) continue;

      const cliId = o.ota_cliente_id ? String(o.ota_cliente_id) : null;
      const cliVinculado = cliId ? mapaClientesPorId.get(cliId) : undefined;
      const nombreDeudor =
        cliVinculado?.nombre ||
        String(o.ota_cliente_solicita || "Cliente con Crédito").trim();
      const telDeudor = cliVinculado?.telefono || (o.ota_cliente_telefono ? String(o.ota_cliente_telefono) : null);
      const deudorClave = cliId
        ? `cli:${cliId}`
        : `name:${nombreDeudor.toLowerCase().replace(/\s+/g, "_")}`;

      const fechaEntrega = normalizarFechaEcuadorYmdCxC(String(o.ota_fecha_entrega || ""));
      const quincena = agruparQuincenaEcuador(fechaEntrega);
      const det = (o.ota_detalle_orden ?? {}) as Record<string, any>;
      const ultimaFechaPago = det.ultimo_pago_cxc_fecha
        ? normalizarFechaEcuadorYmdCxC(String(det.ultimo_pago_cxc_fecha))
        : o.ota_pagado_en
          ? normalizarFechaEcuadorYmdCxC(String(o.ota_pagado_en))
          : null;
      const obsRaw = o.ota_observaciones
        ? String(o.ota_observaciones)
        : det.observaciones
          ? String(det.observaciones)
          : null;

      itemsPendientes.push({
        id: String(o.ota_id),
        tipoOrigen: "ORDEN_TALLER",
        deudorClave,
        tipoDeudor: "CLIENTE_CREDITO",
        clienteId: cliId,
        convenioCodigo: null,
        deudorNombre: nombreDeudor,
        deudorTelefono: telDeudor,
        etiquetaCredito: cliVinculado?.etiquetaCredito || (det.etiqueta_credito ? String(det.etiqueta_credito) : "VIP"),
        codigo: String(o.ota_codigo || "PED"),
        fechaEntrega,
        descripcion: String(o.ota_producto_resumen || "Arreglo floral"),
        clasificacionPedido: clasif,
        estadoTaller: o.ota_estado_taller ? String(o.ota_estado_taller) : null,
        estadoPago: estadoPagoRaw === "CREDITO_PARCIAL" ? "CREDITO_PARCIAL" : "CREDITO_PENDIENTE",
        montoTotal,
        montoPagado,
        saldoPendiente,
        quincenaClave: quincena.clave,
        quincenaEtiqueta: quincena.etiqueta,
        destinatario: o.ota_destinatario_fallecido ? String(o.ota_destinatario_fallecido) : null,
        esCargoRetroactivo: Boolean(det.cargo_retroactivo),
        ultimaFechaPago,
        observaciones: obsRaw,
      });
    }

    // 2) Entregas Exequiales IESS desde 2026-12-01 aún no marcadas como pagadas
    for (const ent of Array.isArray(resEntregas?.data) ? resEntregas.data : []) {
      const det = (ent.ent_detalle_entrega ?? {}) as Record<string, any>;
      if (det.pagado === true) continue;

      const fechaEntrega = normalizarFechaEcuadorYmdCxC(String(ent.ent_fecha_servicio || ""));
      if (fechaEntrega < FECHA_CORTE_EXEQUIALES_CXC) continue;

      const quincena = agruparQuincenaEcuador(fechaEntrega);
      const fallecido = String(ent.ent_fallecido_destinatario || "").trim();
      const sala = ent.ent_sala_servicio ? String(ent.ent_sala_servicio).trim() : null;
      const desc = fallecido
        ? `${String(ent.ent_descripcion_servicio || "Exequiales")} · ${fallecido}${sala ? ` (${sala})` : ""}`
        : String(ent.ent_descripcion_servicio || "Servicio Exequiales");

      itemsPendientes.push({
        id: String(ent.ent_id),
        tipoOrigen: "ENTREGA_EXEQUIAL",
        deudorClave: `conv:${codigoConvenioExeq}`,
        tipoDeudor: "CONVENIO_EXEQUIALES",
        clienteId: null,
        convenioCodigo: codigoConvenioExeq,
        deudorNombre: nombreConvenioExeq,
        deudorTelefono: null,
        etiquetaCredito: "Convenio Quincenal",
        codigo: String(ent.ent_codigo_ot || "OT"),
        fechaEntrega,
        descripcion: desc,
        clasificacionPedido: "EXEQUIALES",
        estadoTaller: ent.ent_estado ? String(ent.ent_estado) : null,
        estadoPago: "CONVENIO_PENDIENTE",
        montoTotal: tarifaExequialesUsd,
        montoPagado: 0,
        saldoPendiente: tarifaExequialesUsd,
        quincenaClave: quincena.clave,
        quincenaEtiqueta: quincena.etiqueta,
        salaServicio: sala,
        destinatario: fallecido || null,
      });
    }

    itemsPendientes.sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega));

    // Agrupar resumen por deudor
    const mapaDeudores = new Map<string, ResumenDeudorCxC>();
    for (const it of itemsPendientes) {
      const prev = mapaDeudores.get(it.deudorClave);
      const dias = calcularDiasAntiguedadEcuador(it.fechaEntrega, hoyYmd);
      if (!prev) {
        const cli = it.clienteId ? mapaClientesPorId.get(it.clienteId) : undefined;
        mapaDeudores.set(it.deudorClave, {
          deudorClave: it.deudorClave,
          tipoDeudor: it.tipoDeudor,
          clienteId: it.clienteId ?? null,
          convenioCodigo: it.convenioCodigo ?? null,
          nombre: it.deudorNombre,
          telefono: cli?.telefono ?? it.deudorTelefono ?? null,
          correo: cli?.correo ?? null,
          etiquetaCredito: it.etiquetaCredito ?? null,
          cantidadPendientes: 1,
          saldoPendienteTotal: redondear2(it.saldoPendiente),
          fechaMasAntigua: it.fechaEntrega,
          fechaMasReciente: it.fechaEntrega,
          diasAntiguedadMax: dias,
        });
      } else {
        prev.cantidadPendientes += 1;
        prev.saldoPendienteTotal = redondear2(prev.saldoPendienteTotal + it.saldoPendiente);
        if (!prev.fechaMasAntigua || it.fechaEntrega < prev.fechaMasAntigua) {
          prev.fechaMasAntigua = it.fechaEntrega;
        }
        if (!prev.fechaMasReciente || it.fechaEntrega > prev.fechaMasReciente) {
          prev.fechaMasReciente = it.fechaEntrega;
        }
        prev.diasAntiguedadMax = Math.max(prev.diasAntiguedadMax, dias);
      }
    }

    const resumenDeudores = Array.from(mapaDeudores.values()).sort(
      (a, b) => b.saldoPendienteTotal - a.saldoPendienteTotal
    );

    // Mapear abonos y aplicaciones
    const mapaAplPorAbono = new Map<string, AbonoCxCAplicacionDetalle[]>();
    for (const ap of Array.isArray(resAplicaciones?.data) ? resAplicaciones.data : []) {
      const abId = String(ap.cap_abono_id);
      const arr = mapaAplPorAbono.get(abId) ?? [];
      arr.push({
        id: String(ap.cap_id),
        tipoOrigen:
          String(ap.cap_tipo_origen) === "ENTREGA_EXEQUIAL"
            ? "ENTREGA_EXEQUIAL"
            : "ORDEN_TALLER",
        ordenTallerId: ap.cap_orden_taller_id ? String(ap.cap_orden_taller_id) : null,
        entregaId: ap.cap_entrega_id ? String(ap.cap_entrega_id) : null,
        codigo: String(ap.cap_detalle_aplicacion?.codigo || "Ítem"),
        montoAplicado: redondear2(Number(ap.cap_monto_aplicado) || 0),
      });
      mapaAplPorAbono.set(abId, arr);
    }

    const abonos: AbonoCxCRegistro[] = (Array.isArray(resAbonos?.data) ? resAbonos.data : []).map(
      (ab: any) => ({
        id: String(ab.cca_id),
        secuencial: ab.cca_secuencial != null ? Number(ab.cca_secuencial) : null,
        tipoDeudor:
          String(ab.cca_tipo_deudor) === "CONVENIO_EXEQUIALES"
            ? "CONVENIO_EXEQUIALES"
            : "CLIENTE_CREDITO",
        clienteId: ab.cca_cliente_id ? String(ab.cca_cliente_id) : null,
        convenioCodigo: ab.cca_convenio_codigo ? String(ab.cca_convenio_codigo) : null,
        deudorNombre: String(ab.cca_deudor_nombre || "Deudor"),
        fechaPago: normalizarFechaEcuadorYmdCxC(String(ab.cca_fecha_pago || "")),
        montoTotal: redondear2(Number(ab.cca_monto_total) || 0),
        montoAplicado: redondear2(Number(ab.cca_monto_aplicado) || 0),
        metodoPago: String(ab.cca_metodo_pago || "TRANSFERENCIA"),
        bancoOrigen: ab.cca_banco_origen ? String(ab.cca_banco_origen) : null,
        numeroComprobante: ab.cca_numero_comprobante ? String(ab.cca_numero_comprobante) : null,
        comprobanteUrl: ab.cca_comprobante_url ? String(ab.cca_comprobante_url) : null,
        observaciones: ab.cca_observaciones ? String(ab.cca_observaciones) : null,
        registradoPorNombre: ab.cca_registrado_por_nombre
          ? String(ab.cca_registrado_por_nombre)
          : null,
        creadoEn: String(ab.cca_creado_en || new Date().toISOString()),
        aplicaciones: mapaAplPorAbono.get(String(ab.cca_id)) ?? [],
      })
    );

    const totalPorCobrar = redondear2(
      itemsPendientes.reduce((acc, it) => acc + it.saldoPendiente, 0)
    );
    const itemsVip = itemsPendientes.filter((it) => it.tipoDeudor === "CLIENTE_CREDITO");
    const itemsExeq = itemsPendientes.filter((it) => it.tipoDeudor === "CONVENIO_EXEQUIALES");
    const montoClientesVip = redondear2(itemsVip.reduce((acc, it) => acc + it.saldoPendiente, 0));
    const exequialesPendientesMonto = redondear2(
      itemsExeq.reduce((acc, it) => acc + it.saldoPendiente, 0)
    );
    const cobradoMesActual = redondear2(
      abonos
        .filter((ab) => ab.fechaPago.startsWith(mesActualPrefix))
        .reduce((acc, ab) => acc + ab.montoTotal, 0)
    );

    return {
      ok: true,
      datos: {
        negocio: neg,
        fechaCorteExequiales: FECHA_CORTE_EXEQUIALES_CXC,
        tarifaExequialesUsd,
        esAdminCxC,
        puedeRegistrarCargoRetroactivo: esOperadorCxC,
        usuarioActualNombre,
        resumenDeudores,
        itemsPendientes,
        clientesCredito,
        todosClientes,
        abonos,
        kpis: {
          totalPorCobrar,
          clientesVipConSaldo: resumenDeudores.filter(
            (d) => d.tipoDeudor === "CLIENTE_CREDITO" && d.saldoPendienteTotal > 0.005
          ).length,
          montoClientesVip,
          exequialesPendientesCantidad: itemsExeq.length,
          exequialesPendientesMonto,
          cobradoMesActual,
        },
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error cargando Cuentas por Cobrar.",
    };
  }
}

/**
 * Lista ligera de clientes con crédito activo para formularios de Envío a Taller.
 */
export async function obtenerClientesCreditoActivosAction(
  negocio: string
): Promise<{ ok: true; clientes: ClienteCreditoCxC[] } | { ok: false; error: string }> {
  try {
    const ctx = await resolverContextoActorCxC(negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.puedeVerCxC) return { ok: false, error: "Acceso restringido." };

    const { data, error } = await ctx.db
      .schema("comun_comercio")
      .from("com_cliente")
      .select(
        "cli_id, cli_nombre, cli_telefono, cli_correo, cli_identificacion, cli_tiene_credito, cli_etiqueta_credito, cli_total_compras, cli_monto_acumulado"
      )
      .eq("cli_negocio", ctx.neg)
      .eq("cli_tiene_credito", true)
      .is("cli_eliminado_en", null)
      .order("cli_nombre", { ascending: true })
      .limit(200);

    if (error) return { ok: false, error: error.message };

    return {
      ok: true,
      clientes: (Array.isArray(data) ? data : []).map((c: any) => ({
        id: String(c.cli_id),
        nombre: String(c.cli_nombre || "Cliente VIP"),
        telefono: c.cli_telefono ? String(c.cli_telefono) : null,
        correo: c.cli_correo ? String(c.cli_correo) : null,
        identificacion: c.cli_identificacion ? String(c.cli_identificacion) : null,
        tieneCredito: Boolean(c.cli_tiene_credito),
        etiquetaCredito: c.cli_etiqueta_credito ? String(c.cli_etiqueta_credito) : "VIP",
        totalCompras: Number(c.cli_total_compras) || 0,
        montoAcumulado: redondear2(Number(c.cli_monto_acumulado) || 0),
      })),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error cargando clientes con crédito.",
    };
  }
}

/**
 * Busca clientes en el catálogo completo de `com_cliente` (sin límite de 700 filas)
 * y, si no se filtra solo por crédito activo, incluye contactos del directorio
 * `comun_agentes.agc_contacto_directorio` que aún no tengan ficha en `com_cliente`.
 */
export async function buscarClientesParaCreditoAction(entrada: {
  negocio: string;
  consulta: string;
  soloCredito?: boolean;
}): Promise<{ ok: true; clientes: ClienteCreditoCxC[] } | { ok: false; error: string }> {
  try {
    const ctx = await resolverContextoActorCxC(entrada.negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.puedeVerCxC) return { ok: false, error: "Acceso restringido." };

    const q = limpiarTerminoOrPostgrest(entrada.consulta);
    const ultimos9 = extraerUltimos9DigitosTel(q);

    let qCli = ctx.db
      .schema("comun_comercio")
      .from("com_cliente")
      .select(
        "cli_id, cli_nombre, cli_telefono, cli_correo, cli_identificacion, cli_tiene_credito, cli_etiqueta_credito, cli_total_compras, cli_monto_acumulado"
      )
      .eq("cli_negocio", ctx.neg)
      .is("cli_eliminado_en", null);

    if (entrada.soloCredito) {
      qCli = qCli.eq("cli_tiene_credito", true);
    }

    if (q) {
      const filtrosCli = [
        `cli_nombre.ilike.%${q}%`,
        `cli_telefono.ilike.%${q}%`,
        `cli_correo.ilike.%${q}%`,
      ];
      if (ultimos9 && ultimos9 !== q) {
        filtrosCli.push(`cli_telefono.ilike.%${ultimos9}%`);
      }
      qCli = qCli.or(filtrosCli.join(","));
    }

    const debeConsultarDirectorio = !entrada.soloCredito && q.length >= 2;
    let promesaDir: Promise<{ data: any[] | null; error: any }> = Promise.resolve({
      data: [],
      error: null,
    });

    if (debeConsultarDirectorio) {
      const filtrosDir = [
        `cdo_nombre_consolidado.ilike.%${q}%`,
        `cdo_telefono_e164.ilike.%${q}%`,
        `cdo_correo.ilike.%${q}%`,
      ];
      if (ultimos9) {
        filtrosDir.push(`cdo_telefono_ultimos9.ilike.%${ultimos9}%`);
      }
      promesaDir = Promise.resolve(
        ctx.db
          .schema("comun_agentes")
          .from("agc_contacto_directorio")
          .select(
            "cdo_id, cdo_nombre_consolidado, cdo_telefono_e164, cdo_telefono_ultimos9, cdo_correo"
          )
          .eq("cdo_negocio", ctx.neg)
          .is("cdo_eliminado_en", null)
          .is("cdo_cliente_id", null)
          .or(filtrosDir.join(","))
          .order("cdo_nombre_consolidado", { ascending: true })
          .limit(40)
      ).catch(() => ({ data: [], error: null }));
    }

    const [resCli, resDir] = await Promise.all([
      qCli
        .order("cli_tiene_credito", { ascending: false })
        .order("cli_nombre", { ascending: true })
        .limit(80),
      promesaDir,
    ]);

    if (resCli?.error) return { ok: false, error: resCli.error.message };

    const clientes: ClienteCreditoCxC[] = (
      Array.isArray(resCli?.data) ? resCli.data : []
    ).map((c: any) => ({
      id: String(c.cli_id),
      directorioId: null,
      nombre: String(c.cli_nombre || "Cliente").trim(),
      telefono: c.cli_telefono ? String(c.cli_telefono) : null,
      correo: c.cli_correo ? String(c.cli_correo) : null,
      identificacion: c.cli_identificacion ? String(c.cli_identificacion) : null,
      tieneCredito: Boolean(c.cli_tiene_credito),
      etiquetaCredito: c.cli_etiqueta_credito ? String(c.cli_etiqueta_credito) : null,
      totalCompras: Number(c.cli_total_compras) || 0,
      montoAcumulado: redondear2(Number(c.cli_monto_acumulado) || 0),
    }));

    const telefonosVistos = new Set<string>(
      clientes
        .map((c) => extraerUltimos9DigitosTel(c.telefono))
        .filter((v): v is string => Boolean(v))
    );

    for (const d of Array.isArray(resDir?.data) ? resDir.data : []) {
      const tel = d.cdo_telefono_e164 ? String(d.cdo_telefono_e164) : null;
      const ult9 = String(d.cdo_telefono_ultimos9 || "").trim() || extraerUltimos9DigitosTel(tel);
      if (ult9 && telefonosVistos.has(ult9)) continue;
      if (ult9) telefonosVistos.add(ult9);
      const cdoId = String(d.cdo_id);
      clientes.push({
        id: `dir:${cdoId}`,
        directorioId: cdoId,
        nombre: String(d.cdo_nombre_consolidado || tel || "Contacto").trim(),
        telefono: tel,
        correo: d.cdo_correo ? String(d.cdo_correo) : null,
        identificacion: null,
        tieneCredito: false,
        etiquetaCredito: null,
        totalCompras: 0,
        montoAcumulado: 0,
      });
    }

    return { ok: true, clientes };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error buscando clientes.",
    };
  }
}

/**
 * Habilita o revoca crédito en un cliente existente (o crea uno nuevo con crédito).
 * Restringido estrictamente a ADMINISTRADOR / SUPERADMIN.
 */
export async function configurarCreditoClienteAction(entrada: {
  negocio: string;
  clienteId?: string | null;
  directorioId?: string | null;
  tieneCredito: boolean;
  etiquetaCredito?: string | null;
  nuevoCliente?: {
    nombre: string;
    telefono?: string | null;
    correo?: string | null;
  } | null;
}): Promise<{ ok: true; clienteId: string; tieneCredito: boolean } | { ok: false; error: string }> {
  try {
    const ctx = await resolverContextoActorCxC(entrada.negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.esAdminCxC) {
      return {
        ok: false,
        error: "Solo Administradores o SuperAdmins pueden habilitar o revocar crédito a clientes.",
      };
    }

    const etiqueta = entrada.tieneCredito
      ? String(entrada.etiquetaCredito || "VIP").trim().slice(0, 40) || "VIP"
      : null;

    const dirIdEfectivo =
      entrada.directorioId ||
      (entrada.clienteId && entrada.clienteId.startsWith("dir:")
        ? entrada.clienteId.slice(4)
        : null);
    const clienteIdReal =
      entrada.clienteId && !entrada.clienteId.startsWith("dir:")
        ? entrada.clienteId
        : null;

    if (!clienteIdReal && entrada.nuevoCliente?.nombre?.trim()) {
      const ult9 = extraerUltimos9DigitosTel(entrada.nuevoCliente.telefono);
      let clienteExistenteId: string | null = null;
      if (ult9) {
        const { data: existentes } = await ctx.db
          .schema("comun_comercio")
          .from("com_cliente")
          .select("cli_id")
          .eq("cli_negocio", ctx.neg)
          .is("cli_eliminado_en", null)
          .ilike("cli_telefono", `%${ult9}%`)
          .limit(1);
        if (Array.isArray(existentes) && existentes[0]?.cli_id) {
          clienteExistenteId = String(existentes[0].cli_id);
        }
      }

      if (clienteExistenteId) {
        const { data, error } = await (ctx.supabase.schema("comun_comercio") as any).rpc(
          "com_fn_configurar_credito_cliente",
          {
            p_negocio: ctx.neg,
            p_cliente_id: clienteExistenteId,
            p_tiene_credito: Boolean(entrada.tieneCredito),
            p_etiqueta_credito: etiqueta ?? "VIP",
          }
        );
        if (error) return { ok: false, error: error.message };
        if (!data?.ok) {
          return { ok: false, error: String(data?.error || "No se pudo actualizar el crédito.") };
        }
        if (dirIdEfectivo) {
          await ctx.db
            .schema("comun_agentes")
            .from("agc_contacto_directorio")
            .update({ cdo_cliente_id: clienteExistenteId })
            .eq("cdo_id", dirIdEfectivo)
            .eq("cdo_negocio", ctx.neg);
        }
        revalidatePath("/panel/cuentas-por-cobrar");
        revalidatePath("/panel/envio-pedidos");
        revalidatePath("/panel/conversaciones");
        revalidatePath("/panel/contactos");
        return {
          ok: true,
          clienteId: clienteExistenteId,
          tieneCredito: Boolean(data.tieneCredito),
        };
      }

      const { data: nuevo, error: errIns } = await ctx.db
        .schema("comun_comercio")
        .from("com_cliente")
        .insert({
          cli_negocio: ctx.neg,
          cli_tipo_registro: "USUARIO_NO_AUTORIZADO",
          cli_nombre: entrada.nuevoCliente.nombre.trim(),
          cli_telefono: entrada.nuevoCliente.telefono?.trim() || null,
          cli_correo: entrada.nuevoCliente.correo?.trim().toLowerCase() || null,
          cli_tiene_credito: Boolean(entrada.tieneCredito),
          cli_etiqueta_credito: etiqueta,
        })
        .select("cli_id, cli_tiene_credito")
        .single();

      if (errIns || !nuevo?.cli_id) {
        return {
          ok: false,
          error: errIns?.message || "No se pudo crear el cliente con crédito.",
        };
      }

      const nuevoCliId = String(nuevo.cli_id);
      if (dirIdEfectivo) {
        await ctx.db
          .schema("comun_agentes")
          .from("agc_contacto_directorio")
          .update({ cdo_cliente_id: nuevoCliId })
          .eq("cdo_id", dirIdEfectivo)
          .eq("cdo_negocio", ctx.neg);
      }

      revalidatePath("/panel/cuentas-por-cobrar");
      revalidatePath("/panel/envio-pedidos");
      revalidatePath("/panel/conversaciones");
      revalidatePath("/panel/contactos");
      return {
        ok: true,
        clienteId: nuevoCliId,
        tieneCredito: Boolean(nuevo.cli_tiene_credito),
      };
    }

    if (!clienteIdReal) {
      return { ok: false, error: "Selecciona un cliente válido." };
    }

    const { data, error } = await (ctx.supabase.schema("comun_comercio") as any).rpc(
      "com_fn_configurar_credito_cliente",
      {
        p_negocio: ctx.neg,
        p_cliente_id: clienteIdReal,
        p_tiene_credito: Boolean(entrada.tieneCredito),
        p_etiqueta_credito: etiqueta ?? "VIP",
      }
    );

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo actualizar el crédito.") };
    }

    revalidatePath("/panel/cuentas-por-cobrar");
    revalidatePath("/panel/envio-pedidos");
    revalidatePath("/panel/conversaciones");

    return {
      ok: true,
      clienteId: String(data.clienteId || clienteIdReal),
      tieneCredito: Boolean(data.tieneCredito),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error configurando crédito de cliente.",
    };
  }
}

/**
 * Registra una orden retroactiva a crédito (entrega pasada ya efectuada, sin pasar por Taller activo).
 * Permitido para OPERADOR / ADMINISTRADOR / SUPERADMIN.
 */
export async function registrarCargoRetroactivoCreditoAction(entrada: {
  negocio: string;
  clienteId: string;
  fechaEntrega: string;
  montoUsd: number;
  productoResumen: string;
  clasificacionPedido?: string;
  observaciones?: string | null;
}): Promise<{ ok: true; ordenId: string; codigo: string } | { ok: false; error: string }> {
  try {
    const ctx = await resolverContextoActorCxC(entrada.negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.esOperadorCxC) {
      return {
        ok: false,
        error: "Solo Operadores o Administradores pueden registrar cargos retroactivos.",
      };
    }

    const { data, error } = await (ctx.supabase.schema("comun_comercio") as any).rpc(
      "com_fn_registrar_cargo_retroactivo_credito",
      {
        p_negocio: ctx.neg,
        p_cliente_id: entrada.clienteId,
        p_fecha_entrega: entrada.fechaEntrega,
        p_monto_usd: redondear2(entrada.montoUsd),
        p_producto_resumen: entrada.productoResumen.trim(),
        p_clasificacion_pedido: entrada.clasificacionPedido || "DOMICILIO",
        p_observaciones: entrada.observaciones?.trim() || null,
      }
    );

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo registrar el cargo retroactivo.") };
    }

    revalidatePath("/panel/cuentas-por-cobrar");
    revalidatePath("/panel/ventas");

    return {
      ok: true,
      ordenId: String(data.ordenId),
      codigo: String(data.codigo),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error registrando cargo retroactivo.",
    };
  }
}

/**
 * Registra un cobro/abono total o parcial sobre 1..N ítems pendientes (órdenes VIP o Exequiales).
 * Restringido estrictamente a ADMINISTRADOR / SUPERADMIN.
 */
export async function registrarAbonoCuentaCobrarAction(entrada: {
  negocio: string;
  tipoDeudor: TipoDeudorCxC;
  clienteId?: string | null;
  convenioCodigo?: string | null;
  deudorNombre: string;
  fechaPago: string;
  montoTotal: number;
  metodoPago: string;
  bancoOrigen?: string | null;
  numeroComprobante?: string | null;
  observaciones?: string | null;
  comprobanteBase64?: string | null;
  comprobanteMimeType?: string | null;
  aplicaciones: Array<{
    tipo: "ORDEN_TALLER" | "ENTREGA_EXEQUIAL";
    id: string;
    monto: number;
  }>;
}): Promise<
  { ok: true; abonoId: string; aplicaciones: number; montoAplicado: number } | { ok: false; error: string }
> {
  try {
    const ctx = await resolverContextoActorCxC(entrada.negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.esAdminCxC) {
      return {
        ok: false,
        error: "Solo Administradores o SuperAdmins pueden registrar cobros de Cuentas por Cobrar.",
      };
    }

    let comprobanteUrl: string | null = null;
    if (entrada.comprobanteBase64?.trim()) {
      try {
        const mime = entrada.comprobanteMimeType?.trim() || "image/jpeg";
        const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
        const base64Clean = entrada.comprobanteBase64.replace(/^data:[^;]+;base64,/, "");
        const buffer = Buffer.from(base64Clean, "base64");
        const rutaArchivo = `${ctx.neg}/cxc-comprobantes/${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;
        const { error: errUpload } = await ctx.db.storage
          .from(BUCKET_PUBLICO)
          .upload(rutaArchivo, buffer, {
            contentType: mime,
            upsert: false,
          });
        if (!errUpload) {
          const { data: pub } = ctx.db.storage.from(BUCKET_PUBLICO).getPublicUrl(rutaArchivo);
          comprobanteUrl = pub?.publicUrl ? String(pub.publicUrl) : null;
        }
      } catch {
        // Continuar sin bloquear cobro si falla subida opcional de foto
      }
    }

    const { data, error } = await (ctx.supabase.schema("comun_comercio") as any).rpc(
      "com_fn_registrar_abono_cuenta_cobrar",
      {
        p_negocio: ctx.neg,
        p_tipo_deudor: entrada.tipoDeudor,
        p_cliente_id: entrada.clienteId || null,
        p_convenio_codigo: entrada.convenioCodigo || null,
        p_deudor_nombre: entrada.deudorNombre.trim(),
        p_fecha_pago: entrada.fechaPago,
        p_monto_total: redondear2(entrada.montoTotal),
        p_metodo_pago: entrada.metodoPago || "TRANSFERENCIA",
        p_banco_origen: entrada.bancoOrigen?.trim() || null,
        p_numero_comprobante: entrada.numeroComprobante?.trim() || null,
        p_comprobante_url: comprobanteUrl,
        p_observaciones: entrada.observaciones?.trim() || null,
        p_aplicaciones: entrada.aplicaciones.map((ap) => ({
          tipo: ap.tipo,
          id: ap.id,
          monto: redondear2(ap.monto),
        })),
      }
    );

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo registrar el cobro.") };
    }

    revalidatePath("/panel/cuentas-por-cobrar");
    revalidatePath("/panel/ventas");
    revalidatePath("/panel/entregas-exequiales");
    revalidatePath("/panel/taller");

    return {
      ok: true,
      abonoId: String(data.abonoId),
      aplicaciones: Number(data.aplicaciones) || entrada.aplicaciones.length,
      montoAplicado: redondear2(Number(data.montoAplicado) || 0),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error registrando cobro en Cuentas por Cobrar.",
    };
  }
}

/**
 * Edita fecha de entrega, valor, tipo de servicio, detalle y observaciones de una CxC.
 * Permitido para OPERADOR / ADMINISTRADOR / SUPERADMIN.
 */
export async function actualizarCuentaCobrarAction(entrada: {
  negocio: string;
  ordenId: string;
  fechaEntrega: string;
  montoUsd: number;
  productoResumen: string;
  clasificacionPedido?: string;
  observaciones?: string | null;
}): Promise<{ ok: true; ordenId: string; codigo: string } | { ok: false; error: string }> {
  try {
    const ctx = await resolverContextoActorCxC(entrada.negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.esOperadorCxC) {
      return {
        ok: false,
        error: "Solo Operadores o Administradores pueden editar Cuentas por Cobrar.",
      };
    }

    const { data, error } = await (ctx.supabase.schema("comun_comercio") as any).rpc(
      "com_fn_actualizar_cuenta_cobrar",
      {
        p_negocio: ctx.neg,
        p_orden_id: entrada.ordenId,
        p_fecha_entrega: entrada.fechaEntrega,
        p_monto_usd: redondear2(entrada.montoUsd),
        p_producto_resumen: entrada.productoResumen.trim(),
        p_clasificacion_pedido: entrada.clasificacionPedido || "DOMICILIO",
        p_observaciones: entrada.observaciones?.trim() || null,
      }
    );

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo actualizar la cuenta por cobrar.") };
    }

    revalidatePath("/panel/cuentas-por-cobrar");
    revalidatePath("/panel/ventas");
    revalidatePath("/panel/pedidos");

    return {
      ok: true,
      ordenId: String(data.ordenId || entrada.ordenId),
      codigo: String(data.codigo || "PED"),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error actualizando cuenta por cobrar.",
    };
  }
}

/**
 * Elimina lógicamente una cuenta por cobrar (siempre que no tenga abonos registrados).
 * Permitido para OPERADOR / ADMINISTRADOR / SUPERADMIN.
 */
export async function eliminarCuentaCobrarAction(entrada: {
  negocio: string;
  ordenId: string;
  motivo?: string | null;
}): Promise<{ ok: true; ordenId: string; codigo: string } | { ok: false; error: string }> {
  try {
    const ctx = await resolverContextoActorCxC(entrada.negocio);
    if (!ctx.ok) return { ok: false, error: ctx.error };
    if (!ctx.esOperadorCxC) {
      return {
        ok: false,
        error: "Solo Operadores o Administradores pueden eliminar Cuentas por Cobrar.",
      };
    }

    const { data, error } = await (ctx.supabase.schema("comun_comercio") as any).rpc(
      "com_fn_eliminar_cuenta_cobrar",
      {
        p_negocio: ctx.neg,
        p_orden_id: entrada.ordenId,
        p_motivo: entrada.motivo?.trim() || null,
      }
    );

    if (error) return { ok: false, error: error.message };
    if (!data?.ok) {
      return { ok: false, error: String(data?.error || "No se pudo eliminar la cuenta por cobrar.") };
    }

    revalidatePath("/panel/cuentas-por-cobrar");
    revalidatePath("/panel/ventas");
    revalidatePath("/panel/pedidos");

    return {
      ok: true,
      ordenId: String(data.ordenId || entrada.ordenId),
      codigo: String(data.codigo || "PED"),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error eliminando cuenta por cobrar.",
    };
  }
}
