// Service Worker PWA + Web Push Estilo WhatsApp para Tinkay (/panel, /panel/conversaciones, /panel/chat-equipo, /panel/entregas, /panel/taller)
const CACHE_NAME = "eco-portal-operaciones-v12";
// Pantalla «Sin conexión» (/sin-conexion) y sus archivos: se conserva entre versiones del SW
// para que el celular la tenga aunque se actualice la app sin internet.
const OFFLINE_CACHE = "eco-sin-conexion-v1";
const RUTA_SIN_CONEXION = "/sin-conexion";
let ultimaPreparacionSinConexion = 0;

// Descarga /sin-conexion y guarda la página con los archivos que necesita (JS, CSS, logo).
async function prepararSinConexion(forzar) {
  const ahora = Date.now();
  if (!forzar && ahora - ultimaPreparacionSinConexion < 30 * 60 * 1000) return;
  ultimaPreparacionSinConexion = ahora;
  const res = await fetch(RUTA_SIN_CONEXION, { credentials: "same-origin", cache: "no-store" });
  if (!res || !res.ok) return;
  const html = await res.clone().text();
  const cache = await caches.open(OFFLINE_CACHE);
  await cache.put(RUTA_SIN_CONEXION, res);
  const urls = new Set(["/img/logo/tinkay-logo.png?v=2", "/icons/tinkay-icon-192.png"]);
  const patron = /(?:src|href)="(\/_next\/static\/[^"]+)"/g;
  let m;
  while ((m = patron.exec(html)) !== null) urls.add(m[1].replace(/&amp;/g, "&"));
  await Promise.all(
    Array.from(urls).map(async (u) => {
      try {
        if (await cache.match(u)) return;
        const r = await fetch(u, { credentials: "same-origin" });
        if (r && r.ok) await cache.put(u, r);
      } catch (e) {
        // Se intenta de nuevo en la próxima preparación
      }
    })
  );
}
const SHARE_CACHE_NAME = "eco-share-target-v1";
const SHARE_FILE_KEY = "/__share-target/archivo";
const SHARE_META_KEY = "/__share-target/meta";
const RUTAS_PRECACHE = [
  "/icons/tinkay-icon-192.png",
  "/icons/tinkay-icon-512.png",
  "/icons/tinkay-icon-maskable-512.png",
  "/img/logo/tinkay-logo.png?v=2",
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then((cache) => cache.addAll(RUTAS_PRECACHE).catch(() => {})),
      prepararSinConexion(true).catch(() => {}),
    ])
  );
});

