"use server";

// «Usar como tarjeta»: el cliente envía por el chat una imagen que ya es su tarjeta. Se guarda
// en nuestro almacenamiento, se centra en el formato de tarjeta editable del pedido
// (id ID_IMAGEN_TARJETA_CLIENTE: mientras esté, no se dibujan textos encima) y Aria lee el
// texto para completar «Mensaje» y «Firma» del chat si están vacíos.

import { invocarAgentePorNegocio } from "@eco/agentes-ia";
import {
  guardarEdicionPedidoYTarjetaAction,
  subirImagenTarjetaAction,
} from "./acciones-operaciones-taller";
import {
  ID_IMAGEN_TARJETA_CLIENTE,
  type DisenoVisualTarjeta,
  type ImagenDisenoTarjeta,
} from "./operaciones-taller";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Medidas de la cara impresa (mm), iguales a ModalImprimirTarjetaTaller */
const MEDIDAS = {
  DEDICATORIA: { anchoMm: 113, altoMm: 168 },
  CONDOLENCIAS: { anchoMm: 168, altoMm: 113 },
};
const MARGEN_MM = 6;

/** Ancho (mm) para que la imagen quepa completa y centrada en la tarjeta */
function anchoImagenCentrada(proporcion: number, condolencias: boolean): number {
  const m = condolencias ? MEDIDAS.CONDOLENCIAS : MEDIDAS.DEDICATORIA;
  const anchoUtil = m.anchoMm - MARGEN_MM * 2;
  const altoUtil = m.altoMm - MARGEN_MM * 2;
  const r = Number.isFinite(proporcion) && proporcion > 0.1 && proporcion < 10 ? proporcion : 0.75;
  return Math.round(Math.min(anchoUtil, altoUtil * r) * 10) / 10;
}

