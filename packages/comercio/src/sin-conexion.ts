// Registros creados SIN CONEXIÓN (gastos y ventas) guardados en el celular (IndexedDB) hasta
// que vuelva internet. Solo se crean registros nuevos; no se edita nada sin conexión.
// Módulo de navegador: no importa nada del servidor.

export type TipoRegistroSinConexion = "GASTO" | "VENTA";

export interface RegistroSinConexion {
  /** Identificador único creado en el celular: evita duplicados si la sincronización se repite. */
  uuid: string;
  tipo: TipoRegistroSinConexion;
  negocio: string;
  /** Valor ingresado por la persona (obligatorio sin conexión). */
  monto: number;
  /** Medio de pago elegido (opcional). Vacío = lo detecta Aria con la foto. */
  metodoPago?: string | null;
  nota?: string | null;
  /** Foto del comprobante comprimida (data URL JPEG). */
  fotoDataUrl?: string | null;
  /** Hora real de captura (ISO). */
  capturadoEn: string;
  responsableId?: string | null;
  responsableNombre?: string | null;
  estado: "PENDIENTE" | "ERROR";
  intentos: number;
  ultimoError?: string | null;
}

export interface SesionSinConexion {
  usuarioId: string;
  nombre: string;
  negocio: string;
  puedeGastos: boolean;
  puedeVentas: boolean;
  puedeEntregas: boolean;
  guardadoEn: string;
}

const DB_NOMBRE = "eco_sin_conexion_db";
const DB_VERSION = 1;
const STORE = "registros";
const CLAVE_SESION = "eco_sesion_sin_conexion";

function abrirDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Este navegador no permite guardar datos sin conexión."));
      return;
    }
    const req = indexedDB.open(DB_NOMBRE, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "uuid" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("No se pudo abrir el almacenamiento sin conexión."));
  });
}

async function conStore<T>(
  modo: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | null
): Promise<T | undefined> {
  const db = await abrirDb();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, modo);
    const req = fn(tx.objectStore(STORE));
    let resultado: T | undefined;
    if (req) req.onsuccess = () => (resultado = req.result);
    tx.oncomplete = () => {
      db.close();
      resolve(resultado);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Error en el almacenamiento sin conexión."));
    };
  });
}

export function nuevoUuidSinConexion(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function guardarRegistroSinConexion(registro: RegistroSinConexion): Promise<void> {
  await conStore("readwrite", (s) => s.put(registro));
  avisarCambioSinConexion();
}

export async function listarRegistrosSinConexion(negocio?: string): Promise<RegistroSinConexion[]> {
  try {
    const todos = ((await conStore<RegistroSinConexion[]>("readonly", (s) => s.getAll())) ?? []) as RegistroSinConexion[];
    return todos
      .filter((r) => !negocio || r.negocio === negocio)
      .sort((a, b) => a.capturadoEn.localeCompare(b.capturadoEn));
  } catch {
    return [];
  }
}

export async function eliminarRegistroSinConexion(uuid: string): Promise<void> {
  await conStore("readwrite", (s) => s.delete(uuid));
  avisarCambioSinConexion();
}

/** Evento para que la pantalla y el aviso del panel se actualicen al instante. */
export const EVENTO_CAMBIO_SIN_CONEXION = "eco:registros-sin-conexion";
function avisarCambioSinConexion() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_CAMBIO_SIN_CONEXION));
}

export function guardarSesionSinConexion(sesion: Omit<SesionSinConexion, "guardadoEn">): void {
  try {
    localStorage.setItem(CLAVE_SESION, JSON.stringify({ ...sesion, guardadoEn: new Date().toISOString() }));
  } catch {
    // Modo privado o sin espacio: la pantalla sin conexión pedirá entrar con internet
  }
}

export function leerSesionSinConexion(): SesionSinConexion | null {
  try {
    const raw = localStorage.getItem(CLAVE_SESION);
    if (!raw) return null;
    const s = JSON.parse(raw) as SesionSinConexion;
    return s && s.usuarioId ? s : null;
  } catch {
    return null;
  }
}

/**
 * Comprime la foto del comprobante (lado mayor 1600 px, JPEG 0,7): ~150–400 KB, suficiente
 * para que Aria lea montos y números de comprobante sin llenar la memoria del celular.
 */
export async function comprimirFotoComprobante(archivo: File): Promise<string> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("No se pudo leer la foto."));
      i.src = url;
    });
    const lado = 1600;
    const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo procesar la foto.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.7);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Fecha (YYYY-MM-DD) y hora (HH:MM) de Ecuador para un instante ISO. */
export function fechaHoraEcuadorSinConexion(iso: string): { fecha: string; hora: string } {
  const d = new Date(iso);
  const fecha = d.toLocaleDateString("sv-SE", { timeZone: "America/Guayaquil" });
  const hora = d.toLocaleTimeString("es-EC", {
    timeZone: "America/Guayaquil",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return { fecha, hora };
}
