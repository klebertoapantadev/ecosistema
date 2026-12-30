import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/panel",
    name: "Tinkay — Portal y Operaciones",
    short_name: "Tinkay",
    description:
      "Aplicación única adaptable por rol: Clientes, Ventas, Taller Floral y Delivery con entregas georreferenciadas offline.",
    start_url: "/panel",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF7F2",
    theme_color: "#1B2E22",
    share_target: {
      action: "/api/compartir-pwa",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "titulo",
        text: "texto",
        url: "enlace",
        files: [
          {
            name: "archivo",
            accept: ["image/*", ".jpg", ".jpeg", ".png", ".webp", ".heic"],
          },
        ],
      },
    },
    shortcuts: [
      {
        name: "Sin conexión: gasto o venta",
        short_name: "Sin conexión",
        description: "Registrar gastos y ventas sin internet; se suben solos al volver la conexión",
        url: "/sin-conexion",
        icons: [{ src: "/icons/tinkay-icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Registrar Gasto",
        short_name: "Nuevo Gasto",
        description: "Registrar un gasto diario con foto de comprobante",
        url: "/panel/gastos?nuevo=1",
        icons: [{ src: "/icons/tinkay-icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Registrar Venta",
        short_name: "Nueva Venta",
        description: "Registrar una venta local o transferencia con foto",
        url: "/panel/ventas?nuevo=1",
        icons: [{ src: "/icons/tinkay-icon-192.png", sizes: "192x192", type: "image/png" }],
      },
      {
        name: "Chat Ventas",
        short_name: "Chat Ventas",
        description: "Abrir bandeja omnicanal de ventas",
        url: "/panel/conversaciones",
        icons: [{ src: "/icons/tinkay-icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
    icons: [
      {
        src: "/icons/tinkay-icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/tinkay-icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/tinkay-icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
