"use client";

// Pantalla «Sin conexión»: registrar gastos y ventas (ingresos) sin internet. Se guardan en el
// celular con foto, hora, responsable y valor, y se sincronizan solos al volver la conexión
// (Aria lee la foto en ese momento). Estilos en línea (AGENTS.md regla 17).

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  sincronizarGastoSinConexionAction,
  sincronizarVentaSinConexionAction,
} from "../acciones-sin-conexion";
import { METODOS_PAGO_GASTO } from "../gastos";
import {
  EVENTO_CAMBIO_SIN_CONEXION,
  comprimirFotoComprobante,
  eliminarRegistroSinConexion,
  fechaHoraEcuadorSinConexion,
  guardarRegistroSinConexion,
  leerSesionSinConexion,
  listarRegistrosSinConexion,
  nuevoUuidSinConexion,
  type RegistroSinConexion,
  type SesionSinConexion,
  type TipoRegistroSinConexion,
} from "../sin-conexion";

const VERDE = "#1B2E22";
const TEXTO = "#221E1B";
const SECUNDARIO = "#57524C";
const BORDE = "#E6E2DA";

const METODOS_VENTA_SIN_CONEXION = [
  { codigo: "EFECTIVO", etiqueta: "Efectivo" },
  { codigo: "TRANSFERENCIA", etiqueta: "Transferencia" },
  { codigo: "DEUNA", etiqueta: "Deuna!" },
  { codigo: "TARJETA_PAGOPLUX", etiqueta: "Tarjeta" },
];

let sincronizandoAhora = false;

/**
 * Sube los registros pendientes de este celular. Devuelve cuántos se sincronizaron y si hace
 * falta iniciar sesión. Se usa en la pantalla sin conexión y en el panel (al volver internet).
 */
export async function sincronizarPendientesSinConexion(
  negocio: string
): Promise<{ sincronizados: number; pendientes: number; requiereSesion: boolean }> {
  if (sincronizandoAhora || (typeof navigator !== "undefined" && !navigator.onLine)) {
    const resto = await listarRegistrosSinConexion(negocio);
    return { sincronizados: 0, pendientes: resto.length, requiereSesion: false };
  }
  sincronizandoAhora = true;
  let sincronizados = 0;
  let requiereSesion = false;
  try {
    const lista = await listarRegistrosSinConexion(negocio);
    for (const r of lista) {
      if (typeof navigator !== "undefined" && !navigator.onLine) break;
      const entrada = {
        uuid: r.uuid,
        negocio: r.negocio,
        monto: r.monto,
        metodoPago: r.metodoPago ?? null,
        nota: r.nota ?? null,
        fotoDataUrl: r.fotoDataUrl ?? null,
        capturadoEn: r.capturadoEn,
        responsableNombre: r.responsableNombre ?? null,
      };
      try {
        const res =
          r.tipo === "GASTO"
            ? await sincronizarGastoSinConexionAction(entrada)
            : await sincronizarVentaSinConexionAction(entrada);
        if (res.ok) {
          await eliminarRegistroSinConexion(r.uuid);
          sincronizados++;
        } else {
          if (res.requiereSesion) requiereSesion = true;
          await guardarRegistroSinConexion({
            ...r,
            estado: "ERROR",
            intentos: (r.intentos || 0) + 1,
            ultimoError: res.error,
          });
          if (res.requiereSesion) break;
        }
      } catch {
        // Se cortó la conexión a mitad: queda pendiente para el próximo intento
        break;
      }
    }
    const resto = await listarRegistrosSinConexion(negocio);
    return { sincronizados, pendientes: resto.length, requiereSesion };
  } finally {
    sincronizandoAhora = false;
  }
}

const estiloBotonGrande: React.CSSProperties = {
  width: "100%",
  padding: "16px",
  borderRadius: "14px",
  border: `1px solid ${BORDE}`,
  background: "#FFFFFF",
  color: TEXTO,
  fontSize: "1rem",
  fontWeight: 600,
  textAlign: "left",
  cursor: "pointer",
};

const estiloInput: React.CSSProperties = {
  width: "100%",
  padding: "12px",
  borderRadius: "10px",
  border: `1px solid ${BORDE}`,
  fontSize: "1rem",
  color: TEXTO,
  background: "#FFFFFF",
  boxSizing: "border-box",
};

