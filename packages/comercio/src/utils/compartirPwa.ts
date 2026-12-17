/**
 * Utilidades cliente para recibir, consultar y consumir archivos compartidos
 * hacia la PWA mediante Web Share Target API y Cache Storage.
 */

export const CACHE_COMPARTIR_PWA = "eco-share-target-v1";
export const CLAVE_ARCHIVO_COMPARTIDO_PWA = "/__share-target/archivo";
export const CLAVE_META_COMPARTIDO_PWA = "/__share-target/meta";

export interface MetaArchivoCompartidoPwa {
  tieneArchivo: boolean;
  nombre: string;
  tipo: string;
  tamano: number;
  titulo: string;
  texto: string;
  enlace: string;
  recibidoEn: string;
}

export interface ArchivoCompartidoPwa {
  archivo: File | null;
  meta: MetaArchivoCompartidoPwa | null;
}

function crearFileDesdeBlob(blob: Blob, nombreSugerido: string, tipoSugerido: string): File {
  const nombreLimpio = nombreSugerido.trim() || "comprobante.jpg";
  const tipoLimpio = blob.type || tipoSugerido || "image/jpeg";
  return new File([blob], nombreLimpio, {
    type: tipoLimpio,
    lastModified: Date.now(),
  });
}

/** Lee la foto y los metadatos pendientes compartidos a la PWA sin eliminarlos del caché. */
export async function leerArchivoCompartidoPwa(): Promise<ArchivoCompartidoPwa> {
  if (typeof window === "undefined" || !("caches" in window)) {
    return { archivo: null, meta: null };
  }

  const cache = await window.caches.open(CACHE_COMPARTIR_PWA);

  let meta: MetaArchivoCompartidoPwa | null = null;
  const resMeta = await cache.match(CLAVE_META_COMPARTIDO_PWA);
  if (resMeta) {
    try {
      const parsed = (await resMeta.json()) as Partial<MetaArchivoCompartidoPwa>;
      if (parsed && typeof parsed === "object") {
        meta = {
          tieneArchivo: Boolean(parsed.tieneArchivo),
          nombre: String(parsed.nombre || "comprobante.jpg"),
          tipo: String(parsed.tipo || "image/jpeg"),
          tamano: Number(parsed.tamano || 0),
          titulo: String(parsed.titulo || ""),
          texto: String(parsed.texto || ""),
          enlace: String(parsed.enlace || ""),
          recibidoEn: String(parsed.recibidoEn || ""),
        };
      }
    } catch {
      meta = null;
    }
  }

  let archivo: File | null = null;
  const resArchivo = await cache.match(CLAVE_ARCHIVO_COMPARTIDO_PWA);
  if (resArchivo) {
    const blob = await resArchivo.blob();
    if (blob.size > 0) {
      const headerNombre = resArchivo.headers.get("X-Share-Filename");
      let nombreDecodificado = meta?.nombre || "comprobante.jpg";
      if (headerNombre) {
        try {
          nombreDecodificado = decodeURIComponent(headerNombre);
        } catch {
          nombreDecodificado = headerNombre;
        }
      }
      archivo = crearFileDesdeBlob(blob, nombreDecodificado, meta?.tipo || "image/jpeg");
    }
  }

  return { archivo, meta };
}

/** Elimina el archivo compartido y su metadata temporal del Cache Storage. */
export async function limpiarArchivoCompartidoPwa(): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window)) return;
  const cache = await window.caches.open(CACHE_COMPARTIR_PWA);
  await Promise.all([
    cache.delete(CLAVE_ARCHIVO_COMPARTIDO_PWA),
    cache.delete(CLAVE_META_COMPARTIDO_PWA),
  ]);
}

/** Lee el archivo compartido pendiente y lo limpia para evitar procesamientos duplicados. */
export async function consumirArchivoCompartidoPwa(): Promise<ArchivoCompartidoPwa> {
  const resultado = await leerArchivoCompartidoPwa();
  await limpiarArchivoCompartidoPwa();
  return resultado;
}

/** Guarda manualmente un archivo seleccionado en Cache Storage para continuar al módulo destino. */
export async function guardarArchivoCompartidoPwa(
  archivo: File,
  metaExtra?: { titulo?: string; texto?: string; enlace?: string }
): Promise<MetaArchivoCompartidoPwa> {
  const nombre = archivo.name || "comprobante.jpg";
  const tipo = archivo.type || "image/jpeg";
  const meta: MetaArchivoCompartidoPwa = {
    tieneArchivo: true,
    nombre,
    tipo,
    tamano: archivo.size,
    titulo: String(metaExtra?.titulo || ""),
    texto: String(metaExtra?.texto || ""),
    enlace: String(metaExtra?.enlace || ""),
    recibidoEn: new Date().toISOString(),
  };

  if (typeof window === "undefined" || !("caches" in window)) {
    return meta;
  }

  const cache = await window.caches.open(CACHE_COMPARTIR_PWA);
  await Promise.all([
    cache.put(
      CLAVE_ARCHIVO_COMPARTIDO_PWA,
      new Response(archivo, {
        headers: {
          "Content-Type": tipo,
          "X-Share-Filename": encodeURIComponent(nombre),
        },
      })
    ),
    cache.put(
      CLAVE_META_COMPARTIDO_PWA,
      new Response(JSON.stringify(meta), {
        headers: {
          "Content-Type": "application/json",
        },
      })
    ),
  ]);

  return meta;
}
