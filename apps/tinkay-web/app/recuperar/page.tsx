import type { Metadata } from "next";
import Link from "next/link";
import { FormularioRecuperacion } from "@eco/identidad";

export const metadata: Metadata = { title: "Recuperar contraseña — tinkay" };

export default function PaginaRecuperar() {
  return (
    <div className="pagina-auth">
      <Link href="/" className="logo-auth" aria-label="Tinkay, ir a la tienda">
        <img src="/img/logo/tinkay-logo.png?v=2" alt="Tinkay" className="logo-auth-imagen" />
      </Link>
      <h1>Recupera tu contraseña</h1>
      <FormularioRecuperacion negocio="tinkay" />
      <p className="enlace-auth">
        <Link href="/ingresar">Volver a ingresar</Link>
      </p>
    </div>
  );
}
