"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { iniciarSesion } from "../acciones";
import { crearClienteNavegador } from "@eco/supabase";
import { IconoGoogle } from "./IconoGoogle";
import { claveNegocioCanonica } from "../negocio";

interface FormularioIngresoProps {
  negocio: string;
  intencion?: string;
  destino?: string;
}

export function FormularioIngreso({ negocio, intencion = "", destino = "" }: FormularioIngresoProps) {
  const router = useRouter();
  // Tinkay no usa el violeta de Tranqi (ver gobernanza/productos/tinkay/sistema-visual.md §1);
  // mismo verde botánico que FormularioBienvenida.
  const esTinkay = claveNegocioCanonica(negocio) === "tinkay";
  const fondoBotonPrimario = esTinkay
    ? "linear-gradient(135deg, #1B2E22 0%, #2D4A37 100%)"
    : "linear-gradient(135deg, #5000BA 0%, #3B0088 100%)";
  const sombraBotonPrimario = esTinkay
    ? "0 4px 14px rgba(27, 46, 34, 0.28)"
    : "0 4px 14px rgba(80, 0, 186, 0.3)";
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const esAbogado = intencion === "abogado" || destino.includes("solicitud-socio");
  const destinoTarget = destino || (esAbogado ? "/panel/solicitud-socio" : "/panel");

  useEffect(() => {
    if (intencion) {
      document.cookie = `tranqi_intencion=${intencion}; path=/; max-age=86400`;
    }
    if (destinoTarget) {
      document.cookie = `tranqi_destino=${encodeURIComponent(destinoTarget)}; path=/; max-age=86400`;
    }
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const hp = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const errUrl =
        sp.get("error_description") ||
        sp.get("error") ||
        hp.get("error_description") ||
        hp.get("error");
      if (errUrl) {
        setError(errUrl);
      }
    }
  }, [intencion, destinoTarget]);

  async function alEnviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    const resultado = await iniciarSesion({ correo, contrasena }, negocio);
    setCargando(false);
    if (!resultado.ok) {
      setError(resultado.error);
      return;
    }

    if (esAbogado) {
      document.cookie = `tranqi_modo_rol=abogado; path=/; max-age=86400`;
      document.cookie = `tranqi_rol_favorito=abogado; path=/; max-age=86400`;
    }

    router.push(destinoTarget);
    router.refresh();
  }

  async function conGoogle() {
    setCargando(true);
    const supabase = crearClienteNavegador();

    if (esAbogado) {
      document.cookie = `tranqi_intencion=abogado; path=/; max-age=86400`;
      document.cookie = `tranqi_destino=/panel/solicitud-socio; path=/; max-age=86400`;
      document.cookie = `tranqi_modo_rol=abogado; path=/; max-age=86400`;
      document.cookie = `tranqi_rol_favorito=abogado; path=/; max-age=86400`;
    }

    document.cookie = `tranqi_destino=${encodeURIComponent(destinoTarget)}; path=/; max-age=86400`;
    const urlCallback = `${window.location.origin}/auth/callback`;

    const { data: oauthData, error: errorGoogle } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: urlCallback,
        skipBrowserRedirect: true,
      },
    });
    if (errorGoogle || !oauthData?.url) {
      setError(errorGoogle?.message ?? "No se pudo iniciar el acceso con Google.");
      setCargando(false);
      return;
    }
    // Usar replace() evita apilar /ingresar -> OAuth duplicado al pulsar «Atrás» en móvil/PWA
    window.location.replace(oauthData.url);
  }

  return (
    <div className="tarjeta-auth">
      {esAbogado && (
        <div style={{ marginBottom: "16px", padding: "12px", borderRadius: "10px", background: "rgba(80,0,186,0.08)", border: "1px solid rgba(80,0,186,0.2)", textAlign: "center" }}>
          <span style={{ fontSize: "0.78rem", fontWeight: 800, color: "var(--ct-5000ba, #5000BA)", textTransform: "uppercase", letterSpacing: "0.05em", display: "block" }}>
            Acceso a Equipo Jurídico — Abogados
          </span>
          <strong style={{ fontSize: "0.88rem", color: "var(--ct-111111, #111111)", display: "block", marginTop: "4px" }}>
            Formulario de Registro de Socio
          </strong>
        </div>
      )}

      <button type="button" className="btn-google" onClick={conGoogle} disabled={cargando}>
        <IconoGoogle />
        Continuar con Google
      </button>
      <p className="aviso-terminos">
        Al continuar, aceptas los{" "}
        <a href="/terminos" target="_blank" rel="noopener">
          Términos de Servicio
        </a>
        .
      </p>
      <div className="separador">o con correo</div>
      <form onSubmit={alEnviar} className="form-auth">
        <input
          value={correo}
          onChange={(e) => setCorreo(e.target.value)}
          type="email"
          placeholder="Correo electrónico"
          autoComplete="email"
          required
        />
        <input
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          type="password"
          placeholder="Contraseña"
          autoComplete="current-password"
          required
        />
        <p className="enlace-auth">
          <Link href="/recuperar">¿Olvidaste tu contraseña?</Link>
        </p>
        {error && (
          <p className="error-auth" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          className="btn-auth btn-primario"
          disabled={cargando}
          style={{
            width: "100%",
            padding: "14px 20px",
            background: fondoBotonPrimario,
            color: "#ffffff",
            border: "none",
            borderRadius: "10px",
            fontWeight: 700,
            fontSize: "0.95rem",
            cursor: cargando ? "not-allowed" : "pointer",
            boxShadow: sombraBotonPrimario,
            transition: "all 0.2s ease",
            marginTop: "12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
          }}
        >
          {cargando ? "Ingresando..." : "Ingresar"}
        </button>
      </form>
    </div>
  );
}
