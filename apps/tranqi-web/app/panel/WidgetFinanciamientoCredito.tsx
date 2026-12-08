"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  CheckCircle2,
  Scale,
  Calendar,
  ShieldCheck,
  ArrowLeft,
  ShoppingBag,
} from "lucide-react";

const PLAZOS_DIFERIDO = [3, 6, 9, 12] as const;
const MONTOS_RAPIDOS = [150, 300, 600, 1200] as const;

/**
 * Widget informativo y simulador referencial de pagos diferidos con tarjeta de crédito
 * para servicios profesionales y trámites jurídicos de Tranqi (plazos de 3, 6, 9 y 12 meses).
 */
export function WidgetFinanciamientoCredito() {
  const [montoTexto, setMontoTexto] = useState<string>("300");
  const [plazoActivo, setPlazoActivo] = useState<number>(6);

  const montoNumerico = Number(montoTexto);
  const montoValido = Number.isFinite(montoNumerico) && montoNumerico > 0 ? montoNumerico : 0;

  const formatearUsd = (valor: number): string =>
    new Intl.NumberFormat("es-EC", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(valor);

  return (
    <div
      style={{
        background: "var(--cf-ffffff, #ffffff)",
        borderRadius: "20px",
        border: "1px solid var(--linea)",
        padding: "32px 28px",
        boxShadow: "0 10px 30px rgba(80, 0, 186, 0.06)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        maxWidth: "820px",
        margin: "0 auto",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Banda decorativa superior */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "6px",
          background: "linear-gradient(90deg, var(--violeta, #5000BA) 0%, #0E6648 100%)",
        }}
      />

      {/* Ícono principal */}
      <div
        style={{
          width: "68px",
          height: "68px",
          borderRadius: "20px",
          background: "var(--acento-diluido)",
          border: "1.5px solid var(--acento-linea)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: "16px",
          boxShadow: "0 6px 16px rgba(80, 0, 186, 0.12)",
        }}
      >
        <CreditCard size={32} color="var(--violeta, #5000BA)" strokeWidth={1.8} />
      </div>

      {/* Píldora de estado activo */}
      <div
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          background: "var(--exito-diluido)",
          border: "1px solid var(--exito-linea)",
          color: "var(--exito-texto)",
          padding: "5px 14px",
          borderRadius: "999px",
          fontSize: "0.74rem",
          fontWeight: 800,
          textTransform: "uppercase",
          letterSpacing: "0.06em",
          marginBottom: "14px",
        }}
      >
        <CheckCircle2 size={13} color="var(--esmeralda, #0E6648)" />
        <span>Disponible · Tarjeta de Crédito</span>
      </div>

      {/* Título principal y subtítulo */}
      <h2
        style={{
          fontSize: "1.45rem",
          fontWeight: 900,
          color: "var(--texto)",
          margin: "0 0 10px 0",
          letterSpacing: "-0.02em",
          lineHeight: 1.25,
        }}
      >
        Difiere tus servicios profesionales y trámites jurídicos
      </h2>

      <p
        style={{
          fontSize: "0.94rem",
          color: "var(--texto-2)",
          lineHeight: 1.6,
          maxWidth: "600px",
          margin: "0 0 24px 0",
        }}
      >
        Paga tus honorarios legales, asesorías y trámites jurídicos a 3, 6, 9 o 12 meses de plazo con tu tarjeta de crédito.
      </p>

      {/* Sección de plazos y calculadora referencial */}
      <div
        style={{
          width: "100%",
          background: "var(--fondo-suave)",
          border: "1px solid var(--linea)",
          borderRadius: "16px",
          padding: "20px",
          marginBottom: "22px",
          textAlign: "left",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "14px",
          }}
        >
          <div>
            <h3
              style={{
                fontSize: "0.95rem",
                fontWeight: 800,
                color: "var(--texto)",
                margin: "0 0 2px 0",
              }}
            >
              Plazos disponibles con tarjeta de crédito
            </h3>
            <span style={{ fontSize: "0.78rem", color: "var(--texto-suave)" }}>
              Ingresa un valor estimado para calcular tu cuota mensual referencial
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <label
              htmlFor="monto-credito-referencial"
              style={{ fontSize: "0.78rem", fontWeight: 700, color: "var(--texto-2)" }}
            >
              Monto (USD):
            </label>
            <input
              id="monto-credito-referencial"
              type="number"
              min={1}
              step={10}
              value={montoTexto}
              onChange={(e) => setMontoTexto(e.target.value)}
              aria-label="Monto estimado del servicio o trámite en dólares"
              style={{
                width: "110px",
                padding: "7px 10px",
                borderRadius: "10px",
                border: "1px solid var(--linea-fuerte)",
                background: "var(--cf-ffffff, #ffffff)",
                color: "var(--texto)",
                fontSize: "0.9rem",
                fontWeight: 700,
                textAlign: "right",
              }}
            />
          </div>
        </div>

        {/* Chips de montos rápidos */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "16px",
          }}
        >
          {MONTOS_RAPIDOS.map((monto) => {
            const seleccionado = montoNumerico === monto;
            return (
              <button
                key={monto}
                type="button"
                onClick={() => setMontoTexto(String(monto))}
                title={`Simular cuotas para ${formatearUsd(monto)}`}
                aria-label={`Simular cuotas para ${monto} dólares`}
                style={{
                  padding: "5px 12px",
                  borderRadius: "999px",
                  border: seleccionado
                    ? "1.5px solid var(--violeta, #5000BA)"
                    : "1px solid var(--linea-fuerte)",
                  background: seleccionado ? "var(--acento-diluido)" : "var(--cf-ffffff, #ffffff)",
                  color: seleccionado ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--texto-2)",
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {monto === 1200 ? "$1.200" : `$${monto}`}
              </button>
            );
          })}
        </div>

        {/* Grilla de 4 tarjetas de plazo */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: "12px",
            marginBottom: "12px",
          }}
        >
          {PLAZOS_DIFERIDO.map((plazo) => {
            const activo = plazoActivo === plazo;
            const cuota = montoValido > 0 ? montoValido / plazo : 0;
            return (
              <button
                key={plazo}
                type="button"
                onClick={() => setPlazoActivo(plazo)}
                aria-pressed={activo}
                title={`Seleccionar plazo referencial de ${plazo} meses`}
                aria-label={`Plazo de ${plazo} meses: cuota referencial ${formatearUsd(cuota)} por mes`}
                style={{
                  textAlign: "left",
                  padding: "14px",
                  borderRadius: "14px",
                  border: activo
                    ? "2px solid var(--violeta, #5000BA)"
                    : "1px solid var(--linea)",
                  background: activo ? "var(--acento-diluido)" : "var(--cf-ffffff, #ffffff)",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  boxShadow: activo ? "0 4px 12px rgba(80, 0, 186, 0.12)" : "none",
                }}
              >
                <span
                  style={{
                    fontSize: "0.85rem",
                    fontWeight: 800,
                    color: activo ? "var(--ct-5000ba, var(--violeta, #5000BA))" : "var(--texto)",
                  }}
                >
                  {plazo} meses
                </span>
                <span
                  style={{
                    fontSize: "1.08rem",
                    fontWeight: 900,
                    color: "var(--texto)",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {formatearUsd(cuota)} <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "var(--texto-suave)" }}>/ mes</span>
                </span>
                <span style={{ fontSize: "0.72rem", color: "var(--texto-suave)" }}>
                  Pago diferido con tarjeta
                </span>
              </button>
            );
          })}
        </div>

        <p
          style={{
            fontSize: "0.73rem",
            color: "var(--texto-suave)",
            margin: 0,
            lineHeight: 1.45,
          }}
        >
          * Valor referencial sin incluir intereses ni cargos financieros que puedan aplicar según tu banco emisor y tarjeta de crédito.
        </p>
      </div>

      {/* 3 tarjetas informativas de beneficios */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "12px",
          width: "100%",
          marginBottom: "18px",
          textAlign: "left",
        }}
      >
        <div
          style={{
            background: "var(--fondo-suave)",
            border: "1px solid var(--linea)",
            borderRadius: "12px",
            padding: "14px",
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
          }}
        >
          <Scale size={18} color="#0E6648" style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ display: "block", fontSize: "0.82rem", color: "var(--texto)", marginBottom: "3px" }}>
              Servicios y Trámites
            </strong>
            <span style={{ fontSize: "0.76rem", color: "var(--texto-suave)", lineHeight: 1.4, display: "block" }}>
              Aplica para asesorías legales, patrocinios, redacción de documentos y trámites jurídicos.
            </span>
          </div>
        </div>

        <div
          style={{
            background: "var(--fondo-suave)",
            border: "1px solid var(--linea)",
            borderRadius: "12px",
            padding: "14px",
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
          }}
        >
          <Calendar size={18} color="var(--violeta, #5000BA)" style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ display: "block", fontSize: "0.82rem", color: "var(--texto)", marginBottom: "3px" }}>
              Plazos de 3, 6, 9 y 12 Meses
            </strong>
            <span style={{ fontSize: "0.76rem", color: "var(--texto-suave)", lineHeight: 1.4, display: "block" }}>
              Elige el plazo más cómodo para tu presupuesto directamente al pagar con tu tarjeta de crédito.
            </span>
          </div>
        </div>

        <div
          style={{
            background: "var(--fondo-suave)",
            border: "1px solid var(--linea)",
            borderRadius: "12px",
            padding: "14px",
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
          }}
        >
          <ShieldCheck size={18} color="#0E6648" style={{ flexShrink: 0, marginTop: "2px" }} />
          <div>
            <strong style={{ display: "block", fontSize: "0.82rem", color: "var(--texto)", marginBottom: "3px" }}>
              Pago Seguro en Línea
            </strong>
            <span style={{ fontSize: "0.76rem", color: "var(--texto-suave)", lineHeight: 1.4, display: "block" }}>
              Transacción digital protegida con respaldo inmediato y comprobante disponible en tu panel.
            </span>
          </div>
        </div>
      </div>

      {/* Franja compacta: ¿Cómo diferir tu pago? */}
      <div
        style={{
          width: "100%",
          background: "var(--fondo-suave)",
          border: "1px solid var(--linea)",
          borderRadius: "12px",
          padding: "12px 16px",
          marginBottom: "24px",
          textAlign: "left",
        }}
      >
        <div
          style={{
            fontSize: "0.76rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            color: "var(--ct-5000ba, var(--violeta, #5000BA))",
            marginBottom: "8px",
          }}
        >
          ¿Cómo diferir tu pago?
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "10px",
            fontSize: "0.78rem",
            color: "var(--texto-2)",
            fontWeight: 600,
          }}
        >
          <div>1. Elige tu servicio o trámite</div>
          <div>2. Paga con tarjeta de crédito</div>
          <div>3. Selecciona 3, 6, 9 o 12 meses</div>
        </div>
      </div>

      {/* Botones de acción concisos */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <Link
          href="/panel"
          className="btn-responsive-accion"
          title="Volver al inicio del panel"
          aria-label="Volver al inicio del panel"
          style={{
            background: "var(--fondo-suave)",
            border: "1px solid var(--linea-fuerte)",
            color: "var(--texto-2)",
            padding: "10px 18px",
            borderRadius: "12px",
            fontSize: "0.85rem",
            fontWeight: 700,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <ArrowLeft size={16} />
          <span className="btn-texto-responsive">Volver al Inicio</span>
        </Link>

        <Link
          href="/panel/productos-servicios"
          className="btn-responsive-accion"
          title="Ver servicios profesionales y trámites jurídicos"
          aria-label="Ver servicios profesionales y trámites jurídicos"
          style={{
            background: "var(--violeta, #5000BA)",
            border: "1px solid var(--violeta, #5000BA)",
            color: "#ffffff",
            padding: "10px 18px",
            borderRadius: "12px",
            fontSize: "0.85rem",
            fontWeight: 800,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            boxShadow: "0 4px 12px rgba(80, 0, 186, 0.2)",
          }}
        >
          <ShoppingBag size={16} />
          <span className="btn-texto-responsive">Ver Servicios</span>
        </Link>

        <Link
          href="/panel/agendar"
          className="btn-responsive-accion"
          title="Agendar una cita con un abogado especialista"
          aria-label="Agendar una cita con un abogado especialista"
          style={{
            background: "var(--exito-diluido)",
            border: "1px solid var(--exito-linea)",
            color: "var(--exito-texto)",
            padding: "10px 18px",
            borderRadius: "12px",
            fontSize: "0.85rem",
            fontWeight: 800,
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <Calendar size={16} />
          <span className="btn-texto-responsive">Agendar Cita</span>
        </Link>
      </div>
    </div>
  );
}
