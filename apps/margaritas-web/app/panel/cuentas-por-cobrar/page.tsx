import type { Metadata } from "next";
import {
  ConsolaCuentasPorCobrar,
  FECHA_CORTE_EXEQUIALES_CXC,
  obtenerPanelCuentasPorCobrarAction,
  type PanelCuentasPorCobrar,
} from "@eco/comercio";

export const metadata: Metadata = {
  title: "Cuentas por Cobrar — Margaritas Floristería",
};
export const dynamic = "force-dynamic";

const NEGOCIO = "margaritas";

export default async function PaginaCuentasPorCobrarMargaritas() {
  const vacio: PanelCuentasPorCobrar = {
    negocio: NEGOCIO,
    fechaCorteExequiales: FECHA_CORTE_EXEQUIALES_CXC,
    tarifaExequialesUsd: 19.5,
    esAdminCxC: false,
    puedeRegistrarCargoRetroactivo: false,
    usuarioActualNombre: "Equipo Margaritas",
    resumenDeudores: [],
    itemsPendientes: [],
    clientesCredito: [],
    todosClientes: [],
    abonos: [],
    kpis: {
      totalPorCobrar: 0,
      clientesVipConSaldo: 0,
      montoClientesVip: 0,
      exequialesPendientesCantidad: 0,
      exequialesPendientesMonto: 0,
      cobradoMesActual: 0,
    },
  };

  let datos = vacio;
  let errorCarga: string | null = null;

  try {
    const res = await obtenerPanelCuentasPorCobrarAction(NEGOCIO);
    if (res.ok) {
      datos = res.datos;
    } else {
      errorCarga = res.error;
    }
  } catch (err) {
    errorCarga = err instanceof Error ? err.message : "No se pudo cargar Cuentas por Cobrar.";
  }

  return (
    <div style={{ maxWidth: "1360px", margin: "0 auto" }}>
      {errorCarga && (
        <div
          style={{
            marginBottom: "12px",
            padding: "12px 14px",
            borderRadius: "10px",
            backgroundColor: "#FEF2F2",
            border: "1px solid #FECACA",
            color: "#991B1B",
            fontSize: "0.84rem",
            fontWeight: 600,
          }}
        >
          {errorCarga}
        </div>
      )}
      <ConsolaCuentasPorCobrar negocio={NEGOCIO} datosIniciales={datos} />
    </div>
  );
}
