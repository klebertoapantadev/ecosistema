"use client";

import { useState, useEffect } from "react";
import { ModalConfirmarEliminacion } from "@eco/primitivas";
import { Trash2 } from "lucide-react";
import { ModalNotificacionPush } from "../../../notificaciones/src/ModalNotificacionPush";
import { asignarPerfil, quitarPerfil, eliminarUsuarioSuperAdminAction } from "../acciones";
import type { UsuarioConMembresia, PerfilAsignable } from "../consultas";

export function FilaUsuario({
  usuario,
  negocio,
  perfiles,
  nivelMaximoGestor,
}: {
  usuario: UsuarioConMembresia;
  negocio: string;
  perfiles: PerfilAsignable[];
  nivelMaximoGestor: number;
}) {
  const [asignados, setAsignados] = useState<string[]>(usuario.perfiles);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [confirmarEliminarUsuario, setConfirmarEliminarUsuario] = useState(false);
  const [modalPush, setModalPush] = useState<{
    abierto: boolean;
    titulo: string;
    mensaje: string;
    tipo?: "exito" | "error" | "info" | "advertencia" | "push";
    alAceptar?: () => void;
    alCancelar?: () => void;
    mostrarConfirmacion?: boolean;
  }>({
    abierto: false,
    titulo: "",
    mensaje: "",
    tipo: "exito",
  });

  useEffect(() => {
    setAsignados(usuario.perfiles);
  }, [usuario.perfiles]);

  async function alternar(clave: string, marcado: boolean) {
    const estadoPrevio = [...asignados];
    setAsignados((actual) =>
      marcado ? Array.from(new Set([...actual, clave])) : actual.filter((c) => c !== clave)
    );
    setOcupado(clave);
    setMensaje(null);

    try {
      const resultado = marcado
        ? await asignarPerfil(usuario.usu_id, clave, negocio)
        : await quitarPerfil(usuario.usu_id, clave, negocio);

      if (!resultado.ok) {
        setAsignados(estadoPrevio);
        setMensaje(resultado.error ?? "Error al procesar la solicitud");
      } else if (resultado.pendienteAceptacion) {
        setAsignados(estadoPrevio);
        setMensaje(resultado.mensaje ?? "Notificación enviada al usuario para que confirme su aceptación del nuevo rol.");
      } else if (resultado.mensaje) {
        setMensaje(resultado.mensaje);
      }
    } catch (err: any) {
      setAsignados(estadoPrevio);
      setMensaje(err?.message || "Error al procesar la solicitud");
    } finally {
      setOcupado(null);
    }
  }

  async function handleEliminar() {
    setConfirmarEliminarUsuario(true);
  }

  async function confirmarEliminacionUsuario() {
    setEliminando(true);
    const res = await eliminarUsuarioSuperAdminAction(usuario.usu_id);
    setConfirmarEliminarUsuario(false);
    if (res.ok) {
      setModalPush({
        abierto: true,
        tipo: "exito",
        titulo: "Usuario Eliminado",
        mensaje: "El usuario ha sido eliminado exitosamente del sistema.",
        alAceptar: () => window.location.reload(),
      });
    } else {
      setModalPush({
        abierto: true,
        tipo: "error",
        titulo: "Error al Eliminar",
        mensaje: res.error || "No se pudo eliminar el usuario",
      });
      setEliminando(false);
    }
  }

  const nombre = [usuario.usu_nombres, usuario.usu_apellidos].filter(Boolean).join(" ") || "—";

  const puedeAsignarRoles = nivelMaximoGestor >= 30;
  const puedeEliminar = nivelMaximoGestor >= 80;

  return (
    <tr>
      <td>{nombre}</td>
      <td>{usuario.usu_correo}</td>
      <td>{usuario.mem_estado}</td>
      <td>
        <div className="perfiles-usuario">
          {perfiles.map((p) => {
            const tiene = asignados.includes(p.clave);
            const fueraDeAlcance = !puedeAsignarRoles || p.nivel > nivelMaximoGestor;
            const esBase = p.clave === "CLIENTE";
            const esAbogado = p.clave === "ABOGADO";

            return (
              <label
                key={p.clave}
                className={`perfil-casilla${tiene ? " perfil-casilla-activa" : ""}`}
                title={
                  !puedeAsignarRoles
                    ? "Solo personal autorizado puede asignar o revocar perfiles (Solo Lectura)"
                    : fueraDeAlcance
                      ? `Requiere jerarquía ${p.nivel} o superior (tu nivel: ${nivelMaximoGestor})`
                      : esBase
                        ? "Perfil base, no se puede retirar"
                        : esAbogado
                          ? "Se asigna automáticamente al confirmar el contrato de socio firmado"
                          : `Nivel ${p.nivel}`
                }
              >
                <input
                  type="checkbox"
                  checked={tiene}
                  disabled={!puedeAsignarRoles || ocupado !== null || fueraDeAlcance || (esBase && tiene) || esAbogado}
                  onChange={(e) => alternar(p.clave, e.target.checked)}
                />
                {p.nombre}
                <span className="perfil-nivel">{p.nivel}</span>
              </label>
            );
          })}
        </div>
        {mensaje && <p className="error-auth mensaje-fila">{mensaje}</p>}
      </td>
      <td style={{ position: "sticky", right: 0, background: "var(--cf-ffffff, #ffffff)", zIndex: 1, boxShadow: "-2px 0 6px rgba(0,0,0,0.04)", textAlign: "center" }}>
        {!puedeEliminar ? (
          <span style={{ fontSize: "0.74rem", color: "var(--ct-847d74, #847D74)", fontWeight: 600 }}>Solo Lectura</span>
        ) : (
          usuario.usu_correo?.toLowerCase().trim() !== "tinkay.uio@gmail.com" &&
          usuario.usu_correo?.toLowerCase().trim() !== "kleber.toapanta.ch@gmail.com" &&
          !usuario.perfiles?.includes("SUPERADMIN") &&
          !usuario.perfiles?.includes("ADMINISTRADOR")
        ) ? (
          <button
            type="button"
            onClick={handleEliminar}
            disabled={eliminando}
            className="btn-responsive-accion"
            title={`Eliminar usuario ${usuario.usu_correo}`}
            aria-label={`Eliminar usuario ${usuario.usu_correo}`}
            style={{
              background: "var(--cf-faf2f2, #FAF2F2)",
              border: "1px solid var(--cb-debaba, #DEBABA)",
              color: "var(--ct-8a2e2e, #8A2E2E)",
              borderRadius: "8px",
              padding: "6px 10px",
              fontSize: "0.75rem",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            <Trash2 size={14} />
            <span className="btn-texto-responsive">{eliminando ? "..." : "Eliminar"}</span>
          </button>
        ) : (
          <span style={{ fontSize: "0.72rem", color: "var(--ct-9b948b, #9B948B)", fontWeight: 700 }}>Protegido</span>
        )}
        <ModalNotificacionPush
          abierto={modalPush.abierto}
          tipo={modalPush.tipo}
          titulo={modalPush.titulo}
          mensaje={modalPush.mensaje}
          mostrarConfirmacion={modalPush.mostrarConfirmacion}
          alAceptar={modalPush.alAceptar || (() => setModalPush(prev => ({ ...prev, abierto: false })))}
          alCancelar={modalPush.alCancelar || (() => setModalPush(prev => ({ ...prev, abierto: false })))}
        />
        <ModalConfirmarEliminacion
          abierto={confirmarEliminarUsuario}
          titulo="Eliminar Cuenta de Usuario"
          descripcion={`Se eliminará la cuenta "${usuario.usu_correo}" junto con sus solicitudes, perfiles y datos asociados.`}
          codigoRegistro={usuario.usu_correo}
          cargando={eliminando}
          etiquetaBoton="Eliminar Usuario"
          onCancelar={() => setConfirmarEliminarUsuario(false)}
          onConfirmar={confirmarEliminacionUsuario}
        />
      </td>
    </tr>
  );
}
