"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  User,
} from "lucide-react";
import {
  obtenerFechaHoraEcuador,
  resolverHorariosRepartoParaFecha,
  type ConfiguracionLogisticaNegocio,
} from "../logistica";
import {
  actualizarDatosEntregaPostPagoAction,
  confirmarDatosEntregaClienteAction,
  solicitarCambioEntregaClienteAction,
} from "../acciones-operaciones-taller";
import { formatearFechaConDiaSemanaEspanol, franjaHoraEnTextoNatural } from "../omnicanal";

export type PasoConfirmarEntrega = 1 | 2 | 3 | 4;

const COLOR_PRIMARIO = "#2D4734";
const TEXTO = "#1F1C19";
const TEXTO_SUAVE = "#57524C";
const BORDE = "#E6E2DA";

const estiloTarjeta: React.CSSProperties = {
  width: "100%",
  maxWidth: "480px",
  boxSizing: "border-box",
  backgroundColor: "#FFFFFF",
  color: TEXTO,
  borderRadius: "18px",
  border: `1px solid ${BORDE}`,
  boxShadow: "0 10px 28px rgba(31, 28, 25, 0.08)",
  padding: "18px 16px",
  display: "flex",
  flexDirection: "column",
  gap: "14px",
};

// 16px evita que iOS haga zoom al tocar el campo.
const estiloCampo: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  borderRadius: "11px",
  border: "1px solid #D6D1C7",
  backgroundColor: "#FFFFFF",
  color: TEXTO,
  fontSize: "16px",
  fontFamily: "inherit",
};

const estiloEtiqueta: React.CSSProperties = {
  display: "block",
  fontSize: "0.82rem",
  fontWeight: 700,
  color: TEXTO_SUAVE,
  marginBottom: "5px",
};

function BotonPrincipal(props: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  cargando?: boolean;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled || props.cargando}
      style={{
        width: "100%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "8px",
        padding: "14px 16px",
        borderRadius: "13px",
        border: "none",
        backgroundColor: props.color || COLOR_PRIMARIO,
        color: "#FFFFFF",
        fontSize: "1rem",
        fontWeight: 800,
        cursor: props.cargando ? "wait" : props.disabled ? "not-allowed" : "pointer",
        opacity: props.disabled ? 0.6 : 1,
      }}
    >
      {props.cargando ? <Loader2 size={17} /> : null}
      {props.children}
    </button>
  );
}

/** Navegación arriba de cada paso (mismo estilo que el paso Tarjeta), visible sin desplazarse. */
function BarraNavegacionPaso(props: {
  atras: { texto: string; onClick: () => void };
  siguiente: { contenido: React.ReactNode; onClick: () => void; cargando?: boolean; disabled?: boolean };
  error?: string | null;
}) {
  return (
    <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", gap: "8px", alignItems: "stretch" }}>
        <button
          type="button"
          onClick={props.atras.onClick}
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "4px",
            padding: "10px 14px",
            minHeight: "46px",
            borderRadius: "14px",
            border: "1px solid rgba(245, 239, 230, 0.24)",
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            color: "#F5EFE6",
            fontSize: "0.88rem",
            fontWeight: 700,
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          <ChevronLeft size={16} /> {props.atras.texto}
        </button>
        <button
          type="button"
          onClick={props.siguiente.onClick}
          disabled={props.siguiente.disabled || props.siguiente.cargando}
          style={{
            flex: 1,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            padding: "10px 12px",
            minHeight: "46px",
            borderRadius: "14px",
            border: "none",
            backgroundColor: "#4ADE80",
            color: "#0F2A1A",
            fontSize: "0.95rem",
            fontWeight: 800,
            cursor: props.siguiente.cargando ? "wait" : "pointer",
            opacity: props.siguiente.disabled ? 0.6 : 1,
            whiteSpace: "nowrap",
          }}
        >
          {props.siguiente.cargando ? <Loader2 size={17} /> : null}
          {props.siguiente.contenido}
        </button>
      </div>
      {props.error ? (
        <div
          role="alert"
          style={{
            padding: "9px 12px",
            borderRadius: "11px",
            backgroundColor: "rgba(254, 202, 202, 0.16)",
            border: "1px solid rgba(254, 202, 202, 0.45)",
            color: "#FECACA",
            fontSize: "0.85rem",
            fontWeight: 600,
          }}
        >
          {props.error}
        </div>
      ) : null}
    </div>
  );
}

