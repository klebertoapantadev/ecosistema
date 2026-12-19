import type { VarianteCatalogo } from "../acciones";

/**
 * Quita un sufijo previo `(Copia)` o `(Copia N)` para evitar nombres encadenados
 * como `Arco Floral (Copia) (Copia)`.
 */
function limpiarSufijoCopia(nombre: string): string {
  return String(nombre || "")
    .trim()
    .replace(/\s*\(copia(?:\s+\d+)?\)\s*$/i, "")
    .trim();
}

/**
 * Genera un nombre legible único para una copia de producto o variante:
 * `"Arco Floral"` -> `"Arco Floral (Copia)"`, `"Arco Floral (Copia 2)"`, etc.
 */
export function generarNombreCopiaUnico(
  nombreOriginal: string,
  nombresExistentes: readonly string[]
): string {
  const base = limpiarSufijoCopia(nombreOriginal) || "Producto";
  const existentesNorm = new Set(
    nombresExistentes.map((n) => String(n || "").trim().toLowerCase()).filter(Boolean)
  );
  const candidato1 = `${base} (Copia)`;
  if (!existentesNorm.has(candidato1.toLowerCase())) {
    return candidato1;
  }
  for (let i = 2; i <= 999; i += 1) {
    const cand = `${base} (Copia ${i})`;
    if (!existentesNorm.has(cand.toLowerCase())) {
      return cand;
    }
  }
  return `${base} (Copia ${Date.now().toString(36).slice(-4).toUpperCase()})`;
}

/**
 * Genera un SKU único a partir del SKU original, evitando colisiones con cualquier
 * SKU ya existente en el catálogo del negocio.
 */
export function generarSkuCopiaUnico(
  skuOriginal: string,
  skusExistentes: ReadonlySet<string>,
  sufijoFallback?: string
): string {
  const limpio = String(skuOriginal || "ITEM")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "-")
    .replace(/-C\d+$/i, "")
    .slice(0, 22);
  const base = limpio || "ITEM";
  const existentesUp = new Set(
    Array.from(skusExistentes).map((s) => String(s || "").trim().toUpperCase())
  );

  for (let i = 1; i <= 99; i += 1) {
    const cand = `${base}-C${i}`;
    if (!existentesUp.has(cand)) {
      return cand;
    }
  }
  const extra = (sufijoFallback || Date.now().toString(36).slice(-4)).toUpperCase();
  return `${base}-${extra}`;
}

/**
 * Clona profundamente un objeto JSON-serializable sin compartir referencias mutables.
 */
export function clonarDetalleJsonSeguro<T>(valor: T): T {
  if (valor === null || valor === undefined || typeof valor !== "object") {
    return valor;
  }
  try {
    return JSON.parse(JSON.stringify(valor)) as T;
  } catch {
    return Array.isArray(valor) ? ([...valor] as unknown as T) : ({ ...valor } as T);
  }
}

/**
 * Construye una copia fiel de una variante existente (precio, oferta, IVA, fotos,
 * receta, personalización floral, beneficios custom, escalas por volumen y demás metadatos)
 * con nuevo `var_id` temporal, nombre único y SKU único.
 */
export function construirVarianteDuplicada(
  varianteOriginal: VarianteCatalogo,
  params: {
    productoId: string;
    nombresExistentes: readonly string[];
    skusExistentes: ReadonlySet<string>;
    orden: number;
    nuevoNombreExplicito?: string;
  }
): VarianteCatalogo {
  const nombreCopia =
    params.nuevoNombreExplicito?.trim() ||
    generarNombreCopiaUnico(varianteOriginal.var_nombre || "Variante", params.nombresExistentes);
  const skuCopia = generarSkuCopiaUnico(varianteOriginal.var_sku || "VAR", params.skusExistentes);
  const detalleClonado = clonarDetalleJsonSeguro(varianteOriginal.var_detalle_variante || {});
  detalleClonado.orden = params.orden;

  const base = Number(varianteOriginal.var_precio || 0);
  const ivaPorc = Number(varianteOriginal.var_tarifa_iva_porcentaje ?? 0);
  const montoIva = Number(((base * ivaPorc) / 100).toFixed(2));
  const precioTotal = Number((base + montoIva).toFixed(2));

  return {
    ...varianteOriginal,
    var_id: `var-dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    var_producto_id: params.productoId,
    var_sku: skuCopia,
    var_nombre: nombreCopia,
    var_precio: base,
    var_precio_comparacion:
      varianteOriginal.var_precio_comparacion != null
        ? Number(varianteOriginal.var_precio_comparacion)
        : null,
    var_codigo_impuesto_sri:
      varianteOriginal.var_codigo_impuesto_sri || (ivaPorc > 0 ? "IVA_15" : "IVA_0"),
    var_tarifa_iva_porcentaje: ivaPorc,
    var_tipo_oferta: varianteOriginal.var_tipo_oferta || "REGULAR",
    var_activo: varianteOriginal.var_activo !== false,
    var_detalle_variante: detalleClonado,
    monto_iva: varianteOriginal.monto_iva ?? montoIva,
    precio_total: varianteOriginal.precio_total ?? precioTotal,
  };
}
