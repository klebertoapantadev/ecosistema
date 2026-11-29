import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Enlace de acceso expirado",
  robots: { index: false, follow: false },
};

const PORTALES = [
  {
    nombre: "Tinkay — Flores y Eventos",
    descripcion: "Volver a tu panel o tienda en www.tinkay.net",
    href: "https://www.tinkay.net/panel",
    fondo: "#1B2E22",
    texto: "#FAF7F2",
  },
  {
    nombre: "Tranqi — Asesoría Legal",
    descripcion: "Volver a tu panel en www.tranqi24.com",
    href: "https://www.tranqi24.com/panel",
    fondo: "#5000BA",
    texto: "#FFFFFF",
  },
  {
    nombre: "FastFix Home",
    descripcion: "Volver al portal de FastFix Home",
    href: "https://fastfix-web.vercel.app/panel",
    fondo: "#0F172A",
    texto: "#FFFFFF",
  },
  {
    nombre: "Margaritas Floristería",
    descripcion: "Volver al portal de Margaritas Floristería",
    href: "https://margaritas-web.vercel.app/panel",
    fondo: "#831843",
    texto: "#FFFFFF",
  },
];

export default function PaginaSesionExpiradaOAuth() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        background: "#F8FAFC",
        color: "#0F172A",
        fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      <section
        style={{
          width: "min(460px, 100%)",
          background: "#FFFFFF",
          border: "1px solid #E2E8F0",
          borderRadius: "18px",
          padding: "28px 24px",
          boxShadow: "0 12px 30px rgba(15, 23, 42, 0.08)",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignSelf: "flex-start",
            padding: "4px 10px",
            borderRadius: "999px",
            background: "#FEF3C7",
            color: "#92400E",
            fontSize: "0.75rem",
            fontWeight: 700,
          }}
        >
          Inicio de sesión con Google ya utilizado
        </div>

        <h1 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 800, lineHeight: 1.25 }}>
          Ese enlace de Google expiró o ya fue usado
        </h1>

        <p style={{ margin: 0, fontSize: "0.92rem", lineHeight: 1.55, color: "#475569" }}>
          Esto ocurre normalmente al pulsar «Atrás» en el celular justo después de iniciar sesión con
          Google. Tu sesión puede seguir activa; selecciona tu aplicación para volver directamente:
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
          {PORTALES.map((portal) => (
            <a
              key={portal.href}
              href={portal.href}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "2px",
                padding: "13px 16px",
                borderRadius: "12px",
                background: portal.fondo,
                color: portal.texto,
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "0.95rem",
              }}
            >
              <span>{portal.nombre}</span>
              <span style={{ fontSize: "0.78rem", fontWeight: 500, opacity: 0.88 }}>
                {portal.descripcion}
              </span>
            </a>
          ))}
        </div>
      </section>
    </main>
  );
}
