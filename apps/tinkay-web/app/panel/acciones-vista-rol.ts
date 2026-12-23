"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { sincronizarAccesoRolTinkayAction } from "@eco/gestion-usuarios";
import {
  COOKIE_VISTA_ROL_TINKAY,
  esRolTinkayValido,
  obtenerRutaAterrizajePorRolTinkay,
  type RolTinkayPortal,
} from "./acceso-tinkay";

/**
 * Permite a un usuario Administrador / SuperAdmin real previsualizar el menú y las pantallas
 * de cualquier otro rol sin modificar su membresía ni permisos reales en base de datos.
 */
export async function cambiarRolVistaPreviaTinkayAction(
  rolDestino: RolTinkayPortal | "REAL"
): Promise<{ ok: true; rutaDestino: string } | { ok: false; error: string }> {
  const sync = await sincronizarAccesoRolTinkayAction();
  const rolReal = sync.rolEfectivo || "CLIENTE";
  const esAdminReal = rolReal === "SUPERADMIN" || rolReal === "ADMINISTRADOR";

  if (!esAdminReal) {
    return {
      ok: false,
      error: "Solo un Administrador puede cambiar la vista previa de roles.",
    };
  }

  const store = await cookies();

  if (rolDestino === "REAL" || rolDestino === rolReal) {
    store.set(COOKIE_VISTA_ROL_TINKAY, "", { path: "/", maxAge: 0 });
    store.set(COOKIE_VISTA_ROL_TINKAY, "", { path: "/panel", maxAge: 0 });
    revalidatePath("/panel", "layout");
    return {
      ok: true,
      rutaDestino: obtenerRutaAterrizajePorRolTinkay(rolReal) || "/panel",
    };
  }

  if (!esRolTinkayValido(rolDestino)) {
    return { ok: false, error: "Rol de vista previa no válido." };
  }

  if (rolDestino === "SUPERADMIN" && rolReal !== "SUPERADMIN") {
    return { ok: false, error: "No tienes permisos para previsualizar SuperAdmin." };
  }

  // Limpiar cookie heredada en path /panel antes de fijar en path /
  store.set(COOKIE_VISTA_ROL_TINKAY, "", { path: "/panel", maxAge: 0 });
  store.set(COOKIE_VISTA_ROL_TINKAY, rolDestino, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8, // 8 horas
  });

  revalidatePath("/panel", "layout");
  return {
    ok: true,
    rutaDestino: obtenerRutaAterrizajePorRolTinkay(rolDestino) || "/panel",
  };
}
