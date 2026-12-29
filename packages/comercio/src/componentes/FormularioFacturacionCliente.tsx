"use client";

// Formulario público para que el cliente deje sus datos de facturación (/factura/[token]).
// Estilos en línea (AGENTS.md regla 17).

import React, { useState } from "react";
import { guardarDatosFacturacionClienteAction, type FormularioFacturacionPublico } from "../acciones-facturacion-cliente";
import {
  detectarTipoIdentificacion,
  validarDatosFacturacionCliente,
  type CampoDatosFacturacion,
  type DatosFacturacionCliente,
} from "../facturacion-cliente";

const VERDE = "#2D4734";
const DORADO = "#8F6A2E";
const TEXTO = "#221E1B";
const SECUNDARIO = "#57524C";
const BORDE = "#D5CFC4";
const ROJO = "#A12A2A";

const estiloInput = (conError: boolean): React.CSSProperties => ({
  width: "100%",
  boxSizing: "border-box",
  marginTop: "6px",
  padding: "12px 14px",
  borderRadius: "10px",
  border: `1.5px solid ${conError ? ROJO : BORDE}`,
  background: "#FFFFFF",
  color: TEXTO,
  fontSize: "1rem",
  fontFamily: "inherit",
  outline: "none",
});

function Campo(props: {
  id: CampoDatosFacturacion;
  etiqueta: string;
  ayuda?: string;
  valor: string;
  error?: string;
  tipo?: string;
  modoTeclado?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autocompletar?: string;
  onCambio: (v: string) => void;
}) {
  return (
    <label htmlFor={`fac-${props.id}`} style={{ display: "block", fontSize: "0.88rem", fontWeight: 600, color: TEXTO }}>
      {props.etiqueta}
      {props.ayuda ? (
        <span style={{ display: "block", fontWeight: 400, fontSize: "0.78rem", color: SECUNDARIO, marginTop: "2px" }}>
          {props.ayuda}
        </span>
      ) : null}
      <input
        id={`fac-${props.id}`}
        type={props.tipo || "text"}
        inputMode={props.modoTeclado}
        autoComplete={props.autocompletar}
        value={props.valor}
        onChange={(e) => props.onCambio(e.target.value)}
        aria-invalid={Boolean(props.error)}
        aria-describedby={props.error ? `fac-${props.id}-error` : undefined}
        style={estiloInput(Boolean(props.error))}
      />
      {props.error ? (
        <span id={`fac-${props.id}-error`} role="alert" style={{ display: "block", marginTop: "4px", fontSize: "0.78rem", color: ROJO, fontWeight: 500 }}>
          {props.error}
        </span>
      ) : null}
    </label>
  );
}

