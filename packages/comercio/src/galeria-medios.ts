/**
 * Biblioteca de imágenes del e-commerce: tipos y utilidades puras (sin servidor).
 *
 * Las fotos viven en Supabase Storage (bucket `catalogo`, carpeta `<negocio>/…`). Los productos
 * y la tienda guardan el link público, así que los archivos NO se mueven ni se renombran:
 * organizar = álbumes, título, etiquetas y notas guardados aparte (cfg_negocio → galeria_medios).
 */

export const BUCKET_GALERIA_CATALOGO = "catalogo";

export interface AlbumGaleria {
  id: string;
  nombre: string;
  color: string;
  orden: number;
  creadoEn?: string | null;
}

export interface DatosMedioGaleria {
  albumIds: string[];
  titulo?: string;
  nota?: string;
  etiquetas?: string[];
}

export interface MetadatosGaleria {
  albumes: AlbumGaleria[];
  /** Clave: ruta del archivo dentro del bucket (ej. "tinkay/portadas/1712-rosas.jpg") */
  medios: Record<string, DatosMedioGaleria>;
  /** Orden manual por contexto ("__TODAS__" o id de álbum): lista ordenada de rutas */
  ordenMedios?: Record<string, string[]>;
  actualizadoEn?: string | null;
}

export interface UsoMedioGaleria {
  tipo: "PRODUCTO" | "TIENDA";
  id: string;
  nombre: string;
  activo?: boolean;
}

export interface MedioBiblioteca {
  /** Ruta dentro del bucket; identifica el archivo */
  ruta: string;
  nombreArchivo: string;
  carpeta: string;
  urlPublica: string;
  tamanioBytes: number;
  creadoEn: string | null;
  tipoMime: string;
  usos: UsoMedioGaleria[];
}

export const COLORES_ALBUM_GALERIA = [
  "#E11D48",
  "#F59E0B",
  "#16A34A",
  "#0EA5E9",
  "#7C3AED",
  "#DB2777",
  "#0F766E",
  "#64748B",
];

export const NOMBRES_CARPETA_GALERIA: Record<string, string> = {
  portadas: "Portadas de productos",
  variantes: "Variantes",
  galeria: "Galería",
  general: "General",
  testimonios: "Testimonios",
  banners: "Banners",
};

export function nombreCarpetaGaleria(carpeta: string): string {
  const limpia = (carpeta || "").trim();
  if (!limpia) return "General";
  return (
    NOMBRES_CARPETA_GALERIA[limpia] ??
    limpia
      .split("/")
      .map((p) => p.replace(/[-_]+/g, " "))
      .join(" / ")
      .replace(/^\w/, (c) => c.toUpperCase())
  );
}

/** "1712345678901-rosas_rojas_x24.jpg" → "rosas rojas x24" */
export function nombreLegibleArchivo(nombreArchivo: string): string {
  const sinExt = (nombreArchivo || "").replace(/\.[a-z0-9]{2,5}$/i, "");
  const sinMarca = sinExt.replace(/^\d{10,}[-_]/, "");
  const legible = sinMarca.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return legible || sinExt || nombreArchivo;
}

