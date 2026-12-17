import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioRestablecer } from "@eco/identidad";

export const metadata: Metadata = { title: "Restablecer contraseña — tinkay" };

export default function PaginaRestablecer() {
  return (
    <div className="pagina-auth">
      <Link href="/" className="logo-auth" aria-label="Tinkay, ir a la tienda">
        <img src="/img/logo/tinkay-logo.png?v=2" alt="Tinkay" className="logo-auth-imagen" />
      </Link>
      <h1>Elige tu nueva contraseña</h1>
      <Suspense>
        <FormularioRestablecer />
      </Suspense>
    </div>
  );
}