function ContenedorPaso(props: { barra: React.ReactNode; children: React.ReactNode }) {
  return (
    <div style={{ width: "100%", maxWidth: "480px", display: "flex", flexDirection: "column", gap: "12px" }}>
      {props.barra}
      {props.children}
    </div>
  );
}

function BotonSecundario(props: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        padding: "12px 14px",
        borderRadius: "12px",
        border: `1px solid ${BORDE}`,
        backgroundColor: "#FFFFFF",
        color: TEXTO,
        fontSize: "0.92rem",
        fontWeight: 700,
        cursor: "pointer",
      }}
    >
      {props.children}
    </button>
  );
}

function Aviso(props: { tipo: "error" | "ok" | "atencion"; children: React.ReactNode }) {
  const colores =
    props.tipo === "error"
      ? { fondo: "#FEF2F2", borde: "#FECACA", texto: "#B91C1C" }
      : props.tipo === "ok"
        ? { fondo: "#DCFCE7", borde: "#86EFAC", texto: "#166534" }
        : { fondo: "#FFFBEB", borde: "#FCD34D", texto: "#92400E" };
  return (
    <div
      role={props.tipo === "error" ? "alert" : "status"}
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: "8px",
        padding: "10px 12px",
        borderRadius: "11px",
        backgroundColor: colores.fondo,
        border: `1px solid ${colores.borde}`,
        color: colores.texto,
        fontSize: "0.86rem",
        fontWeight: 600,
        lineHeight: 1.45,
      }}
    >
      {props.tipo === "ok" ? (
        <Check size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
      ) : (
        <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
      )}
      <span>{props.children}</span>
    </div>
  );
}