/** Ruta dentro del bucket a partir de un link público de Supabase Storage (o null si no es del bucket). */
export function rutaDesdeUrlPublicaGaleria(
  url: string,
  bucket = BUCKET_GALERIA_CATALOGO
): string | null {
  const texto = String(url || "");
  const marca = new RegExp(`/storage/v1/(?:object|render/image)/(?:public|sign)/${bucket}/([^?#"'\\s)]+)`);
  const m = texto.match(marca);
  if (!m?.[1]) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

/** Todas las rutas del bucket que aparecen dentro de un texto (JSON de un producto, de la tienda…). */
export function extraerRutasGaleriaDeTexto(
  texto: string,
  bucket = BUCKET_GALERIA_CATALOGO
): string[] {
  const rutas = new Set<string>();
  const patron = new RegExp(
    `/storage/v1/(?:object|render/image)/(?:public|sign)/${bucket}/([^?#&"'\\s)\\\\]+)`,
    "g"
  );
  const original = String(texto || "");
  // También links guardados codificados (ej. dentro de ?url=https%3A%2F%2F…)
  const decodificado = /%2F/i.test(original) ? original.replace(/%2F/gi, "/").replace(/%3A/gi, ":") : "";
  for (const m of `${original}\n${decodificado}`.matchAll(patron)) {
    if (!m[1]) continue;
    try {
      rutas.add(decodeURIComponent(m[1]));
    } catch {
      rutas.add(m[1]);
    }
  }
  return [...rutas];
}

/** Índice ruta → lugares que usan la foto, a partir de los textos (JSON) de productos y tienda. */
export function indexarUsosGaleria(
  fuentes: Array<{ uso: UsoMedioGaleria; texto: string }>
): Map<string, UsoMedioGaleria[]> {
  const indice = new Map<string, UsoMedioGaleria[]>();
  for (const fuente of fuentes) {
    for (const ruta of extraerRutasGaleriaDeTexto(fuente.texto)) {
      const lista = indice.get(ruta) ?? [];
      if (!lista.some((u) => u.tipo === fuente.uso.tipo && u.id === fuente.uso.id)) {
        lista.push(fuente.uso);
      }
      indice.set(ruta, lista);
    }
  }
  return indice;
}

export function crearMetadatosGaleriaVacios(): MetadatosGaleria {
  return { albumes: [], medios: {}, ordenMedios: {}, actualizadoEn: null };
}

function textoCorto(valor: unknown, max: number): string {
  return String(valor ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Limpia lo guardado en cfg_negocio (tolera datos viejos o incompletos). */
export function normalizarMetadatosGaleria(raw: unknown): MetadatosGaleria {
  if (!raw || typeof raw !== "object") return crearMetadatosGaleriaVacios();
  const r = raw as Record<string, unknown>;
  const albumes: AlbumGaleria[] = [];
  const idsVistos = new Set<string>();
  (Array.isArray(r.albumes) ? r.albumes : []).forEach((a, idx) => {
    if (!a || typeof a !== "object") return;
    const al = a as Record<string, unknown>;
    const id = textoCorto(al.id, 60);
    const nombre = textoCorto(al.nombre, 60);
    if (!id || !nombre || idsVistos.has(id)) return;
    idsVistos.add(id);
    albumes.push({
      id,
      nombre,
      color: /^#[0-9a-f]{6}$/i.test(String(al.color ?? ""))
        ? String(al.color)
        : COLORES_ALBUM_GALERIA[idx % COLORES_ALBUM_GALERIA.length]!,
      orden: Number.isFinite(Number(al.orden)) ? Number(al.orden) : idx + 1,
      creadoEn: typeof al.creadoEn === "string" ? al.creadoEn : null,
    });
  });
  albumes.sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"));

  const medios: Record<string, DatosMedioGaleria> = {};
  const rawMedios = r.medios && typeof r.medios === "object" ? (r.medios as Record<string, unknown>) : {};
  for (const [ruta, valor] of Object.entries(rawMedios)) {
    if (!ruta || !valor || typeof valor !== "object") continue;
    const v = valor as Record<string, unknown>;
    const albumIds = [
      ...new Set(
        (Array.isArray(v.albumIds) ? v.albumIds : [])
          .map((x) => textoCorto(x, 60))
          .filter((x) => idsVistos.has(x))
      ),
    ];
    const titulo = textoCorto(v.titulo, 120);
    const nota = String(v.nota ?? "").trim().slice(0, 600);
    const etiquetas = [
      ...new Set(
        (Array.isArray(v.etiquetas) ? v.etiquetas : [])
          .map((x) => textoCorto(x, 40).toLowerCase())
          .filter(Boolean)
      ),
    ].slice(0, 20);
    if (albumIds.length === 0 && !titulo && !nota && etiquetas.length === 0) continue;
    medios[ruta] = {
      albumIds,
      ...(titulo ? { titulo } : {}),
      ...(nota ? { nota } : {}),
      ...(etiquetas.length ? { etiquetas } : {}),
    };
  }
  const ordenMedios: Record<string, string[]> = {};
  const rawOrden =
    r.ordenMedios && typeof r.ordenMedios === "object"
      ? (r.ordenMedios as Record<string, unknown>)
      : {};
  for (const [ctx, arr] of Object.entries(rawOrden)) {
    const clave = textoCorto(ctx, 64);
    if (!clave || !Array.isArray(arr)) continue;
    if (clave !== "__TODAS__" && !idsVistos.has(clave)) continue;
    const rutasLimpias = [...new Set(arr.map((x) => String(x || "").trim()).filter(Boolean))];
    if (rutasLimpias.length > 0) ordenMedios[clave] = rutasLimpias;
  }
  return {
    albumes,
    medios,
    ...(Object.keys(ordenMedios).length > 0 ? { ordenMedios } : {}),
    actualizadoEn: typeof r.actualizadoEn === "string" ? r.actualizadoEn : null,
  };
}

/** Cambios que la pantalla envía al servidor (se aplican sobre lo guardado más reciente). */
export type CambioGaleria =
  | { tipo: "CREAR_ALBUM"; id: string; nombre: string; color?: string }
  | { tipo: "EDITAR_ALBUM"; id: string; nombre?: string; color?: string; orden?: number }
  | { tipo: "ELIMINAR_ALBUM"; id: string }
  | { tipo: "AGREGAR_A_ALBUM"; albumId: string; rutas: string[] }
  | { tipo: "QUITAR_DE_ALBUM"; albumId: string; rutas: string[] }
  | { tipo: "EDITAR_MEDIO"; ruta: string; titulo?: string; nota?: string; etiquetas?: string[] }
  | { tipo: "REORDENAR_MEDIOS"; contexto: string; rutas: string[] }
  | { tipo: "OLVIDAR_MEDIOS"; rutas: string[] };

export function aplicarCambiosGaleria(
  actual: MetadatosGaleria,
  cambios: CambioGaleria[],
  ahoraIso = new Date().toISOString()
): MetadatosGaleria {
  const albumes = actual.albumes.map((a) => ({ ...a }));
  const medios: Record<string, DatosMedioGaleria> = {};
  for (const [ruta, d] of Object.entries(actual.medios)) {
    medios[ruta] = { ...d, albumIds: [...d.albumIds], ...(d.etiquetas ? { etiquetas: [...d.etiquetas] } : {}) };
  }
  const ordenMedios: Record<string, string[]> = {};
  for (const [ctx, arr] of Object.entries(actual.ordenMedios ?? {})) {
    ordenMedios[ctx] = [...arr];
  }
  const medioDe = (ruta: string) => (medios[ruta] ??= { albumIds: [] });

  for (const cambio of cambios) {
    switch (cambio.tipo) {
      case "CREAR_ALBUM": {
        const nombre = textoCorto(cambio.nombre, 60);
        if (!nombre || albumes.some((a) => a.id === cambio.id)) break;
        albumes.push({
          id: textoCorto(cambio.id, 60),
          nombre,
          color: /^#[0-9a-f]{6}$/i.test(cambio.color ?? "")
            ? cambio.color!
            : COLORES_ALBUM_GALERIA[albumes.length % COLORES_ALBUM_GALERIA.length]!,
          orden: albumes.reduce((max, a) => Math.max(max, a.orden), 0) + 1,
          creadoEn: ahoraIso,
        });
        break;
      }
      case "EDITAR_ALBUM": {
        const al = albumes.find((a) => a.id === cambio.id);
        if (!al) break;
        const nombre = cambio.nombre !== undefined ? textoCorto(cambio.nombre, 60) : "";
        if (nombre) al.nombre = nombre;
        if (cambio.color && /^#[0-9a-f]{6}$/i.test(cambio.color)) al.color = cambio.color;
        if (typeof cambio.orden === "number" && Number.isFinite(cambio.orden)) al.orden = cambio.orden;
        break;
      }
      case "ELIMINAR_ALBUM": {
        const idx = albumes.findIndex((a) => a.id === cambio.id);
        if (idx >= 0) albumes.splice(idx, 1);
        delete ordenMedios[cambio.id];
        for (const d of Object.values(medios)) {
          d.albumIds = d.albumIds.filter((id) => id !== cambio.id);
        }
        break;
      }
      case "AGREGAR_A_ALBUM": {
        if (!albumes.some((a) => a.id === cambio.albumId)) break;
        for (const ruta of cambio.rutas) {
          if (!ruta) continue;
          const d = medioDe(ruta);
          if (!d.albumIds.includes(cambio.albumId)) d.albumIds.push(cambio.albumId);
        }
        break;
      }
      case "QUITAR_DE_ALBUM": {
        for (const ruta of cambio.rutas) {
          const d = medios[ruta];
          if (d) d.albumIds = d.albumIds.filter((id) => id !== cambio.albumId);
        }
        break;
      }
      case "EDITAR_MEDIO": {
        if (!cambio.ruta) break;
        const d = medioDe(cambio.ruta);
        if (cambio.titulo !== undefined) d.titulo = textoCorto(cambio.titulo, 120);
        if (cambio.nota !== undefined) d.nota = String(cambio.nota).trim().slice(0, 600);
        if (cambio.etiquetas !== undefined) {
          d.etiquetas = [
            ...new Set(cambio.etiquetas.map((x) => textoCorto(x, 40).toLowerCase()).filter(Boolean)),
          ].slice(0, 20);
        }
        break;
      }
      case "REORDENAR_MEDIOS": {
        const ctx = textoCorto(cambio.contexto, 64);
        if (!ctx) break;
        const limpias = [...new Set(cambio.rutas.map((x) => String(x || "").trim()).filter(Boolean))];
        if (limpias.length > 0) ordenMedios[ctx] = limpias;
        else delete ordenMedios[ctx];
        break;
      }
      case "OLVIDAR_MEDIOS": {
        const eliminarSet = new Set(cambio.rutas);
        for (const ruta of cambio.rutas) delete medios[ruta];
        for (const ctx of Object.keys(ordenMedios)) {
          ordenMedios[ctx] = ordenMedios[ctx]!.filter((r) => !eliminarSet.has(r));
          if (ordenMedios[ctx]!.length === 0) delete ordenMedios[ctx];
        }
        break;
      }
    }
  }
  albumes.sort((a, b) => a.orden - b.orden);
  return normalizarMetadatosGaleria({ albumes, medios, ordenMedios, actualizadoEn: ahoraIso });
}

export type CriterioAgrupacionGaleria = "NINGUNO" | "ALBUM" | "CARPETA" | "MES" | "USO";

export interface GrupoGaleria {
  clave: string;
  titulo: string;
  color?: string;
  medios: MedioBiblioteca[];
}

const MESES_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

export function agruparMediosGaleria(
  medios: MedioBiblioteca[],
  criterio: CriterioAgrupacionGaleria,
  meta: MetadatosGaleria
): GrupoGaleria[] {
  if (criterio === "NINGUNO") return [{ clave: "todas", titulo: "Todas las imágenes", medios }];
  const grupos = new Map<string, GrupoGaleria>();
  const agregar = (clave: string, titulo: string, medio: MedioBiblioteca, color?: string) => {
    const g = grupos.get(clave) ?? { clave, titulo, medios: [], ...(color ? { color } : {}) };
    g.medios.push(medio);
    grupos.set(clave, g);
  };

  for (const m of medios) {
    if (criterio === "ALBUM") {
      const ids = meta.medios[m.ruta]?.albumIds ?? [];
      const albumes = meta.albumes.filter((a) => ids.includes(a.id));
      if (albumes.length === 0) agregar("~sin-album", "Sin álbum", m);
      for (const a of albumes) agregar(`a:${a.id}`, a.nombre, m, a.color);
    } else if (criterio === "CARPETA") {
      agregar(`c:${m.carpeta}`, nombreCarpetaGaleria(m.carpeta), m);
    } else if (criterio === "MES") {
      const f = m.creadoEn ? new Date(m.creadoEn) : null;
      if (!f || Number.isNaN(f.getTime())) agregar("~sin-fecha", "Sin fecha", m);
      else {
        const clave = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}`;
        agregar(`m:${clave}`, `${MESES_ES[f.getMonth()]} ${f.getFullYear()}`.replace(/^\w/, (c) => c.toUpperCase()), m);
      }
    } else if (criterio === "USO") {
      if (m.usos.length === 0) agregar("~sin-uso", "Sin usar en productos ni en la tienda", m);
      for (const u of m.usos) {
        agregar(`${u.tipo}:${u.id}`, u.tipo === "TIENDA" ? `Tienda · ${u.nombre}` : u.nombre, m);
      }
    }
  }

  const lista = [...grupos.values()];
  lista.sort((a, b) => {
    const especialA = a.clave.startsWith("~") ? 1 : 0;
    const especialB = b.clave.startsWith("~") ? 1 : 0;
    if (especialA !== especialB) return especialA - especialB;
    if (criterio === "MES") return b.clave.localeCompare(a.clave);
    if (criterio === "ALBUM") {
      const oa = meta.albumes.find((x) => `a:${x.id}` === a.clave)?.orden ?? 0;
      const ob = meta.albumes.find((x) => `a:${x.id}` === b.clave)?.orden ?? 0;
      return oa - ob;
    }
    return a.titulo.localeCompare(b.titulo, "es");
  });
  return lista;
}

export function normalizarTextoBusquedaGaleria(texto: string): string {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** ¿El medio coincide con lo buscado? Busca en nombre, título, nota, etiquetas, álbumes, carpeta y productos que lo usan. */
export function medioCoincideBusquedaGaleria(
  medio: MedioBiblioteca,
  meta: MetadatosGaleria,
  busqueda: string
): boolean {
  const terminos = normalizarTextoBusquedaGaleria(busqueda).split(/\s+/).filter(Boolean);
  if (terminos.length === 0) return true;
  const d = meta.medios[medio.ruta];
  const albumes = meta.albumes.filter((a) => d?.albumIds.includes(a.id)).map((a) => a.nombre);
  const pajar = normalizarTextoBusquedaGaleria(
    [
      medio.nombreArchivo,
      nombreLegibleArchivo(medio.nombreArchivo),
      medio.carpeta,
      d?.titulo,
      d?.nota,
      ...(d?.etiquetas ?? []),
      ...albumes,
      ...medio.usos.map((u) => u.nombre),
    ]
      .filter(Boolean)
      .join(" ")
  );
  return terminos.every((t) => pajar.includes(t));
}

export function formatearTamanioArchivo(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Link listo para compartir: la URL pública tal cual (sin parámetros temporales). */
export function linkPublicoLimpio(url: string): string {
  return String(url || "").split("#")[0]!.trim();
}
