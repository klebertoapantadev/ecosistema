// Envío SMTP común a enviar-correo y facturacion-sri (PLT-008).
//
// Por qué nodemailer y no denomailer: denomailer 1.6.0, cuando el servidor
// rechaza una orden (MAIL FROM, RCPT TO, ...), manda NOOP y espera un 250 en
// un `while (true)`. Si el servidor ya cerró la conexión, cada lectura
// devuelve null al instante y el bucle gira en microtareas sin ceder nunca al
// reloj: la función muere con «CPU Time exceeded» (HTTP 546) y el error real
// del servidor se pierde. Pasó en producción el 18-dic-2026 con todos los
// correos. Además su close() no devuelve una promesa, así que
// `close().catch()` lanzaba TypeError y convertía cada envío en un 500.
//
// nodemailer abre la conexión con node:tls (nativo del runtime), aplica
// tiempos de espera reales y devuelve el código y la respuesta del servidor.
// Supabase bloquea la salida por los puertos 25 y 587: se usa 465 (TLS
// directo), que es lo que guarda comun_configuracion.cfg_smtp.
import nodemailer from "npm:nodemailer@6.9.16";
import { Buffer } from "node:buffer";

/** Fila de comun_configuracion.cfg_fn_obtener_smtp_credenciales. */
export interface CredencialesSmtp {
  host: string;
  puerto: number;
  seguro: boolean;
  usuario: string;
  contrasena: string;
  remitente_nombre?: string | null;
}

export interface AdjuntoSmtp {
  nombre: string;
  /** Bytes, o texto ya codificado en base64 si `base64` es true. */
  contenido: Uint8Array | string;
  tipo: string;
  base64?: boolean;
}

export interface MensajeSmtp {
  para: string;
  copiaOculta?: string | null;
  asunto: string;
  html: string;
  adjuntos?: AdjuntoSmtp[];
}

/** Rechazo o fallo del servidor SMTP, con lo que respondió (nunca la contraseña). */
export class ErrorSmtp extends Error {
  constructor(mensaje: string, readonly codigo: number | null, readonly orden: string | null) {
    super(mensaje);
    this.name = "ErrorSmtp";
  }
}

// Conectar y saludar no debería tardar más de unos segundos; el envío de un
// RIDE de pocos KB tampoco. Con estos topes la función nunca llega a los 150 s.
const TIEMPOS = { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 };

/** Cabecera From: "Nombre <usuario>" o solo el usuario. */
export function remitente(c: Pick<CredencialesSmtp, "usuario" | "remitente_nombre">): string {
  const nombre = (c.remitente_nombre ?? "").replace(/[\r\n"<>\\]/g, " ").trim();
  return nombre ? `"${nombre}" <${c.usuario}>` : c.usuario;
}

/** Una línea: evita inyectar cabeceras desde el asunto. */
export function limpiarAsunto(asunto: string): string {
  return asunto.replace(/[\r\n]+/g, " ").trim();
}

/** Opciones de nodemailer para un mensaje (separado para poder probarlo sin red). */
export function opcionesCorreo(c: CredencialesSmtp, m: MensajeSmtp) {
  return {
    from: remitente(c),
    to: m.para,
    ...(m.copiaOculta ? { bcc: m.copiaOculta } : {}),
    subject: limpiarAsunto(m.asunto),
    html: m.html,
    attachments: (m.adjuntos ?? []).map((a) =>
      typeof a.contenido === "string"
        ? { filename: a.nombre, content: a.contenido, contentType: a.tipo, ...(a.base64 ? { encoding: "base64" } : {}) }
        : { filename: a.nombre, content: Buffer.from(a.contenido), contentType: a.tipo }
    ),
  };
}

/** Traduce el error de nodemailer a ErrorSmtp con código, orden y respuesta del servidor. */
export function aErrorSmtp(e: unknown): ErrorSmtp {
  const x = (e ?? {}) as { message?: string; responseCode?: number; command?: string; response?: string; code?: string };
  const codigo = typeof x.responseCode === "number" ? x.responseCode : null;
  const orden = x.command ?? null;
  const detalle = x.response ?? x.message ?? String(e);
  const prefijo = [x.code, codigo, orden].filter((v) => v !== undefined && v !== null && v !== "").join(" ");
  return new ErrorSmtp(prefijo ? `${prefijo}: ${detalle}` : detalle, codigo, orden);
}

export async function enviarSmtp(c: CredencialesSmtp, m: MensajeSmtp): Promise<void> {
  const transporte = nodemailer.createTransport({
    host: c.host,
    port: c.puerto,
    secure: c.seguro,
    auth: { user: c.usuario, pass: c.contrasena },
    ...TIEMPOS,
  });
  try {
    await transporte.sendMail(opcionesCorreo(c, m));
  } catch (e) {
    throw aErrorSmtp(e);
  } finally {
    transporte.close();
  }
}