// El panel (con internet) pide dejar lista la pantalla «Sin conexión»
self.addEventListener("message", (event) => {
  const datos = event.data || {};
  if (datos.tipo === "PREPARAR_SIN_CONEXION") {
    event.waitUntil(prepararSinConexion(false).catch(() => {}));
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME && k !== SHARE_CACHE_NAME && k !== OFFLINE_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Recepción de Notificación Web Push en segundo plano (estilo WhatsApp + Pedidos)
self.addEventListener("push", (event) => {
  let datos = {
    title: "Tinkay · Nueva notificación",
    body: "Tienes una actualización pendiente en Tinkay.",
    url: "/panel",
    notId: null,
    negocio: "tinkay",
    tag: "tinkay-alerta",
    icon: "/icons/tinkay-icon-192.png",
    badge: "/icons/tinkay-icon-192.png",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        datos = {
          title: parsed.title || datos.title,
          body: parsed.body || datos.body,
          url: parsed.url || datos.url,
          notId: parsed.notId || null,
          negocio: parsed.negocio || datos.negocio,
          tag: parsed.tag || datos.tag,
          icon: parsed.icon || datos.icon,
          badge: parsed.badge || datos.badge,
        };
      }
    } catch {
      try {
        datos.body = event.data.text() || datos.body;
      } catch {
        // Ignorar payload no textual
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(datos.title, {
      body: datos.body,
      icon: datos.icon,
      badge: datos.badge,
      tag: datos.tag,
      renotify: true,
      vibrate: [160, 70, 160],
      data: {
        url: datos.url,
        notId: datos.notId,
        negocio: datos.negocio,
      },
    })
  );
});

// Al tocar la notificación en Android / iOS / Escritorio: abrir directamente el chat o pedido exacto.
// Si es de un chat de cliente, la notificación se quita de la campana (avisos de mensajes se borran,
// alertas quedan como eliminadas); si no, se marca como leída.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const dataNotif = (event.notification && event.notification.data) || {};
  const rutaRelativa = dataNotif.url || "/panel";
  const notId = dataNotif.notId || null;
  const negocio = dataNotif.negocio || "tinkay";
  const urlDestino = new URL(rutaRelativa, self.location.origin);
  const esConsolaChats = urlDestino.pathname.startsWith("/panel/conversaciones");
  const conversacionId = esConsolaChats ? urlDestino.searchParams.get("chat") : null;

  const promesas = [];

  if (notId || conversacionId) {
    promesas.push(
      fetch(
        `/api/notificaciones/usuario?negocio=${encodeURIComponent(negocio)}`,
        {
          method: "POST",
          credentials: "include",
          keepalive: true,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            conversacionId
              ? { negocio, not_id: notId || undefined, conversacion_id: conversacionId, accion: "abrir" }
              : { negocio, not_id: notId, accion: "aceptar" }
          ),
        }
      ).catch(() => undefined)
    );
  }

  promesas.push(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientes) => {
        const propios = clientes.filter((c) => {
          try {
            return new URL(c.url).origin === self.location.origin;
          } catch {
            return false;
          }
        });
        // Preferir la ventana que ya tiene la consola de chats, luego cualquier ventana del panel
        const rutaDe = (c) => {
          try {
            return new URL(c.url).pathname;
          } catch {
            return "";
          }
        };
        const cliente =
          propios.find((c) => rutaDe(c).startsWith("/panel/conversaciones")) ||
          propios.find((c) => rutaDe(c).startsWith("/panel")) ||
          propios[0];

        if (cliente) {
          cliente.postMessage({
            tipo: "ECO_ABRIR_RUTA_PUSH",
            url: rutaRelativa,
            notId,
          });
          // En la consola de chats el chat se abre con el mensaje de arriba, sin recargar.
          if (esConsolaChats && rutaDe(cliente).startsWith("/panel/conversaciones")) {
            return cliente.focus();
          }
          if ("navigate" in cliente && cliente.url !== urlDestino.href) {
            return cliente
              .navigate(urlDestino.href)
              .then((c) => (c ? c.focus() : cliente.focus()))
              .catch(() => cliente.focus());
          }
          return cliente.focus();
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(urlDestino.href);
        }
        return undefined;
      })
  );

  event.waitUntil(Promise.all(promesas));
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Web Share Target API: interceptar foto compartida desde la cámara o galería del celular
  if (req.method === "POST" && url.pathname === "/api/compartir-pwa") {
    event.respondWith(
      (async () => {
        try {
          const formData = await req.formData();
          let archivo = formData.get("archivo");
          if (!(archivo instanceof File) || archivo.size <= 0) {
            archivo = null;
            for (const valor of formData.values()) {
              if (valor instanceof File && valor.size > 0) {
                archivo = valor;
                break;
              }
            }
          }

          const cache = await caches.open(SHARE_CACHE_NAME);
          await Promise.all([
            cache.delete(SHARE_FILE_KEY),
            cache.delete(SHARE_META_KEY),
          ]);

          const nombreArchivo =
            archivo instanceof File && archivo.name ? archivo.name : "comprobante.jpg";
          const tipoArchivo =
            archivo instanceof File && archivo.type ? archivo.type : "image/jpeg";
          const meta = {
            tieneArchivo: Boolean(archivo instanceof File && archivo.size > 0),
            nombre: nombreArchivo,
            tipo: tipoArchivo,
            tamano: archivo instanceof File ? archivo.size : 0,
            titulo: String(formData.get("titulo") || ""),
            texto: String(formData.get("texto") || ""),
            enlace: String(formData.get("enlace") || ""),
            recibidoEn: new Date().toISOString(),
          };

          const promesasShare = [
            cache.put(
              SHARE_META_KEY,
              new Response(JSON.stringify(meta), {
                headers: { "Content-Type": "application/json" },
              })
            ),
          ];

          if (archivo instanceof File && archivo.size > 0) {
            promesasShare.push(
              cache.put(
                SHARE_FILE_KEY,
                new Response(archivo, {
                  headers: {
                    "Content-Type": tipoArchivo,
                    "X-Share-Filename": encodeURIComponent(nombreArchivo),
                  },
                })
              )
            );
          }

          await Promise.all(promesasShare);
          return Response.redirect("/panel/compartir?recibido=1", 303);
        } catch {
          return Response.redirect("/panel/compartir?recibido=error", 303);
        }
      })()
    );
    return;
  }

  if (req.method !== "GET") return;

  // Nunca cachear HTML de navegación (/panel depende del rol/sesión del usuario activo en el teléfono)
  // Sin internet, el panel abre la pantalla «Sin conexión» (registrar gastos y ventas)
  if (req.mode === "navigate") {
    if (url.pathname.startsWith("/panel") || url.pathname === RUTA_SIN_CONEXION) {
      event.respondWith(
        fetch(req).catch(async () => {
          const cache = await caches.open(OFFLINE_CACHE);
          const pagina = await cache.match(RUTA_SIN_CONEXION);
          return (
            pagina ||
            new Response(
              "<!doctype html><meta charset='utf-8'><meta name='viewport' content='width=device-width'><p style='font-family:sans-serif;padding:24px'>Sin conexión. Abre el panel con internet una vez para poder registrar sin conexión.</p>",
              { headers: { "Content-Type": "text/html; charset=utf-8" } }
            )
          );
        })
      );
    }
    return;
  }

  const esActivoEstatico =
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.endsWith(".jpg") ||
    url.pathname.endsWith(".png");

  if (!esActivoEstatico) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copia = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copia)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
