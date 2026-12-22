import { describe, expect, it } from "vitest";
import {
  agruparMediosGaleria,
  aplicarCambiosGaleria,
  crearMetadatosGaleriaVacios,
  extraerRutasGaleriaDeTexto,
  indexarUsosGaleria,
  medioCoincideBusquedaGaleria,
  nombreLegibleArchivo,
  normalizarMetadatosGaleria,
  rutaDesdeUrlPublicaGaleria,
  type MedioBiblioteca,
} from "./galeria-medios";

const URL_BASE = "https://abc.supabase.co/storage/v1/object/public/catalogo/";

function medio(ruta: string, extra: Partial<MedioBiblioteca> = {}): MedioBiblioteca {
  const partes = ruta.split("/");
  return {
    ruta,
    nombreArchivo: partes[partes.length - 1]!,
    carpeta: partes.slice(1, -1).join("/") || "general",
    urlPublica: URL_BASE + ruta,
    tamanioBytes: 1000,
    creadoEn: "2026-11-05T10:00:00Z",
    tipoMime: "image/jpeg",
    usos: [],
    ...extra,
  };
}

describe("galería de medios", () => {
  it("lee la ruta del bucket desde links públicos y de render", () => {
    expect(rutaDesdeUrlPublicaGaleria(`${URL_BASE}tinkay/portadas/1-rosa%20roja.jpg?v=2`)).toBe(
      "tinkay/portadas/1-rosa roja.jpg"
    );
    expect(
      rutaDesdeUrlPublicaGaleria(
        "https://abc.supabase.co/storage/v1/render/image/public/catalogo/tinkay/galeria/a.webp?width=400"
      )
    ).toBe("tinkay/galeria/a.webp");
    expect(rutaDesdeUrlPublicaGaleria("https://otro.com/catalogo/x.jpg")).toBeNull();
  });

  it("indexa en qué productos se usa cada foto", () => {
    const json = JSON.stringify({ fotos: [`${URL_BASE}tinkay/portadas/a.jpg`, `${URL_BASE}tinkay/portadas/b.jpg`] });
    expect(extraerRutasGaleriaDeTexto(json)).toEqual(["tinkay/portadas/a.jpg", "tinkay/portadas/b.jpg"]);
    const indice = indexarUsosGaleria([
      { uso: { tipo: "PRODUCTO", id: "p1", nombre: "Caja de rosas" }, texto: json },
      { uso: { tipo: "PRODUCTO", id: "p2", nombre: "Ramo" }, texto: `"${URL_BASE}tinkay/portadas/a.jpg"` },
    ]);
    expect(indice.get("tinkay/portadas/a.jpg")?.map((u) => u.id)).toEqual(["p1", "p2"]);
    expect(indice.get("tinkay/portadas/b.jpg")?.map((u) => u.id)).toEqual(["p1"]);
  });

  it("reconoce links codificados dentro de otra URL", () => {
    const texto = `"/_next/image?url=https%3A%2F%2Fabc.supabase.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fcatalogo%2Ftinkay%2Fvariantes%2Fm.jpg&w=640"`;
    expect(extraerRutasGaleriaDeTexto(texto)).toEqual(["tinkay/variantes/m.jpg"]);
  });

  it("nombre legible sin marca de tiempo", () => {
    expect(nombreLegibleArchivo("1712345678901-rosas_rojas_x24.jpg")).toBe("rosas rojas x24");
  });

  it("crea álbumes, asigna, quita y elimina sin perder lo demás", () => {
    let meta = crearMetadatosGaleriaVacios();
    meta = aplicarCambiosGaleria(meta, [
      { tipo: "CREAR_ALBUM", id: "alb-1", nombre: "San Valentín" },
      { tipo: "CREAR_ALBUM", id: "alb-2", nombre: "Condolencias" },
      { tipo: "AGREGAR_A_ALBUM", albumId: "alb-1", rutas: ["t/a.jpg", "t/b.jpg"] },
      { tipo: "AGREGAR_A_ALBUM", albumId: "alb-2", rutas: ["t/a.jpg"] },
      { tipo: "EDITAR_MEDIO", ruta: "t/b.jpg", titulo: "Cinta feliz", etiquetas: ["Cinta", "cinta", "rojo"] },
    ]);
    expect(meta.albumes.map((a) => a.nombre)).toEqual(["San Valentín", "Condolencias"]);
    expect(meta.medios["t/a.jpg"]?.albumIds).toEqual(["alb-1", "alb-2"]);
    expect(meta.medios["t/b.jpg"]?.etiquetas).toEqual(["cinta", "rojo"]);

    meta = aplicarCambiosGaleria(meta, [
      { tipo: "QUITAR_DE_ALBUM", albumId: "alb-1", rutas: ["t/a.jpg"] },
      { tipo: "ELIMINAR_ALBUM", id: "alb-2" },
    ]);
    // a.jpg ya no tiene álbumes ni datos: se limpia
    expect(meta.medios["t/a.jpg"]).toBeUndefined();
    expect(meta.medios["t/b.jpg"]).toMatchObject({ albumIds: ["alb-1"], titulo: "Cinta feliz" });
    expect(normalizarMetadatosGaleria(JSON.parse(JSON.stringify(meta)))).toEqual(meta);
  });

  it("no asigna a un álbum que no existe", () => {
    const meta = aplicarCambiosGaleria(crearMetadatosGaleriaVacios(), [
      { tipo: "AGREGAR_A_ALBUM", albumId: "nada", rutas: ["t/a.jpg"] },
    ]);
    expect(meta.medios).toEqual({});
  });

  it("agrupa por álbum (una foto puede estar en varios), carpeta, mes y uso", () => {
    const meta = aplicarCambiosGaleria(crearMetadatosGaleriaVacios(), [
      { tipo: "CREAR_ALBUM", id: "a1", nombre: "Bodas" },
      { tipo: "CREAR_ALBUM", id: "a2", nombre: "Cintas" },
      { tipo: "AGREGAR_A_ALBUM", albumId: "a1", rutas: ["tinkay/portadas/1.jpg"] },
      { tipo: "AGREGAR_A_ALBUM", albumId: "a2", rutas: ["tinkay/portadas/1.jpg"] },
    ]);
    const medios = [
      medio("tinkay/portadas/1.jpg", { usos: [{ tipo: "PRODUCTO", id: "p1", nombre: "Cinta decorativa" }] }),
      medio("tinkay/galeria/2.jpg", { creadoEn: "2026-12-01T10:00:00Z" }),
    ];
    const porAlbum = agruparMediosGaleria(medios, "ALBUM", meta);
    expect(porAlbum.map((g) => [g.titulo, g.medios.length])).toEqual([
      ["Bodas", 1],
      ["Cintas", 1],
      ["Sin álbum", 1],
    ]);
    expect(agruparMediosGaleria(medios, "CARPETA", meta).map((g) => g.titulo)).toEqual([
      "Galería",
      "Portadas de productos",
    ]);
    expect(agruparMediosGaleria(medios, "MES", meta).map((g) => g.titulo)).toEqual([
      "Diciembre 2026",
      "Noviembre 2026",
    ]);
    expect(agruparMediosGaleria(medios, "USO", meta).map((g) => g.titulo)).toEqual([
      "Cinta decorativa",
      "Sin usar en productos ni en la tienda",
    ]);
  });

  it("busca por producto, álbum, etiqueta y nombre sin tildes", () => {
    const meta = aplicarCambiosGaleria(crearMetadatosGaleriaVacios(), [
      { tipo: "CREAR_ALBUM", id: "a1", nombre: "San Valentín" },
      { tipo: "AGREGAR_A_ALBUM", albumId: "a1", rutas: ["t/x/1-foto.jpg"] },
      { tipo: "EDITAR_MEDIO", ruta: "t/x/1-foto.jpg", etiquetas: ["girasoles"] },
    ]);
    const m = medio("t/x/1-foto.jpg", { usos: [{ tipo: "PRODUCTO", id: "p", nombre: "Caja Corazón" }] });
    expect(medioCoincideBusquedaGaleria(m, meta, "valentin")).toBe(true);
    expect(medioCoincideBusquedaGaleria(m, meta, "corazon caja")).toBe(true);
    expect(medioCoincideBusquedaGaleria(m, meta, "girasol")).toBe(true);
    expect(medioCoincideBusquedaGaleria(m, meta, "tulipan")).toBe(false);
  });
});
