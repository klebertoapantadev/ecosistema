import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

/**
 * Genera una imagen guía PNG nítida (780×1040) del Link Único de Pago PagoPlux
 * resaltando el campo "Valor con impuestos" con el monto exacto a pagar, dejando
 * "Valor sin impuestos" en $0.00 e indicando adjuntar el comprobante para validar.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const montoRaw = Number((searchParams.get("monto") || "").replace(",", "."));
  const tieneMonto = Number.isFinite(montoRaw) && montoRaw > 0 && montoRaw < 100000;
  const montoTxt = tieneMonto ? montoRaw.toFixed(2) : "25.00";
  const etiquetaMonto = tieneMonto ? `$ ${montoTxt}` : "$ Monto a pagar";

  return new ImageResponse(
    (
      <div
        style={{
          width: "780px",
          height: "1040px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "38px 36px",
          background: "linear-gradient(180deg, #EAF6FC 0%, #F8FAFC 100%)",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Cabecera guía */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "10px",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 20px",
              borderRadius: "999px",
              background: "#173D2B",
              color: "#FFFFFF",
              fontSize: "20px",
              fontWeight: 800,
              letterSpacing: "0.04em",
            }}
          >
            GUÍA RÁPIDA · PAGO CON TARJETA (PAGOPLUX)
          </div>
          <div
            style={{
              fontSize: "28px",
              fontWeight: 800,
              color: "#0C4A6E",
              textAlign: "center",
            }}
          >
            {tieneMonto
              ? `Ingresa $${montoTxt} USD en "Valor con impuestos"`
              : 'Ingresa el valor total en "Valor con impuestos"'}
          </div>
        </div>

        {/* Tarjeta fiel de la pantalla de PagoPlux */}
        <div
          style={{
            width: "660px",
            background: "#FFFFFF",
            borderRadius: "28px",
            border: "2px solid #D6EAF4",
            boxShadow: "0 18px 40px rgba(12, 74, 110, 0.12)",
            padding: "36px 42px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "24px",
          }}
        >
          {/* Logo comercio */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "66px",
                height: "66px",
                borderRadius: "999px",
                background: "#0B5C7A",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "30px",
                fontWeight: 800,
              }}
            >
              T
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: "26px",
                fontWeight: 800,
                color: "#1E293B",
                lineHeight: 1.15,
              }}
            >
              <span>Tinkay Flores</span>
              <span>&amp; Eventos</span>
            </div>
          </div>

          <div
            style={{
              fontSize: "24px",
              fontWeight: 700,
              color: "#0097C4",
            }}
          >
            Ingrese el monto correspondiente
          </div>

          {/* CAMPO 1 DESTACADO: Valor con impuestos */}
          <div
            style={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "10px",
              padding: "18px 20px",
              borderRadius: "20px",
              background: "#E8F6FD",
              border: "3px solid #0B94D3",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <span style={{ fontSize: "22px", fontWeight: 800, color: "#0C4A6E" }}>
                Valor con impuestos
              </span>
              <span
                style={{
                  padding: "6px 14px",
                  borderRadius: "999px",
                  background: "#0B94D3",
                  color: "#FFFFFF",
                  fontSize: "18px",
                  fontWeight: 800,
                }}
              >
                PASO 1 · INGRESA AQUÍ
              </span>
            </div>

            <div
              style={{
                width: "100%",
                padding: "20px 24px",
                borderRadius: "16px",
                background: "#FFFFFF",
                border: "2.5px solid #0B94D3",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "44px",
                fontWeight: 800,
                color: "#0F172A",
              }}
            >
              {etiquetaMonto}
            </div>
          </div>

          {/* CAMPO 2: Valor sin impuestos (en $0.00) */}
          <div
            style={{
              width: "100%",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "8px",
              opacity: 0.78,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <span style={{ fontSize: "20px", fontWeight: 600, color: "#64748B" }}>
                Valor sin impuestos
              </span>
              <span
                style={{
                  padding: "4px 12px",
                  borderRadius: "999px",
                  background: "#F1F5F9",
                  color: "#475569",
                  fontSize: "16px",
                  fontWeight: 700,
                }}
              >
                Dejar en $ 0.00
              </span>
            </div>

            <div
              style={{
                width: "100%",
                padding: "16px 24px",
                borderRadius: "16px",
                background: "#EFF7FA",
                border: "2px solid #B5DCE9",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "34px",
                fontWeight: 700,
                color: "#64748B",
              }}
            >
              $ 0.00
            </div>
          </div>

          {/* Botón Aceptar */}
          <div
            style={{
              width: "100%",
              padding: "18px 24px",
              borderRadius: "14px",
              background: "#0B94D3",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: 800,
            }}
          >
            PASO 2 · Pulsa &quot;Aceptar&quot; y paga con tu tarjeta
          </div>

          <div style={{ display: "flex", fontSize: "18px", color: "#64748B", gap: "6px" }}>
            <span>powered by</span>
            <span style={{ color: "#0B94D3", fontWeight: 800 }}>pagoplux</span>
          </div>
        </div>

        {/* Pie: paso 3 comprobante */}
        <div
          style={{
            width: "660px",
            padding: "18px 24px",
            borderRadius: "16px",
            background: "#ECFDF5",
            border: "2px solid #86EFAC",
            color: "#166534",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            fontSize: "21px",
            fontWeight: 800,
          }}
        >
          PASO 3 · Envía o sube tu comprobante para validar y procesar tu orden
        </div>
      </div>
    ),
    {
      width: 780,
      height: 1040,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    }
  );
}