/** Pasos del asistente: 1 Tarjeta · 2 Quién recibe · 3 Resumen. */
export function IndicadorPasosEntrega(props: {
  paso: PasoConfirmarEntrega;
  esCondolencias: boolean;
  onIr: (paso: PasoConfirmarEntrega) => void;
  oscuro?: boolean;
}) {
  const pasos: Array<{ n: PasoConfirmarEntrega; etiqueta: string }> = [
    { n: 1, etiqueta: "Tarjeta" },
    { n: 2, etiqueta: props.esCondolencias ? "Datos" : "Quién recibe" },
    { n: 3, etiqueta: "Resumen" },
  ];
  const pasoVisible = Math.min(props.paso, 3);
  return (
    <nav
      aria-label="Pasos para confirmar la entrega"
      style={{ width: "100%", maxWidth: "480px", display: "flex", gap: "6px" }}
    >
      {pasos.map((p) => {
        const activo = p.n === pasoVisible;
        const hecho = p.n < pasoVisible || props.paso === 4;
        return (
          <button
            key={p.n}
            type="button"
            onClick={() => (p.n <= pasoVisible || props.paso === 4 ? props.onIr(p.n) : undefined)}
            aria-current={activo ? "step" : undefined}
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "5px",
              padding: "0",
              border: "none",
              background: "transparent",
              cursor: p.n <= pasoVisible ? "pointer" : "default",
              color: props.oscuro
                ? activo || hecho
                  ? "#FFFFFF"
                  : "rgba(255,255,255,0.55)"
                : activo || hecho
                  ? TEXTO
                  : "#A8A29E",
            }}
          >
            <span
              style={{
                width: "100%",
                height: "4px",
                borderRadius: "999px",
                backgroundColor: activo || hecho ? "#4ADE80" : props.oscuro ? "rgba(255,255,255,0.18)" : "#E7E5E4",
              }}
            />
            <span style={{ fontSize: "0.76rem", fontWeight: activo ? 800 : 600 }}>
              {hecho && !activo ? "✓ " : `${p.n}. `}
              {p.etiqueta}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export interface PropsAsistenteConfirmarEntregaTarjeta {
  paso: Exclude<PasoConfirmarEntrega, 1>;
  onCambiarPaso: (paso: PasoConfirmarEntrega) => void;
  esCondolencias: boolean;
  negocio: string;
  tokenEdicion: string;
  bloqueadoEdicion: boolean;
  para: string;
  onCambiarPara: (valor: string) => void;
  telefonoInicial?: string;
  instruccionesIniciales?: string;
  envioAnonimoInicial?: boolean;
  retiroEnLocal?: boolean;
  fechaEntrega?: string;
  franjaHoraria?: string;
  ubicacionEntrega?: string | null;
  enlaceMapa?: string | null;
  entregaConfirmadaEn?: string | null;
  configLogistica: ConfiguracionLogisticaNegocio;
  whatsappRetornoUrl?: string | null;
}

/**
 * Asistente para que el cliente valide su entrega después de editar la tarjeta:
 * 2) quién recibe (se cambia libremente), 3) resumen con fecha, lugar y mapa (los cambios de fecha y
 * dirección se SOLICITAN al equipo), 4) confirmación y regreso a WhatsApp.
 */
export function AsistenteConfirmarEntregaTarjeta(props: PropsAsistenteConfirmarEntregaTarjeta) {
  const [telefono, setTelefono] = useState<string>(props.telefonoInicial || "");
  const [instrucciones, setInstrucciones] = useState<string>(props.instruccionesIniciales || "");
  const [envioAnonimo, setEnvioAnonimo] = useState<boolean>(Boolean(props.envioAnonimoInicial));
  const [guardandoReceptor, setGuardandoReceptor] = useState<boolean>(false);
  const [errorReceptor, setErrorReceptor] = useState<string | null>(null);
  const [receptorGuardado, setReceptorGuardado] = useState<string>(
    JSON.stringify([props.para, props.telefonoInicial || "", props.instruccionesIniciales || "", Boolean(props.envioAnonimoInicial)])
  );

  const [cambioAbierto, setCambioAbierto] = useState<null | "FECHA" | "DIRECCION">(null);
  const hoy = useMemo(() => obtenerFechaHoraEcuador().fecha, []);
  const [nuevaFecha, setNuevaFecha] = useState<string>(props.fechaEntrega || "");
  const horariosNuevaFecha = useMemo(
    () => resolverHorariosRepartoParaFecha(props.configLogistica, nuevaFecha || hoy),
    [props.configLogistica, nuevaFecha, hoy]
  );
  const [nuevaFranja, setNuevaFranja] = useState<string>(props.franjaHoraria || "");
  const [nuevaDireccion, setNuevaDireccion] = useState<string>("");
  const [enviandoSolicitud, setEnviandoSolicitud] = useState<boolean>(false);
  const [errorSolicitud, setErrorSolicitud] = useState<string | null>(null);
  const [solicitudesEnviadas, setSolicitudesEnviadas] = useState<Array<"FECHA" | "DIRECCION">>([]);

  const [confirmando, setConfirmando] = useState<boolean>(false);
  const [errorConfirmar, setErrorConfirmar] = useState<string | null>(null);
  const [whatsappEnviado, setWhatsappEnviado] = useState<boolean>(false);
  const [confirmadoEn, setConfirmadoEn] = useState<string | null>(props.entregaConfirmadaEn || null);

  const irA = (p: PasoConfirmarEntrega) => {
    props.onCambiarPaso(p);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const fechaTxt = props.fechaEntrega ? formatearFechaConDiaSemanaEspanol(props.fechaEntrega.slice(0, 10)) : "";
  const fechaTxtCap = fechaTxt ? fechaTxt.charAt(0).toUpperCase() + fechaTxt.slice(1) : "Por confirmar";
  const franjaBase = franjaHoraEnTextoNatural(props.franjaHoraria || "") || props.franjaHoraria || "";
  const franjaTxt = franjaBase ? franjaBase.charAt(0).toUpperCase() + franjaBase.slice(1) : "";
  const direccion = String(props.ubicacionEntrega || "")
    .replace(/^\s*entrega\s*\d+(?:[.,]\d+)?\s*km\s*[·,\-–]?\s*/i, "")
    .trim();
  const tieneGps = /^https?:\/\//i.test(String(props.enlaceMapa || "").trim());
  const urlMapa =
    String(props.enlaceMapa || "").trim() ||
    (direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${direccion}, Quito`)}` : "");

  const handleGuardarReceptor = async () => {
    setErrorReceptor(null);
    const firma = JSON.stringify([props.para, telefono, instrucciones, envioAnonimo]);
    if (props.bloqueadoEdicion || firma === receptorGuardado) {
      irA(3);
      return;
    }
    if (!props.para.trim()) {
      setErrorReceptor(
        props.esCondolencias
          ? "Escriba el nombre de la persona fallecida."
          : "Escriba el nombre de quien recibe el arreglo."
      );
      return;
    }
    setGuardandoReceptor(true);
    const res = await actualizarDatosEntregaPostPagoAction({
      tokenEdicion: props.tokenEdicion,
      negocio: props.negocio,
      destinatarioNombre: props.para.trim(),
      destinatarioTelefono: telefono.trim(),
      instruccionesEntrega: instrucciones.trim(),
      envioAnonimo,
    }).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intente de nuevo." }));
    setGuardandoReceptor(false);
    if (!res.ok) {
      setErrorReceptor(res.error || "No se pudo guardar. Intente de nuevo.");
      return;
    }
    setReceptorGuardado(firma);
    irA(3);
  };

  const handleEnviarSolicitud = async (tipo: "FECHA" | "DIRECCION") => {
    setErrorSolicitud(null);
    setEnviandoSolicitud(true);
    const res = await solicitarCambioEntregaClienteAction({
      tokenEdicion: props.tokenEdicion,
      tipo,
      fechaEntrega: tipo === "FECHA" ? nuevaFecha : null,
      franjaHoraria: tipo === "FECHA" ? nuevaFranja : null,
      direccion: tipo === "DIRECCION" ? nuevaDireccion : null,
    }).catch(() => ({ ok: false as const, error: "No se pudo enviar la solicitud." }));
    setEnviandoSolicitud(false);
    if (!res.ok) {
      setErrorSolicitud(res.error || "No se pudo enviar la solicitud.");
      return;
    }
    setSolicitudesEnviadas((prev) => (prev.includes(tipo) ? prev : [...prev, tipo]));
    setCambioAbierto(null);
  };

  const handleConfirmar = async () => {
    setErrorConfirmar(null);
    setConfirmando(true);
    const res = await confirmarDatosEntregaClienteAction({ tokenEdicion: props.tokenEdicion }).catch(() => ({
      ok: false as const,
      error: "No se pudo confirmar. Intente de nuevo.",
    }));
    setConfirmando(false);
    if (!res.ok) {
      setErrorConfirmar(res.error || "No se pudo confirmar. Intente de nuevo.");
      return;
    }
    setWhatsappEnviado(Boolean(res.whatsappEnviado));
    setConfirmadoEn(res.confirmadoEn || new Date().toISOString());
    irA(4);
  };

  const botonWhatsapp = (destacado: boolean) =>
    props.whatsappRetornoUrl ? (
      <a
        href={props.whatsappRetornoUrl}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "8px",
          width: "100%",
          boxSizing: "border-box",
          padding: "14px 16px",
          borderRadius: "13px",
          backgroundColor: destacado ? "#1F8F4E" : "#FFFFFF",
          border: destacado ? "none" : "1px solid #1F8F4E",
          color: destacado ? "#FFFFFF" : "#1F8F4E",
          fontSize: "1rem",
          fontWeight: 800,
          textDecoration: "none",
        }}
      >
        <MessageSquare size={17} />
        Volver a WhatsApp
      </a>
    ) : null;

  // ---------------------------------------------------------------- Paso 2: quién recibe
  if (props.paso === 2) {
    return (
      <ContenedorPaso
        barra={
          <BarraNavegacionPaso
            atras={{ texto: "Tarjeta", onClick: () => irA(1) }}
            siguiente={{
              contenido: (
                <>
                  Siguiente <ChevronRight size={17} />
                </>
              ),
              onClick: () => void handleGuardarReceptor(),
              cargando: guardandoReceptor,
            }}
            error={errorReceptor}
          />
        }
      >
      <section style={estiloTarjeta} aria-labelledby="titulo-paso-receptor">
        <div>
          <h2 id="titulo-paso-receptor" style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
            {props.esCondolencias ? "Datos del servicio" : "¿Quién recibe el arreglo?"}
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.88rem", color: TEXTO_SUAVE, lineHeight: 1.45 }}>
            {props.esCondolencias
              ? "Confirme el nombre de la persona fallecida y cualquier indicación para la entrega."
              : "Con estos datos nuestro repartidor entrega sin contratiempos. Puede cambiarlos cuando quiera."}
          </p>
        </div>

        {props.bloqueadoEdicion && (
          <Aviso tipo="atencion">
            Su pedido ya está en preparación o en camino. Para cambios, escríbanos por WhatsApp.
          </Aviso>
        )}

        <div>
          <label style={estiloEtiqueta} htmlFor="receptor-nombre">
            {props.esCondolencias ? "Nombre de la persona fallecida" : "Nombre de quien recibe"}
          </label>
          <input
            id="receptor-nombre"
            type="text"
            autoComplete="name"
            disabled={props.bloqueadoEdicion}
            value={props.para}
            onChange={(e) => props.onCambiarPara(e.target.value)}
            placeholder="Ej. Ana María López"
            style={estiloCampo}
          />
        </div>

        {!props.esCondolencias && (
          <div>
            <label style={estiloEtiqueta} htmlFor="receptor-telefono">
              Teléfono o WhatsApp de quien recibe
            </label>
            <input
              id="receptor-telefono"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              disabled={props.bloqueadoEdicion}
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Ej. 099 123 4567"
              style={estiloCampo}
            />
          </div>
        )}

        <div>
          <label style={estiloEtiqueta} htmlFor="receptor-instrucciones">
            Indicaciones para la entrega (opcional)
          </label>
          <textarea
            id="receptor-instrucciones"
            rows={3}
            disabled={props.bloqueadoEdicion}
            value={instrucciones}
            onChange={(e) => setInstrucciones(e.target.value)}
            placeholder="Ej. Casa esquinera de rejas blancas, departamento 3B, dejar en recepción, llamar antes de llegar…"
            style={{ ...estiloCampo, resize: "vertical" }}
          />
        </div>

        {!props.esCondolencias && (
          <fieldset style={{ border: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
            <legend style={{ ...estiloEtiqueta, marginBottom: "6px" }}>
              Si preguntan quién envía el arreglo…
            </legend>
            {[
              { valor: false, titulo: "Pueden decir quién lo envía", detalle: "Indicamos su nombre si la persona pregunta." },
              { valor: true, titulo: "Es una sorpresa anónima", detalle: "No daremos información de quién lo envía." },
            ].map((op) => {
              const activo = envioAnonimo === op.valor;
              return (
                <button
                  key={String(op.valor)}
                  type="button"
                  disabled={props.bloqueadoEdicion}
                  onClick={() => setEnvioAnonimo(op.valor)}
                  aria-pressed={activo}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "12px",
                    borderRadius: "12px",
                    border: activo ? `2px solid ${op.valor ? "#9D3B63" : COLOR_PRIMARIO}` : `1px solid ${BORDE}`,
                    backgroundColor: activo ? (op.valor ? "#FCE7F0" : "#ECF7F0") : "#FFFFFF",
                    color: TEXTO,
                    textAlign: "left",
                    cursor: props.bloqueadoEdicion ? "default" : "pointer",
                  }}
                >
                  {op.valor ? <EyeOff size={18} color="#9D3B63" /> : <User size={18} color={COLOR_PRIMARIO} />}
                  <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <strong style={{ fontSize: "0.92rem" }}>{op.titulo}</strong>
                    <span style={{ fontSize: "0.8rem", color: TEXTO_SUAVE }}>{op.detalle}</span>
                  </span>
                  {activo && <Check size={18} style={{ marginLeft: "auto" }} color={COLOR_PRIMARIO} />}
                </button>
              );
            })}
          </fieldset>
        )}

        {errorReceptor && <Aviso tipo="error">{errorReceptor}</Aviso>}

        <div style={{ display: "flex", gap: "8px" }}>
          <BotonSecundario onClick={() => irA(1)}>
            <ChevronLeft size={16} /> Tarjeta
          </BotonSecundario>
          <div style={{ flex: 1 }}>
            <BotonPrincipal onClick={() => void handleGuardarReceptor()} cargando={guardandoReceptor}>
              Siguiente <ChevronRight size={17} />
            </BotonPrincipal>
          </div>
        </div>
      </section>
      </ContenedorPaso>
    );
  }

  // ---------------------------------------------------------------- Paso 4: listo
  if (props.paso === 4) {
    return (
      <section style={{ ...estiloTarjeta, alignItems: "center", textAlign: "center" }}>
        <span
          aria-hidden="true"
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "999px",
            backgroundColor: "#DCFCE7",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={34} color="#166534" />
        </span>
        <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800 }}>¡Gracias! Sus datos quedaron confirmados</h2>
        <p style={{ margin: 0, fontSize: "0.92rem", color: TEXTO_SUAVE, lineHeight: 1.5 }}>
          {whatsappEnviado
            ? "Le enviamos por WhatsApp un enlace para revisar sus datos o solicitar un cambio cuando lo necesite."
            : "Puede volver a este mismo enlace para revisar sus datos o solicitar un cambio cuando lo necesite."}
        </p>
        {botonWhatsapp(true)}
        <button
          type="button"
          onClick={() => irA(3)}
          style={{
            border: "none",
            background: "transparent",
            color: COLOR_PRIMARIO,
            fontSize: "0.9rem",
            fontWeight: 700,
            textDecoration: "underline",
            cursor: "pointer",
          }}
        >
          Ver resumen de la entrega
        </button>
      </section>
    );
  }

  // ---------------------------------------------------------------- Paso 3: resumen
  const bloque = (titulo: string, icono: React.ReactNode, contenido: React.ReactNode) => (
    <div
      style={{
        border: `1px solid ${BORDE}`,
        borderRadius: "14px",
        padding: "12px",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        backgroundColor: "#FBFAF8",
      }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          fontSize: "0.78rem",
          fontWeight: 800,
          color: COLOR_PRIMARIO,
          textTransform: "uppercase",
          letterSpacing: "0.03em",
        }}
      >
        {icono}
        {titulo}
      </span>
      {contenido}
    </div>
  );

  const enlaceCambio = (texto: string, tipo: "FECHA" | "DIRECCION") =>
    solicitudesEnviadas.includes(tipo) ? (
      <Aviso tipo="ok">Recibimos su solicitud. Un asesor se la confirmará por WhatsApp.</Aviso>
    ) : cambioAbierto === tipo ? null : (
      <button
        type="button"
        onClick={() => {
          setErrorSolicitud(null);
          setCambioAbierto(tipo);
        }}
        style={{
          alignSelf: "flex-start",
          display: "inline-flex",
          alignItems: "center",
          gap: "5px",
          border: "none",
          background: "transparent",
          padding: 0,
          color: COLOR_PRIMARIO,
          fontSize: "0.88rem",
          fontWeight: 700,
          textDecoration: "underline",
          cursor: "pointer",
        }}
      >
        <Pencil size={14} /> {texto}
      </button>
    );

  return (
    <ContenedorPaso
      barra={
        <BarraNavegacionPaso
          atras={{ texto: "Atrás", onClick: () => irA(2) }}
          siguiente={{
            contenido: (
              <>
                <Check size={17} /> {confirmadoEn ? "Confirmar de nuevo" : "Confirmo mis datos"}
              </>
            ),
            onClick: () => void handleConfirmar(),
            cargando: confirmando,
          }}
          error={errorConfirmar}
        />
      }
    >
    <section style={estiloTarjeta} aria-labelledby="titulo-paso-resumen">
      <div>
        <h2 id="titulo-paso-resumen" style={{ margin: 0, fontSize: "1.15rem", fontWeight: 800 }}>
          Revise su entrega
        </h2>
        <p style={{ margin: "4px 0 0", fontSize: "0.88rem", color: TEXTO_SUAVE, lineHeight: 1.45 }}>
          Verifique que todo esté correcto y confirme.
        </p>
      </div>

      {confirmadoEn && (
        <Aviso tipo="ok">
          Datos confirmados el{" "}
          {new Date(confirmadoEn).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" })}.
        </Aviso>
      )}

      {bloque(
        "Fecha y horario",
        <Calendar size={15} />,
        <>
          <strong style={{ fontSize: "1.02rem" }}>{fechaTxtCap}</strong>
          {franjaTxt && <span style={{ fontSize: "0.92rem", color: TEXTO_SUAVE }}>{franjaTxt}</span>}
          {cambioAbierto === "FECHA" && (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
              <div>
                <label style={estiloEtiqueta} htmlFor="nueva-fecha">
                  Nueva fecha
                </label>
                <input
                  id="nueva-fecha"
                  type="date"
                  min={hoy}
                  value={nuevaFecha}
                  onChange={(e) => {
                    const f = e.target.value;
                    setNuevaFecha(f);
                    const h = resolverHorariosRepartoParaFecha(props.configLogistica, f);
                    if (h.franjas.length > 0 && !h.franjas.some((x) => x.etiqueta === nuevaFranja)) {
                      setNuevaFranja(h.franjas[0]!.etiqueta);
                    }
                  }}
                  style={estiloCampo}
                />
              </div>
              <div>
                <label style={estiloEtiqueta} htmlFor="nueva-franja">
                  Horario
                </label>
                <select
                  id="nueva-franja"
                  value={nuevaFranja}
                  onChange={(e) => setNuevaFranja(e.target.value)}
                  disabled={horariosNuevaFecha.franjas.length === 0}
                  style={estiloCampo}
                >
                  {horariosNuevaFecha.franjas.map((f) => (
                    <option key={f.id} value={f.etiqueta}>
                      {franjaHoraEnTextoNatural(f.etiqueta) || f.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
              <Aviso tipo="atencion">
                El cambio de fecha u horario se coordina con un asesor y queda sujeto a confirmación. Mientras
                tanto, se mantiene la fecha actual.
              </Aviso>
              <div style={{ display: "flex", gap: "8px" }}>
                <BotonSecundario onClick={() => setCambioAbierto(null)}>Cancelar</BotonSecundario>
                <div style={{ flex: 1 }}>
                  <BotonPrincipal
                    onClick={() => void handleEnviarSolicitud("FECHA")}
                    cargando={enviandoSolicitud}
                    disabled={!nuevaFecha || horariosNuevaFecha.franjas.length === 0}
                  >
                    Enviar solicitud
                  </BotonPrincipal>
                </div>
              </div>
            </div>
          )}
          {enlaceCambio("Solicitar cambio de fecha u hora", "FECHA")}
        </>
      )}

      {bloque(
        props.esCondolencias ? "Lugar de los servicios" : "Lugar de entrega",
        <MapPin size={15} />,
        props.retiroEnLocal ? (
          <strong style={{ fontSize: "1rem" }}>Retiro en nuestra tienda</strong>
        ) : (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
              <span style={{ fontSize: "0.74rem", fontWeight: 700, color: TEXTO_SUAVE }}>Dirección</span>
              {direccion ? (
                <strong style={{ fontSize: "0.98rem", lineHeight: 1.4 }}>{direccion}</strong>
              ) : (
                <strong style={{ fontSize: "0.95rem", lineHeight: 1.4, color: "#B45309" }}>
                  Aún no tenemos la dirección de entrega
                </strong>
              )}
            </div>
            {instrucciones.trim() && (
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "0.74rem", fontWeight: 700, color: TEXTO_SUAVE }}>
                  Referencias e indicaciones
                </span>
                <span style={{ fontSize: "0.9rem", lineHeight: 1.4 }}>{instrucciones.trim()}</span>
              </div>
            )}
            {!props.esCondolencias && (
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <span style={{ fontSize: "0.74rem", fontWeight: 700, color: TEXTO_SUAVE }}>Ubicación en el mapa</span>
                <span style={{ fontSize: "0.9rem", lineHeight: 1.4, color: tieneGps ? COLOR_PRIMARIO : TEXTO_SUAVE, fontWeight: tieneGps ? 700 : 500 }}>
                  {tieneGps
                    ? "✓ Ubicación GPS registrada"
                    : "Sin ubicación GPS. Si lo desea, envíenos su ubicación por WhatsApp para una entrega más precisa."}
                </span>
              </div>
            )}
            {urlMapa && (
              <a
                href={urlMapa}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "7px",
                  padding: "11px 14px",
                  borderRadius: "11px",
                  border: `1px solid ${COLOR_PRIMARIO}`,
                  color: COLOR_PRIMARIO,
                  backgroundColor: "#FFFFFF",
                  fontSize: "0.92rem",
                  fontWeight: 800,
                  textDecoration: "none",
                }}
              >
                <MapPin size={16} /> {tieneGps ? "Abrir en el mapa y verificar" : "Buscar la dirección en el mapa"}
              </a>
            )}
            {cambioAbierto === "DIRECCION" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "4px" }}>
                <div>
                  <label style={estiloEtiqueta} htmlFor="nueva-direccion">
                    Nueva dirección o enlace de Google Maps
                  </label>
                  <textarea
                    id="nueva-direccion"
                    rows={3}
                    value={nuevaDireccion}
                    onChange={(e) => setNuevaDireccion(e.target.value)}
                    placeholder="Calle principal, número, calle secundaria y referencia, o pegue aquí el enlace de su ubicación"
                    style={{ ...estiloCampo, resize: "vertical" }}
                  />
                </div>
                <Aviso tipo="atencion">
                  Al cambiar la dirección puede variar la tarifa de entrega. Un asesor le confirmará el valor antes
                  de aplicar el cambio.
                </Aviso>
                <div style={{ display: "flex", gap: "8px" }}>
                  <BotonSecundario onClick={() => setCambioAbierto(null)}>Cancelar</BotonSecundario>
                  <div style={{ flex: 1 }}>
                    <BotonPrincipal
                      onClick={() => void handleEnviarSolicitud("DIRECCION")}
                      cargando={enviandoSolicitud}
                      disabled={nuevaDireccion.trim().length < 6}
                    >
                      Enviar solicitud
                    </BotonPrincipal>
                  </div>
                </div>
              </div>
            )}
            {enlaceCambio(direccion ? "Solicitar cambio de dirección" : "Agregar la dirección de entrega", "DIRECCION")}
          </>
        )
      )}

      {bloque(
        props.esCondolencias ? "Persona fallecida" : "Quién recibe",
        <User size={15} />,
        <>
          <strong style={{ fontSize: "0.98rem" }}>{props.para.trim() || "Por confirmar"}</strong>
          {!props.esCondolencias && telefono.trim() && (
            <span style={{ fontSize: "0.88rem", color: TEXTO_SUAVE }}>{telefono.trim()}</span>
          )}
          {!props.esCondolencias && (
            <span style={{ fontSize: "0.86rem", color: TEXTO_SUAVE }}>
              {envioAnonimo ? "Sorpresa anónima" : "Pueden decir quién lo envía"}
            </span>
          )}
          <button
            type="button"
            onClick={() => irA(2)}
            style={{
              alignSelf: "flex-start",
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              border: "none",
              background: "transparent",
              padding: 0,
              color: COLOR_PRIMARIO,
              fontSize: "0.88rem",
              fontWeight: 700,
              textDecoration: "underline",
              cursor: "pointer",
            }}
          >
            <Pencil size={14} /> Editar
          </button>
        </>
      )}

      {errorSolicitud && <Aviso tipo="error">{errorSolicitud}</Aviso>}
      {errorConfirmar && <Aviso tipo="error">{errorConfirmar}</Aviso>}

      <BotonPrincipal onClick={() => void handleConfirmar()} cargando={confirmando}>
        <Check size={18} /> {confirmadoEn ? "Confirmar de nuevo y terminar" : "Confirmo mis datos"}
      </BotonPrincipal>
      <div style={{ display: "flex", gap: "8px" }}>
        <BotonSecundario onClick={() => irA(2)}>
          <ChevronLeft size={16} /> Atrás
        </BotonSecundario>
        <div style={{ flex: 1 }}>{botonWhatsapp(false)}</div>
      </div>
    </section>
    </ContenedorPaso>
  );
}
