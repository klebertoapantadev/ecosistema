import { serializarJsonLd } from '@eco/comercio';

/** Datos estructurados (schema.org) para buscadores y asistentes de IA. */
export function DatosEstructurados({ datos }: { datos: unknown | unknown[] | null | undefined }) {
  const lista = (Array.isArray(datos) ? datos : [datos]).filter(Boolean);
  if (lista.length === 0) return null;
  return (
    <>
      {lista.map((d, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializarJsonLd(d) }}
        />
      ))}
    </>
  );
}
