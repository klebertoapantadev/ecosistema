"use client";

import React from "react";
import {
  ConsolaConfirmacionEntregas,
  type PropsConsolaConfirmacionEntregas,
} from "./ConsolaConfirmacionEntregas";

export type PropsConsolaAdminExequiales = Omit<
  PropsConsolaConfirmacionEntregas,
  "modoSoloAdmin" | "modoRolDelivery"
>;

/**
 * Pantalla independiente de administración Exequiales e Informes IESS.
 * Oculta el flujo de captura en campo (que vive en WizardEntregaExequial / `/panel/entregas`)
 * para enfocar el trabajo de operador/administrador en filtrar por fecha, completar datos,
 * administrar imágenes y confirmar/enviar informes PDF por correo.
 */
export function ConsolaAdminExequiales(props: PropsConsolaAdminExequiales) {
  return <ConsolaConfirmacionEntregas {...props} modoSoloAdmin={true} />;
}
