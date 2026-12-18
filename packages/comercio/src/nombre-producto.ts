// Formateo de nombres de producto sin dependencias pesadas: lo usa el checkout del
// navegador sin arrastrar pdf-lib (~400 KB) a la carga inicial de la tienda.

/**
 * Evita etiquetas duplicadas como `Box (XXXL) (Box (XXXL))` cuando el nombre del
 * producto ya incluye el nombre de la variante o ambos coinciden.
 */
export function formatearNombreProductoConVariante(
  nombre: string | null | undefined,
  variante?: string | null
): string {
  const nom = String(nombre ?? "").trim();
  const vari = String(variante ?? "").trim();
  if (!vari) return nom || "Arreglo floral";
  if (!nom) return vari;
  const normNom = nom.toLowerCase().replace(/\s+/g, " ");
  const normVar = vari.toLowerCase().replace(/\s+/g, " ");
  if (
    normNom === normVar ||
    normNom.includes(normVar) ||
    normVar === "estándar" ||
    normVar === "estandar" ||
    normVar === "única" ||
    normVar === "unica" ||
    normVar === "default"
  ) {
    return nom;
  }
  if (normVar.includes(normNom)) {
    return vari;
  }
  return `${nom} · ${vari}`;
}
