/**
 * Clientes VIP (clientes con crédito o con la etiqueta "Cliente VIP"): Carolina no les vende ni
 * les muestra catálogo; los atiende por nombre, entiende cuando piden varias entregas y deja la
 * alerta "⭐ VIP" para que una persona confirme. Módulo puro (sin servidor).
 */

const ZONA_ECUADOR = "America/Guayaquil";

/** Hora (0-23) y minutos en Quito. */
export function horaEcuador(ahora: Date = new Date()): { hora: number; minutos: number } {
  const partes = new Intl.DateTimeFormat("es-EC", {
    timeZone: ZONA_ECUADOR,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(ahora);
  const hora = Number(partes.find((p) => p.type === "hour")?.value ?? "0");
  const minutos = Number(partes.find((p) => p.type === "minute")?.value ?? "0");
  return { hora: hora === 24 ? 0 : hora, minutos };
}

/** Fuera del horario en que el equipo atiende el chat (antes de las 8:00 o desde las 20:00). */
export function esFueraDeHorarioAtencionVip(ahora: Date = new Date()): boolean {
  const { hora } = horaEcuador(ahora);
  return hora < 8 || hora >= 20;
}

function saludoSegunHora(ahora: Date): string {
  const { hora } = horaEcuador(ahora);
  if (hora >= 4 && hora < 12) return "Buenos días";
  if (hora >= 12 && hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** "Cliente Nicolas Custode" → "Nicolas". */
export function nombrePilaCliente(nombre: string | null | undefined): string | null {
  const limpio = String(nombre ?? "")
    .replace(/^\s*(?:cliente|sr\.?|sra\.?|srta\.?|don|doña|ing\.?|dr\.?|dra\.?)\s+/i, "")
    .replace(/^\s*whatsapp\s*\+?\d+.*$/i, "")
    .trim();
  const primero = limpio.split(/\s+/)[0] ?? "";
  if (!/^[a-záéíóúñü]{2,}$/i.test(primero)) return null;
  return primero.charAt(0).toUpperCase() + primero.slice(1).toLowerCase();
}

/** Acuse corto para un VIP que escribe fuera de horario (sin prometer una hora exacta). */
export function textoAcuseVipFueraDeHorario(nombre: string | null | undefined, ahora: Date = new Date()): string {
  const pila = nombrePilaCliente(nombre);
  const { hora } = horaEcuador(ahora);
  const saludo = `${saludoSegunHora(ahora)}${pila ? ` ${pila}` : ""} 😊`;
  return hora >= 20
    ? `${saludo} Recibido, muchas gracias. Mañana a primera hora le confirmamos su pedido.`
    : `${saludo} Recibido, muchas gracias. En cuanto abramos le confirmamos su pedido.`;
}

const NUMEROS: Record<string, number> = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };

/** Cuántas entregas pide en el texto ("los tres puntos de entrega", "2 pedidos", "tres ramos"). */
export function contarEntregasPedidas(texto: string | null | undefined): number {
  const t = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const m = t.match(
    /\b(dos|tres|cuatro|cinco|seis|[2-9])\s+(?:puntos\s+de\s+entrega|entregas|pedidos|direcciones|destinos|ramos|arreglos|personas)\b/
  );
  if (!m?.[1]) return 1;
  return NUMEROS[m[1]] ?? Number(m[1]);
}

/** El equipo (Carolina o una asesora) respondió en las últimas `horas`. */
export function equipoRespondioReciente(
  mensajes: Array<{ origen: string; creadoEn: string }>,
  ahora: Date = new Date(),
  horas = 8
): boolean {
  const limite = ahora.getTime() - horas * 3600 * 1000;
  return mensajes.some(
    (m) =>
      (m.origen === "BOT_ARIA" || m.origen === "ASESORA_HUMANA") &&
      Number.isFinite(Date.parse(m.creadoEn)) &&
      Date.parse(m.creadoEn) >= limite
  );
}

/** Motivo de la alerta "⭐ VIP" que ve el equipo. */
export function motivoAlertaClienteVip(entrada: {
  nombre: string | null | undefined;
  entregas: number;
  destinatarios?: string[];
  fueraDeHorario: boolean;
}): string {
  const pila = nombrePilaCliente(entrada.nombre) ?? "El cliente VIP";
  const dest = (entrada.destinatarios ?? []).filter(Boolean);
  const pedidos =
    entrada.entregas > 1
      ? `${entrada.entregas} entregas por confirmar${dest.length ? ` (${dest.join(", ")})` : ""}`
      : "pedido por confirmar";
  return `⭐ ${pila} (VIP) escribió${entrada.fueraDeHorario ? " fuera de horario" : ""}: ${pedidos}. Atiéndalo personalmente.`;
}

/** Instrucciones para Carolina cuando escribe un cliente VIP. */
export function construirBloqueClienteVipParaAria(entrada: {
  nombre: string | null | undefined;
  conCredito: boolean;
  entregas: number;
}): string {
  const pila = nombrePilaCliente(entrada.nombre);
  return (
    `\n[CLIENTE VIP${pila ? ` (${pila})` : ""}: cliente frecuente de confianza. ` +
    `${pila ? `Salúdalo por su nombre (${pila}). ` : ""}` +
    "NO le muestres catálogo, fotos de productos ni enlaces de la tienda, y NO le vendas, salvo que pida ver opciones. " +
    "Usa el historial del chat: si pide 'lo mismo', 'los mismos', 'mismas ubicaciones' o varias entregas, enumera cada entrega en una línea (para quién, dirección y mensaje de tarjeta) según sus pedidos anteriores y pídele que lo confirme. " +
    `${entrada.entregas > 1 ? `Ahora pide ${entrada.entregas} entregas: no pierdas ninguna. ` : ""}` +
    `${entrada.conCredito ? "Tiene crédito: NUNCA le pidas pago ni datos de transferencia (paga con su cuenta mensual). " : ""}` +
    "Sé breve y cálido; di que en un momento le confirmamos todo.]"
  );
}

/** Mensaje de una asesora que confirma una entrega ("la entrega fue realizada con éxito"). */
export function esConfirmacionEntregaTexto(texto: string | null | undefined): boolean {
  const t = String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return (
    /\bentrega\b.{0,80}\b(?:realizad[ao]|exitos[ao]|con\s+exito|completad[ao])\b/.test(t) ||
    /\b(?:fue|ha\s+sido|ya\s+fue)\s+entregad[ao]\b/.test(t) ||
    /\bya\s+(?:realizamos|hicimos)\s+la\s+entrega\b/.test(t)
  );
}
