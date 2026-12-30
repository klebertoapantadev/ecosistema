import { AvisoCargaPanel } from "./AvisoCargaPanel";

// Esqueleto que se muestra al instante mientras el servidor arma la vista del panel.
// Reemplaza la pantalla "congelada" al cambiar de módulo (los Links del menú ya no
// precargan cada página en segundo plano: ver NavegacionPanelLateral).
export default function CargandoPanelTinkay() {
  const bloque = (alto: number, ancho: string = "100%") => ({
    height: `${alto}px`,
    width: ancho,
    borderRadius: "12px",
    background: "#EFEBE4",
  });

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Cargando módulo"
      className="esqueleto-panel-tinkay"
      style={{
        width: "100%",
        maxWidth: "1180px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        gap: "14px",
      }}
    >
      <AvisoCargaPanel />
      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <div style={bloque(20, "min(320px, 70%)")} />
        <div style={bloque(12, "min(520px, 90%)")} />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
          gap: "12px",
        }}
      >
        <div style={bloque(88)} />
        <div style={bloque(88)} />
        <div style={bloque(88)} />
      </div>
      <div style={bloque(320)} />
    </div>
  );
}
