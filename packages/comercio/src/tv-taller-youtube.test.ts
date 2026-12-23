import { describe, expect, it } from "vitest";
import { clasificarErrorYoutubeTv, leerPermisoEmbedYoutube, mensajeErrorYoutubeTv } from "./operaciones-taller";

describe("Pantalla TV: errores del reproductor de YouTube", () => {
  it("distingue disquera, video inexistente y navegador de la TV", () => {
    expect(clasificarErrorYoutubeTv(150)).toBe("DUENO_BLOQUEA");
    expect(clasificarErrorYoutubeTv(101)).toBe("DUENO_BLOQUEA");
    expect(clasificarErrorYoutubeTv(100)).toBe("NO_EXISTE");
    expect(clasificarErrorYoutubeTv(5)).toBe("NAVEGADOR_TV");
    expect(clasificarErrorYoutubeTv(153)).toBe("NAVEGADOR_TV");
    expect(clasificarErrorYoutubeTv(null)).toBe("DESCONOCIDO");
  });

  it("si el reproductor no carga (pantalla negra) lo dice y propone reintentar", () => {
    expect(clasificarErrorYoutubeTv(-1)).toBe("NO_CARGO");
    expect(mensajeErrorYoutubeTv(-1)).toContain("Reintentar");
  });

  it("el error 5 ya no dice que la disquera bloqueó el video", () => {
    expect(mensajeErrorYoutubeTv(5)).not.toMatch(/disquera/i);
    expect(mensajeErrorYoutubeTv(5, 2)).toContain("navegador de esta TV");
    expect(mensajeErrorYoutubeTv(150)).toContain("disquera");
  });

  it("la búsqueda solo descarta videos que YouTube marca como no incrustables", () => {
    expect(leerPermisoEmbedYoutube('..."playableInEmbed":true...')).toBe(true);
    expect(leerPermisoEmbedYoutube('..."playableInEmbed":false...')).toBe(false);
    // Control anti-robots de YouTube: no se sabe → no se descarta
    expect(leerPermisoEmbedYoutube("<html>Sign in to confirm you're not a bot</html>")).toBeNull();
  });
});
