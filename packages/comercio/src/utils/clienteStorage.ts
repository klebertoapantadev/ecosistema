import { crearClienteNavegador } from "@eco/supabase/cliente";
import { normalizarIdentificadorNegocio } from "./negocio";
import { subirImagenCatalogoAction } from "../acciones";

/**
 * Optimiza y comprime una imagen en el navegador mediante HTML5 Canvas antes de transferirla.
 * - Archivos vectoriales (SVG) o animados (GIF) se mantienen idénticos para no romperlos.
 * - Archivos que ya pesen menos de 400 KB no se tocan.
 * - Fotos pesadas tomadas con smartphones o cámaras (2 MB a 15 MB) se redimensionan proporcionalmente
 *   a un ancho/alto máximo de 1920px y compresión 0.85, reduciendo el peso en ~85% sin pérdida visual perceptible.
 */
export async function optimizarImagenParaWeb(
  file: File,
  maxDimension = 1920,
  calidad = 0.85
): Promise<File | Blob> {
  if (typeof window === "undefined" || typeof Image === "undefined") {
    return file;
  }

  // Preservar SVG y GIF sin alterar
  if (file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }

  // Si ya es liviana (< 400 KB), subir directamente
  if (file.size < 400 * 1024) {
    return file;
  }

  const codificarEnCanvas = (
    img: HTMLImageElement,
    limitePx: number,
    tipoSalida: string,
    cal: number
  ): Promise<File | null> =>
    new Promise((res) => {
      let { width, height } = img;
      if (width > limitePx || height > limitePx) {
        if (width > height) {
          height = Math.round((height * limitePx) / width);
          width = limitePx;
        } else {
          width = Math.round((width * limitePx) / height);
          height = limitePx;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return res(null);
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return res(null);
          const mimeFinal = blob.type || tipoSalida;
          const ext =
            mimeFinal === "image/webp"
              ? "webp"
              : mimeFinal === "image/jpeg"
                ? "jpg"
                : mimeFinal === "image/png"
                  ? "png"
                  : file.name.split(".").pop() || "jpg";
          const nuevoNombre = file.name.replace(/\.[^/.]+$/, `.${ext}`);
          res(new File([blob], nuevoNombre, { type: mimeFinal, lastModified: Date.now() }));
        },
        tipoSalida,
        cal
      );
    });

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = async () => {
      URL.revokeObjectURL(objectUrl);
      const { width, height } = img;

      // Si las dimensiones son pequeñas y pesa menos de 1 MB, no redimensionar
      if (width <= maxDimension && height <= maxDimension && file.size < 1024 * 1024) {
        return resolve(file);
      }

      const tipoInicial =
        file.type === "image/png" && file.size > 1.5 * 1024 * 1024
          ? "image/webp"
          : file.type && ["image/jpeg", "image/png", "image/webp"].includes(file.type)
            ? file.type
            : "image/jpeg";

      let resultado = await codificarEnCanvas(img, maxDimension, tipoInicial, calidad);

      // Si todavía supera 4.5 MB (ej. foto de alta resolución o PNG denso), recomprimir a JPEG/WEBP
      const UMBRAL_RECOMPRESION = 4.5 * 1024 * 1024;
      if (!resultado || resultado.size > UMBRAL_RECOMPRESION) {
        const intentoWebp = await codificarEnCanvas(img, 1600, "image/webp", 0.8);
        if (intentoWebp && (!resultado || intentoWebp.size < resultado.size)) {
          resultado = intentoWebp;
        }
      }
      if (!resultado || resultado.size > UMBRAL_RECOMPRESION) {
        const intentoJpg = await codificarEnCanvas(img, 1400, "image/jpeg", 0.78);
        if (intentoJpg && (!resultado || intentoJpg.size < resultado.size)) {
          resultado = intentoJpg;
        }
      }

      if (resultado && resultado.size < file.size) {
        resolve(resultado);
      } else {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * Sube una imagen de catálogo con estrategia dual:
 * 1. Optimiza la imagen en el cliente (canvas) para máxima velocidad y reducir fotos > 5 MB.
 * 2. Intenta subida directa a Supabase Storage (bypassa límites de servidor de Next.js/Vercel).
 * 3. Si falla la subida directa (por RLS o conectividad), usa el Server Action con fallback.
 */
export async function subirImagenClienteOAccion(
  file: File,
  negocioRaw: string,
  carpeta = "portadas"
): Promise<{ ok: boolean; urlPublica?: string; error?: string; nombreArchivo?: string }> {
  try {
    // Límite razonable de entrada antes de comprimir en navegador (25 MB)
    const LIMITE_ENTRADA_25MB = 25 * 1024 * 1024;
    if (file.size > LIMITE_ENTRADA_25MB) {
      const tamanoMb = (file.size / (1024 * 1024)).toFixed(2);
      return {
        ok: false,
        error: `La imagen "${file.name}" es demasiado pesada (${tamanoMb} MB, máximo 25 MB).`,
      };
    }

    const { principal } = normalizarIdentificadorNegocio(negocioRaw);
    const conTimeout = <T,>(promesa: Promise<T>, ms: number, mensaje: string): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(mensaje)), ms);
        promesa.then(
          (val) => {
            clearTimeout(timer);
            resolve(val);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          }
        );
      });

    const archivoParaSubir = await conTimeout(
      optimizarImagenParaWeb(file),
      6000,
      "Timeout optimizando imagen"
    ).catch(() => file);

    // Validar límite estricto de 5 MB del bucket DESPUÉS de optimizar/comprimir
    const LIMITE_5MB = 5 * 1024 * 1024;
    if (archivoParaSubir.size > LIMITE_5MB) {
      const tamanoMb = (archivoParaSubir.size / (1024 * 1024)).toFixed(2);
      return {
        ok: false,
        error: `La imagen "${file.name}" sigue superando los 5 MB tras optimizarla (${tamanoMb} MB). Convierte el archivo a JPG o WEBP más liviano.`,
      };
    }

    const nombreFinal = (archivoParaSubir as File).name || file.name;
    const contentTypeFinal =
      (archivoParaSubir as File).type || file.type || "image/jpeg";

    // Intento 1: Subida directa cliente -> Supabase Storage (con timeout de 8s para evitar bloqueos de navigator.locks entre pestañas)
    try {
      const supabase = crearClienteNavegador();
      const ext = nombreFinal.split(".").pop()?.toLowerCase() || "jpg";
      const nombreLimpio = nombreFinal
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .toLowerCase()
        .substring(0, 40);
      const rutaArchivo = `${principal}/${carpeta}/${Date.now()}-${nombreLimpio}.${ext}`;

      const { data: uploadData, error: uploadError } = await conTimeout(
        supabase.storage.from("catalogo").upload(rutaArchivo, archivoParaSubir, {
          contentType: contentTypeFinal,
          upsert: true,
        }),
        8000,
        "Timeout en subida directa a Storage"
      );

      if (!uploadError && uploadData?.path) {
        const { data: pubData } = supabase.storage
          .from("catalogo")
          .getPublicUrl(uploadData.path);

        if (pubData?.publicUrl) {
          return {
            ok: true,
            urlPublica: pubData.publicUrl,
            nombreArchivo: nombreFinal,
          };
        }
      }
    } catch {
      // Continuar con fallback a Server Action
    }

    // Intento 2: Server Action con FormData (usa cliente admin en servidor, sin bloqueos del navegador)
    const formData = new FormData();
    formData.append("file", archivoParaSubir as Blob, nombreFinal);
    formData.append("negocio", negocioRaw);
    formData.append("carpeta", carpeta);

    return await conTimeout(
      subirImagenCatalogoAction(formData),
      25000,
      `La subida de "${file.name}" tardó demasiado. Intenta nuevamente.`
    );
  } catch (err: any) {
    return {
      ok: false,
      error: `Error al procesar la subida del archivo: ${err.message || err}`,
    };
  }
}
