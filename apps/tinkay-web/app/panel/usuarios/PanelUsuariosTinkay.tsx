"use client";

import React from "react";
import { UserPlus, Users } from "lucide-react";
import { BarraVistasPanel, useVistaPanelQuery } from "@eco/primitivas";

export type VistaUsuariosTinkay = "equipo" | "invitar";
const VISTAS_USUARIOS: readonly VistaUsuariosTinkay[] = ["equipo", "invitar"];

export interface PropsPanelUsuariosTinkay {
  vistaInicial?: string;
  totalUsuarios: number;
  totalInvitaciones: number;
  equipoSlot: React.ReactNode;
  invitarSlot: React.ReactNode;
}

export function PanelUsuariosTinkay({
  vistaInicial,
  totalUsuarios,
  totalInvitaciones,
  equipoSlot,
  invitarSlot,
}: PropsPanelUsuariosTinkay) {
  const [vistaActiva, setVistaActiva] = useVistaPanelQuery<VistaUsuariosTinkay>(
    VISTAS_USUARIOS,
    "equipo",
    vistaInicial
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <BarraVistasPanel<VistaUsuariosTinkay>
        ariaLabel="Vistas de usuarios y roles"
        activa={vistaActiva}
        onChange={setVistaActiva}
        opciones={[
          {
            id: "equipo",
            etiqueta: "Equipo",
            badge: totalUsuarios,
            icono: <Users size={15} />,
            descripcion:
              "Lista de colaboradores y clientes registrados en Tinkay para consultar o ajustar su rol.",
          },
          {
            id: "invitar",
            etiqueta: "Invitar",
            badge: totalInvitaciones,
            icono: <UserPlus size={15} />,
            descripcion:
              "Envía invitaciones por correo asignando el perfil operativo que tendrá cada persona al ingresar.",
          },
        ]}
      />

      {vistaActiva === "equipo" ? equipoSlot : invitarSlot}
    </div>
  );
}