function FormularioRegistro({
  tipo,
  sesion,
  negocio,
  onGuardado,
  onCancelar,
}: {
  tipo: TipoRegistroSinConexion;
  sesion: SesionSinConexion;
  negocio: string;
  onGuardado: () => void;
  onCancelar: () => void;
}) {
  const [foto, setFoto] = useState<string | null>(null);
  const [monto, setMonto] = useState("");
  const [metodo, setMetodo] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [procesandoFoto, setProcesandoFoto] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);
  const metodos = tipo === "GASTO" ? METODOS_PAGO_GASTO : METODOS_VENTA_SIN_CONEXION;

  return (
    <form
      onSubmit={async (ev) => {
        ev.preventDefault();
        const valor = Number(String(monto).replace(",", "."));
        if (!Number.isFinite(valor) || valor <= 0) {
          setError("Ingresa el valor (mayor a $0).");
          return;
        }
        const registro: RegistroSinConexion = {
          uuid: nuevoUuidSinConexion(),
          tipo,
          negocio,
          monto: Math.round(valor * 100) / 100,
          metodoPago: metodo || null,
          nota: nota.trim() || null,
          fotoDataUrl: foto,
          capturadoEn: new Date().toISOString(),
          responsableId: sesion.usuarioId,
          responsableNombre: sesion.nombre,
          estado: "PENDIENTE",
          intentos: 0,
        };
        try {
          await guardarRegistroSinConexion(registro);
          onGuardado();
        } catch (e: any) {
          setError(e?.message || "No se pudo guardar en el celular.");
        }
      }}
      style={{ display: "flex", flexDirection: "column", gap: "14px" }}
    >
      <h2 style={{ margin: 0, fontSize: "1.2rem", color: TEXTO }}>
        {tipo === "GASTO" ? "Registrar gasto" : "Registrar venta"}
      </h2>

      <div>
        <input
          ref={inputFoto}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: "none" }}
          onChange={async (e) => {
            const archivo = e.target.files?.[0];
            e.target.value = "";
            if (!archivo) return;
            setProcesandoFoto(true);
            try {
              setFoto(await comprimirFotoComprobante(archivo));
            } catch (err: any) {
              setError(err?.message || "No se pudo leer la foto.");
            } finally {
              setProcesandoFoto(false);
            }
          }}
        />
        {foto ? (
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <img src={foto} alt="Comprobante" style={{ width: "88px", height: "88px", objectFit: "cover", borderRadius: "10px", border: `1px solid ${BORDE}` }} />
            <button type="button" onClick={() => inputFoto.current?.click()} style={{ ...estiloBotonGrande, width: "auto", padding: "10px 14px", fontSize: "0.9rem" }}>
              Cambiar foto
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => inputFoto.current?.click()} style={{ ...estiloBotonGrande, textAlign: "center", borderStyle: "dashed" }}>
            {procesandoFoto ? "Procesando foto…" : "📷 Tomar foto del comprobante (opcional)"}
          </button>
        )}
        <p style={{ margin: "6px 0 0", fontSize: "0.8rem", color: SECUNDARIO }}>
          Con internet, Aria lee la foto y completa {tipo === "GASTO" ? "proveedor, categoría" : "cliente, tipo de arreglo"} y número de comprobante.
        </p>
      </div>

      <label style={{ fontSize: "0.9rem", color: SECUNDARIO, display: "flex", flexDirection: "column", gap: "6px" }}>
        Valor (USD) *
        <input
          required
          inputMode="decimal"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
          placeholder="0.00"
          style={{ ...estiloInput, fontSize: "1.3rem", fontWeight: 700 }}
        />
      </label>

      <label style={{ fontSize: "0.9rem", color: SECUNDARIO, display: "flex", flexDirection: "column", gap: "6px" }}>
        Medio de pago (opcional)
        <select value={metodo} onChange={(e) => setMetodo(e.target.value)} style={estiloInput}>
          <option value="">{foto ? "Que lo detecte Aria con la foto" : "Sin indicar"}</option>
          {metodos.map((m) => (
            <option key={m.codigo} value={m.codigo}>
              {m.etiqueta}
            </option>
          ))}
        </select>
      </label>

      <label style={{ fontSize: "0.9rem", color: SECUNDARIO, display: "flex", flexDirection: "column", gap: "6px" }}>
        Nota (opcional)
        <input value={nota} onChange={(e) => setNota(e.target.value)} placeholder={tipo === "GASTO" ? "Ej: Taxi a mercado de flores" : "Ej: Ramo de rosas en local"} style={estiloInput} />
      </label>

      <p style={{ margin: 0, fontSize: "0.85rem", color: SECUNDARIO }}>
        Responsable: <strong style={{ color: TEXTO }}>{sesion.nombre}</strong> · la hora se guarda sola.
      </p>

      {error && <p role="alert" style={{ margin: 0, color: "#A12A2A", fontSize: "0.9rem" }}>{error}</p>}

      <div style={{ display: "flex", gap: "10px" }}>
        <button type="submit" disabled={procesandoFoto} style={{ ...estiloBotonGrande, background: VERDE, color: "#FFFFFF", textAlign: "center", border: "none" }}>
          Guardar
        </button>
        <button type="button" onClick={onCancelar} style={{ ...estiloBotonGrande, width: "auto", textAlign: "center" }}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function PanelSinConexion({ negocio = "tinkay" }: { negocio?: string }) {
  const [sesion, setSesion] = useState<SesionSinConexion | null>(null);
  const [cargado, setCargado] = useState(false);
  const [enLinea, setEnLinea] = useState(true);
  const [formulario, setFormulario] = useState<TipoRegistroSinConexion | null>(null);
  const [pendientes, setPendientes] = useState<RegistroSinConexion[]>([]);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [sincronizando, setSincronizando] = useState(false);

  const refrescar = useCallback(async () => {
    setPendientes(await listarRegistrosSinConexion(negocio));
  }, [negocio]);

  const sincronizar = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setSincronizando(true);
    const res = await sincronizarPendientesSinConexion(negocio);
    setSincronizando(false);
    await refrescar();
    if (res.requiereSesion) setMensaje("Para subir los registros, inicia sesión en el panel.");
    else if (res.sincronizados > 0)
      setMensaje(`✅ ${res.sincronizados} registro${res.sincronizados === 1 ? "" : "s"} subido${res.sincronizados === 1 ? "" : "s"} al sistema.`);
  }, [negocio, refrescar]);

  useEffect(() => {
    setSesion(leerSesionSinConexion());
    setEnLinea(typeof navigator === "undefined" ? true : navigator.onLine);
    setCargado(true);
    void refrescar();
    const alConectar = () => {
      setEnLinea(true);
      void sincronizar();
    };
    const alDesconectar = () => setEnLinea(false);
    const alCambiar = () => void refrescar();
    window.addEventListener("online", alConectar);
    window.addEventListener("offline", alDesconectar);
    window.addEventListener(EVENTO_CAMBIO_SIN_CONEXION, alCambiar);
    if (navigator.onLine) void sincronizar();
    return () => {
      window.removeEventListener("online", alConectar);
      window.removeEventListener("offline", alDesconectar);
      window.removeEventListener(EVENTO_CAMBIO_SIN_CONEXION, alCambiar);
    };
  }, [refrescar, sincronizar]);

  // Mientras haya pendientes, pedir al navegador que no borre estos datos por falta de espacio
  useEffect(() => {
    if (pendientes.length > 0 && typeof navigator !== "undefined" && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => false);
    }
  }, [pendientes.length]);

  // Pantalla de arranque: es lo primero que se ve (incluso antes de cargar el código), así
  // el usuario sabe qué está pasando en lugar de quedarse en el logo.
  if (!cargado) {
    return (
      <main
        role="status"
        aria-live="polite"
        style={{
          minHeight: "100vh",
          background: "#FAF7F2",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "14px",
          padding: "24px",
          boxSizing: "border-box",
          textAlign: "center",
        }}
      >
        <style>{`@keyframes eco-giro-sin-conexion{to{transform:rotate(360deg)}}`}</style>
        <img src="/img/logo/tinkay-logo.png?v=2" alt="Tinkay" style={{ height: "34px", width: "auto" }} />
        <span
          aria-hidden="true"
          style={{
            width: "28px",
            height: "28px",
            borderRadius: "50%",
            border: `3px solid ${BORDE}`,
            borderTopColor: VERDE,
            animation: "eco-giro-sin-conexion 0.9s linear infinite",
          }}
        />
        <strong style={{ color: TEXTO, fontSize: "1rem" }}>Abriendo el modo sin conexión…</strong>
        <span style={{ color: SECUNDARIO, fontSize: "0.88rem", maxWidth: "320px" }}>
          Comprobando la conexión y los registros guardados en este celular.
        </span>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: "#FAF7F2", padding: "18px 16px 40px", boxSizing: "border-box" }}>
      <div style={{ maxWidth: "520px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "16px" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
          <img src="/img/logo/tinkay-logo.png?v=2" alt="Tinkay" style={{ height: "28px", width: "auto" }} />
          <span
            style={{
              fontSize: "0.8rem",
              fontWeight: 700,
              padding: "5px 10px",
              borderRadius: "999px",
              background: enLinea ? "#EAF6EE" : "#FFF4E5",
              color: enLinea ? "#1F6B3A" : "#8A4B00",
            }}
          >
            {enLinea ? "● En línea" : "● Sin conexión"}
          </span>
        </header>

        {!enLinea && (
          <p style={{ margin: 0, padding: "12px", borderRadius: "12px", background: "#FFF4E5", color: "#5C3A00", fontSize: "0.9rem" }}>
            📴 Estás sin conexión. Puedes registrar gastos y ventas: se guardan en este celular y se suben solos cuando vuelva internet.
          </p>
        )}

        {mensaje && (
          <p style={{ margin: 0, padding: "10px 12px", borderRadius: "10px", background: "#FFFFFF", border: `1px solid ${BORDE}`, color: TEXTO, fontSize: "0.9rem" }}>
            {mensaje}
          </p>
        )}

        {cargado && !sesion ? (
          <p style={{ margin: 0, color: TEXTO }}>
            Para usar el modo sin conexión, abre una vez el panel con internet en este celular
            {enLinea ? (
              <>
                : <a href="/panel" style={{ color: VERDE, fontWeight: 700 }}>ir al panel</a>.
              </>
            ) : (
              "."
            )}
          </p>
        ) : sesion && formulario ? (
          <div style={{ background: "#FFFFFF", borderRadius: "16px", border: `1px solid ${BORDE}`, padding: "16px" }}>
            <FormularioRegistro
              tipo={formulario}
              sesion={sesion}
              negocio={negocio}
              onCancelar={() => setFormulario(null)}
              onGuardado={() => {
                setFormulario(null);
                setMensaje(
                  navigator.onLine
                    ? "Guardado. Subiendo al sistema…"
                    : "Guardado en el celular. Se subirá solo cuando vuelva la conexión."
                );
                void refrescar();
                if (navigator.onLine) void sincronizar();
              }}
            />
          </div>
        ) : sesion ? (
          <>
            <p style={{ margin: 0, color: SECUNDARIO, fontSize: "0.9rem" }}>
              Hola, <strong style={{ color: TEXTO }}>{sesion.nombre}</strong>. ¿Qué quieres registrar?
            </p>
            {sesion.puedeGastos && (
              <button type="button" style={estiloBotonGrande} onClick={() => setFormulario("GASTO")}>
                🧾 Registrar gasto
              </button>
            )}
            {sesion.puedeVentas && (
              <button type="button" style={estiloBotonGrande} onClick={() => setFormulario("VENTA")}>
                💵 Registrar venta (ingreso)
              </button>
            )}
            {sesion.puedeEntregas && (
              <a href="/panel/entregas" style={{ ...estiloBotonGrande, display: "block", textDecoration: "none", boxSizing: "border-box" }}>
                🕊️ Reportar entrega exequial
                {!enLinea && <span style={{ display: "block", fontSize: "0.8rem", fontWeight: 400, color: SECUNDARIO }}>Pronto también sin conexión</span>}
              </a>
            )}
            {enLinea && (
              <a href="/panel" style={{ color: VERDE, fontWeight: 700, fontSize: "0.9rem" }}>
                ← Volver al panel
              </a>
            )}
          </>
        ) : null}

        {pendientes.length > 0 && (
          <section style={{ background: "#FFFFFF", borderRadius: "16px", border: `1px solid ${BORDE}`, padding: "14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
              <strong style={{ color: TEXTO }}>
                {pendientes.length} por sincronizar
              </strong>
              {enLinea && (
                <button type="button" onClick={() => void sincronizar()} disabled={sincronizando} style={{ padding: "8px 12px", borderRadius: "8px", border: "none", background: VERDE, color: "#FFFFFF", fontWeight: 600 }}>
                  {sincronizando ? "Subiendo…" : "Subir ahora"}
                </button>
              )}
            </div>
            <p style={{ margin: "6px 0 10px", fontSize: "0.8rem", color: "#8A4B00" }}>
              No borres los datos del navegador ni desinstales la app hasta que se suban.
            </p>
            {pendientes.map((r) => {
              const { fecha, hora } = fechaHoraEcuadorSinConexion(r.capturadoEn);
              return (
                <div key={r.uuid} style={{ display: "flex", gap: "10px", alignItems: "center", padding: "8px 0", borderTop: `1px solid ${BORDE}` }}>
                  {r.fotoDataUrl ? (
                    <img src={r.fotoDataUrl} alt="" style={{ width: "44px", height: "44px", objectFit: "cover", borderRadius: "8px" }} />
                  ) : (
                    <span style={{ width: "44px", height: "44px", borderRadius: "8px", background: "#F1EFEB", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                      {r.tipo === "GASTO" ? "🧾" : "💵"}
                    </span>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: TEXTO }}>
                      {r.tipo === "GASTO" ? "Gasto" : "Venta"} · ${r.monto.toFixed(2)}
                    </div>
                    <div style={{ fontSize: "0.8rem", color: SECUNDARIO }}>
                      {fecha} {hora}
                      {r.nota ? ` · ${r.nota}` : ""}
                    </div>
                    {r.estado === "ERROR" && r.ultimoError && (
                      <div style={{ fontSize: "0.78rem", color: "#A12A2A" }}>{r.ultimoError}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Quitar este registro"
                    onClick={async () => {
                      if (window.confirm("¿Quitar este registro? No se subirá al sistema.")) {
                        await eliminarRegistroSinConexion(r.uuid);
                        void refrescar();
                      }
                    }}
                    style={{ border: "none", background: "none", color: SECUNDARIO, fontSize: "1.1rem", cursor: "pointer" }}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}