export function FormularioFacturacionCliente({
  token,
  formulario,
}: {
  token: string;
  formulario: FormularioFacturacionPublico;
}) {
  const [datos, setDatos] = useState<DatosFacturacionCliente>(formulario.datos);
  const [errores, setErrores] = useState<Partial<Record<CampoDatosFacturacion, string>>>({});
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [listo, setListo] = useState<{ whatsappUrl: string | null } | null>(null);

  const cambiar = (campo: CampoDatosFacturacion) => (valor: string) => {
    setDatos((prev) => ({
      ...prev,
      [campo]: valor,
      ...(campo === "identificacion" ? { tipoIdentificacion: detectarTipoIdentificacion(valor) } : {}),
    }));
    if (errores[campo]) setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorGeneral(null);
    const errs = validarDatosFacturacionCliente(datos);
    if (Object.keys(errs).length > 0) {
      setErrores(errs);
      return;
    }
    setEnviando(true);
    try {
      const res = await guardarDatosFacturacionClienteAction(token, datos);
      if (res.ok) {
        setListo({ whatsappUrl: res.whatsappUrl });
      } else {
        setErrores(res.errores ?? {});
        setErrorGeneral(res.error);
      }
    } catch {
      setErrorGeneral("No pudimos guardar sus datos. Intente de nuevo en unos minutos.");
    } finally {
      setEnviando(false);
    }
  };

  const tipoTexto =
    datos.tipoIdentificacion === "ruc" ? "RUC" : datos.tipoIdentificacion === "pasaporte" ? "Pasaporte" : "Cédula";

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#FAF6EE",
        padding: "28px 16px 48px",
        fontFamily: "'Inter', system-ui, sans-serif",
        color: TEXTO,
      }}
    >
      <div style={{ maxWidth: "520px", margin: "0 auto" }}>
        <p style={{ margin: 0, fontSize: "0.8rem", fontWeight: 700, letterSpacing: "0.08em", color: DORADO, textTransform: "uppercase" }}>
          Tinkay Floristería
        </p>
        <h1 style={{ margin: "6px 0 4px", fontSize: "1.55rem", lineHeight: 1.25, color: VERDE }}>Datos para su factura</h1>
        <p style={{ margin: "0 0 18px", fontSize: "0.92rem", color: SECUNDARIO, lineHeight: 1.5 }}>
          Complete estos datos y emitimos su factura electrónica. Se la enviamos a su correo.
        </p>

        {formulario.codigoPedido || formulario.producto || formulario.total ? (
          <section
            aria-label="Resumen del pedido"
            style={{
              background: "#FFFFFF",
              border: `1px solid ${BORDE}`,
              borderRadius: "12px",
              padding: "12px 14px",
              marginBottom: "18px",
              fontSize: "0.88rem",
              lineHeight: 1.5,
            }}
          >
            {formulario.codigoPedido ? (
              <div>
                <span style={{ color: SECUNDARIO }}>Pedido </span>
                <strong>{formulario.codigoPedido}</strong>
              </div>
            ) : null}
            {formulario.producto ? <div style={{ color: SECUNDARIO }}>{formulario.producto}</div> : null}
            {formulario.total ? (
              <div>
                <span style={{ color: SECUNDARIO }}>Total: </span>
                <strong>${formulario.total.toFixed(2)}</strong>
              </div>
            ) : null}
          </section>
        ) : null}

        {listo ? (
          <section
            role="status"
            style={{
              background: "#EAF6EE",
              border: "1px solid #B7DFC3",
              borderRadius: "14px",
              padding: "20px 18px",
              textAlign: "center",
            }}
          >
            <div aria-hidden="true" style={{ fontSize: "2rem" }}>🧾</div>
            <h2 style={{ margin: "6px 0", fontSize: "1.15rem", color: VERDE }}>¡Gracias! Recibimos sus datos</h2>
            <p style={{ margin: "0 0 14px", fontSize: "0.9rem", color: SECUNDARIO, lineHeight: 1.5 }}>
              Emitiremos su factura a nombre de <strong>{datos.razonSocial}</strong> y la enviaremos a{" "}
              <strong>{datos.correo}</strong>.
            </p>
            {listo.whatsappUrl ? (
              <a
                href={listo.whatsappUrl}
                style={{
                  display: "inline-block",
                  padding: "12px 20px",
                  borderRadius: "999px",
                  background: "#1F8F4E",
                  color: "#FFFFFF",
                  textDecoration: "none",
                  fontWeight: 700,
                  fontSize: "0.95rem",
                }}
              >
                Volver a WhatsApp
              </a>
            ) : null}
          </section>
        ) : (
          <form onSubmit={enviar} noValidate style={{ display: "grid", gap: "16px" }}>
            {formulario.enviadoEn ? (
              <p style={{ margin: 0, fontSize: "0.85rem", color: VERDE, background: "#EAF6EE", borderRadius: "10px", padding: "10px 12px" }}>
                Ya recibimos sus datos. Si necesita corregir algo, cámbielo y vuelva a enviar.
              </p>
            ) : null}
            <Campo
              id="razonSocial"
              etiqueta="Nombre o razón social"
              ayuda="Tal como debe salir en la factura."
              valor={datos.razonSocial}
              error={errores.razonSocial}
              autocompletar="name"
              onCambio={cambiar("razonSocial")}
            />
            <Campo
              id="identificacion"
              etiqueta={`Cédula o RUC${datos.identificacion ? ` · ${tipoTexto}` : ""}`}
              ayuda="Cédula: 10 dígitos. RUC: 13 dígitos. También puede escribir un pasaporte."
              valor={datos.identificacion}
              error={errores.identificacion}
              modoTeclado="text"
              onCambio={cambiar("identificacion")}
            />
            <Campo
              id="telefono"
              etiqueta="Teléfono"
              valor={datos.telefono}
              error={errores.telefono}
              tipo="tel"
              modoTeclado="tel"
              autocompletar="tel"
              onCambio={cambiar("telefono")}
            />
            <Campo
              id="correo"
              etiqueta="Correo electrónico"
              ayuda="Aquí le llegará la factura."
              valor={datos.correo}
              error={errores.correo}
              tipo="email"
              modoTeclado="email"
              autocompletar="email"
              onCambio={cambiar("correo")}
            />
            <Campo
              id="direccion"
              etiqueta="Dirección"
              valor={datos.direccion}
              error={errores.direccion}
              autocompletar="street-address"
              onCambio={cambiar("direccion")}
            />
            {errorGeneral ? (
              <p role="alert" style={{ margin: 0, color: ROJO, fontSize: "0.88rem", fontWeight: 600 }}>
                {errorGeneral}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={enviando}
              style={{
                padding: "14px 18px",
                borderRadius: "12px",
                border: "none",
                background: VERDE,
                color: "#FFFFFF",
                fontSize: "1rem",
                fontWeight: 700,
                fontFamily: "inherit",
                cursor: enviando ? "wait" : "pointer",
                opacity: enviando ? 0.75 : 1,
              }}
            >
              {enviando ? "Enviando…" : "Enviar datos para la factura"}
            </button>
            <p style={{ margin: 0, fontSize: "0.75rem", color: SECUNDARIO, lineHeight: 1.5 }}>
              Usamos estos datos solo para emitir su factura electrónica ante el SRI.
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
