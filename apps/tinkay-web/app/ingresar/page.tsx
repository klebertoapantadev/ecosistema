import type { Metadata } from "next";
import Link from "next/link";
import { FormularioIngreso } from "@eco/identidad";

export const metadata: Metadata = { title: "Ingresar — tinkay" };

interface PageProps {
  searchParams: Promise<{ destino?: string; next?: string }>;
}

export default async function PaginaIngreso({ searchParams }: PageProps) {
  const params = await searchParams;
  const destino = params.destino || params.next || "";

  return (
    <div className="pagina-auth">
      <Link href="/" className="logo-auth" aria-label="Tinkay, ir a la tienda">
        <img src="/img/logo/tinkay-logo.png?v=2" alt="Tinkay" className="logo-auth-imagen" />
      </Link>
      <h1>Ingresa a tu cuenta</h1>
      <FormularioIngreso negocio="tinkay" destino={destino} />
      <p className="enlace-auth">
        ¿No tienes cuenta? <Link href={`/registro${destino ? `?destino=${encodeURIComponent(destino)}` : ""}`}>Regístrate</Link>
      </p>
    </div>
  );
}