async function leerTextoTarjetaConAria(
  negocio: string,
  imagenUrl: string,
  accessToken?: string
): Promise<{ mensaje: string; firma: string } | null> {
  if (!/^https:\/\//i.test(imagenUrl)) return null;
  try {
    const prompt = `Esta imagen es una tarjeta de dedicatoria que el cliente quiere imprimir para acompañar un arreglo floral.
Transcribe EXACTAMENTE el texto, respetando los saltos de línea. Separa la firma (el nombre o despedida final, ej. "Mary.", "Con amor, Carlos") del mensaje.
Responde SOLO con JSON: {"mensaje": "...", "firma": "..."}. Si no hay texto legible, responde {"mensaje": "", "firma": ""}.`;
    const resp = await invocarAgentePorNegocio(negocio, prompt, {
      imageUrls: [imagenUrl],
      accessToken,
      tiempoMaximoMs: 40000,
    });
    const crudo = String(resp?.response || "").trim();
    const m = crudo.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const json = JSON.parse(m[0]);
    return {
      mensaje: String(json?.mensaje || "").trim().slice(0, 1200),
      firma: String(json?.firma || "").trim().slice(0, 120),
    };
  } catch {
    return null;
  }
}

export async function usarImagenComoTarjetaChatAction(entrada: {
  negocio: string;
  conversacionId: string;
  /** Imagen leída en el navegador (los enlaces de WhatsApp caducan): data:image/...;base64 */
  imagenDataUrl: string;
  /** ancho / alto de la imagen, medido en el navegador */
  proporcion: number;
}): Promise<
  | {
      ok: true;
      imagenUrl: string;
      codigoPedido: string | null;
      /** Texto leído por Aria (para completar el chat si está vacío) */
      mensajeLeido: string;
      firmaLeida: string;
    }
  | { ok: false; error: string }
> {
  try {
    const negocio = String(entrada.negocio || "tinkay").trim().toLowerCase();
    if (!UUID.test(entrada.conversacionId || "")) {
      return { ok: false, error: "Chat no válido." };
    }
    if (!/^data:image\/[a-z0-9.+-]+;base64,/i.test(entrada.imagenDataUrl || "")) {
      return { ok: false, error: "Imagen no válida." };
    }

    const { crearClienteAdmin, crearClienteServidor } = await import("@eco/supabase/servidor");
    const supabase: any = await crearClienteServidor();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.id) return { ok: false, error: "Inicia sesión para editar la tarjeta." };
    const db: any = crearClienteAdmin() ?? supabase;

    // 1. Pedido del chat (la tarjeta editable vive en la orden de taller)
    const { data: ordenes } = await db
      .schema("comun_comercio")
      .from("com_orden_taller")
      .select(
        "ota_id, ota_codigo, ota_proforma_id, ota_estado_taller, ota_dedicatoria, ota_tarjeta_tipo, ota_tarjeta_musica_url, ota_tarjeta_musica_titulo, ota_tarjeta_lyrics, ota_tarjeta_metadata"
      )
      .eq("ota_conversacion_id", entrada.conversacionId)
      .is("ota_eliminado_en", null)
      .order("ota_creado_en", { ascending: false })
      .limit(5);
    const lista: any[] = Array.isArray(ordenes) ? ordenes : [];
    const orden =
      lista.find((o) => !/ENTREGADO|CERRADO|CONFIRMADO/i.test(String(o.ota_estado_taller || ""))) ??
      lista[0];
    if (!orden?.ota_id) {
      return {
        ok: false,
        error: "Este chat aún no tiene pedido. Envíalo a Taller y luego usa la imagen como tarjeta.",
      };
    }

    // 2. Guardar la imagen en nuestro almacenamiento (los enlaces de WhatsApp caducan)
    const subida = await subirImagenTarjetaAction({
      negocio,
      dataUrl: entrada.imagenDataUrl,
      nombreArchivo: `tarjeta-cliente-${orden.ota_codigo || orden.ota_id}`,
    });
    if (!subida.ok) return { ok: false, error: subida.error };
    const urlTarjeta = subida.publicUrl;

    // 3. Diseño: imagen centrada que ocupa la tarjeta (sin textos encima)
    const tipoTarjeta = String(orden.ota_tarjeta_tipo || "DIPTICO") as
      | "DIPTICO"
      | "CONDOLENCIAS_PLANA"
      | "SOLO_DIGITAL";
    const esCondolencias = tipoTarjeta === "CONDOLENCIAS_PLANA";
    const meta =
      orden.ota_tarjeta_metadata && typeof orden.ota_tarjeta_metadata === "object"
        ? orden.ota_tarjeta_metadata
        : {};
    const disenoPrevio: DisenoVisualTarjeta =
      meta.diseno && typeof meta.diseno === "object" ? meta.diseno : {};
    const imagenCliente: ImagenDisenoTarjeta = {
      id: ID_IMAGEN_TARJETA_CLIENTE,
      url: urlTarjeta,
      xPct: 50,
      yPct: 50,
      anchoMm: anchoImagenCentrada(Number(entrada.proporcion), esCondolencias),
      rotacionDeg: 0,
      cubrirTarjeta: false,
      escalaGrises: false,
      opacidad: 1,
    };
    const disenoNuevo: DisenoVisualTarjeta = {
      ...disenoPrevio,
      modoImpresion: "SOLO_MENSAJE",
      mostrarFirma: false,
      imagenes: [imagenCliente],
      imagenUrl: null,
    };

    // 4. Aria lee el texto (para la tarjeta digital y para completar el chat)
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const leido = await leerTextoTarjetaConAria(negocio, urlTarjeta, session?.access_token);
    const dedicatoriaActual = String(orden.ota_dedicatoria || "").trim();
    const dedicatoriaFinal =
      dedicatoriaActual ||
      [leido?.mensaje, leido?.firma].filter((t) => Boolean(t && t.trim())).join("\n") ||
      "";

    // 5. Guardar con el mismo camino del editor de tarjetas (conserva música y letra)
    const resGuardar = await guardarEdicionPedidoYTarjetaAction({
      negocio,
      pedidoId: String(orden.ota_proforma_id || orden.ota_id),
      ordenTallerId: String(orden.ota_id),
      dedicatoria: dedicatoriaFinal,
      tarjetaTipo: tipoTarjeta,
      tarjetaConfidencial: false,
      tarjetaDiseno: disenoNuevo,
      tarjetaMusicaUrl: orden.ota_tarjeta_musica_url ?? null,
      tarjetaMusicaTitulo: orden.ota_tarjeta_musica_titulo ?? null,
      tarjetaLyrics: Array.isArray(orden.ota_tarjeta_lyrics) ? orden.ota_tarjeta_lyrics : [],
    });
    if (!resGuardar.ok) {
      return { ok: false, error: resGuardar.error || "No se pudo guardar la tarjeta." };
    }

    return {
      ok: true,
      imagenUrl: urlTarjeta,
      codigoPedido: orden.ota_codigo ? String(orden.ota_codigo) : null,
      mensajeLeido: leido?.mensaje || "",
      firmaLeida: leido?.firma || "",
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || "No se pudo usar la imagen como tarjeta." };
  }
}
