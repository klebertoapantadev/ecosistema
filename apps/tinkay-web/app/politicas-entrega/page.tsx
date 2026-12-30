import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  EyeOff,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  construirUrlWhatsappTienda,
  crearConfiguracionLogisticaPorDefecto,
  normalizarHorariosReparto,
  obtenerConfiguracionLogisticaAction,
  obtenerConfiguracionTiendaCheckoutAction,
} from '@eco/comercio';

import { URL_BASE_TINKAY } from '../../modulos/ecommerce/presencia-tinkay';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Política de Horarios, Entregas y Devoluciones — Tinkay Floristería',
  description:
    'Rangos de horarios de despacho, entregas el mismo día, cancelaciones con 24 horas de anticipación, cambios de fecha y política de no devolución en productos perecederos de Tinkay Floristería.',
  alternates: { canonical: `${URL_BASE_TINKAY}/politicas-entrega` },
  openGraph: {
    title: 'Política de Horarios, Entregas y Devoluciones — Tinkay Floristería',
    description:
      'Rangos de horarios de despacho, entregas el mismo día y política de cancelaciones, cambios de fecha y devoluciones en Tinkay Floristería.',
    url: `${URL_BASE_TINKAY}/politicas-entrega`,
    siteName: 'Tinkay Floristería',
    locale: 'es_EC',
    type: 'website',
  },
};

export default async function PoliticasEntregaPage() {
  const [configLogistica, configCheckout] = await Promise.all([
    obtenerConfiguracionLogisticaAction('tinkay').catch(() =>
      crearConfiguracionLogisticaPorDefecto('tinkay')
    ),
    obtenerConfiguracionTiendaCheckoutAction('tinkay').catch(() => null),
  ]);

  const horarios = normalizarHorariosReparto(configLogistica.horariosReparto);
  const franjasActivas = horarios.franjasDefecto.filter((f) => f.activo !== false);
  const especialesActivas = horarios.fechasEspeciales.filter((e) => e.activo !== false);
  const recargoHoraExacta = Number.isFinite(Number(configLogistica.recargoHoraExacta))
    ? Number(configLogistica.recargoHoraExacta)
    : 10;
  const whatsappTienda = configCheckout?.whatsappTienda || '+593 99 292 2343';
  const urlWhatsapp = construirUrlWhatsappTienda(
    whatsappTienda,
    'Hola Tinkay, tengo una consulta sobre los horarios y políticas de entrega.'
  );

  return (
    <main
      style={{
        minHeight: '100vh',
        background: '#FAF8F5',
        color: '#1F1C19',
        fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        padding: '24px 16px 56px',
      }}
    >
      <div
        style={{
          maxWidth: '760px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          <Link
            href="/"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              color: '#2D4734',
              textDecoration: 'none',
              fontSize: '0.86rem',
              fontWeight: 700,
            }}
          >
            <ArrowLeft size={15} />
            <span>Volver a Tinkay</span>
          </Link>
          <Link
            href="/terminos"
            style={{
              color: '#6B655E',
              textDecoration: 'underline',
              fontSize: '0.8rem',
              fontWeight: 600,
            }}
          >
            Términos y Privacidad
          </Link>
        </div>

        {/* Encabezado editorial */}
        <header
          style={{
            background: '#2D4734',
            color: '#FFFFFF',
            borderRadius: '18px',
            padding: '26px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: '#D4E4D8',
            }}
          >
            TINKAY FLORISTERÍA &amp; EVENTOS · QUITO, ECUADOR
          </span>
          <h1
            style={{
              margin: 0,
              fontSize: '1.65rem',
              fontWeight: 800,
              lineHeight: 1.2,
              letterSpacing: '-0.02em',
            }}
          >
            Política de Horarios y Entregas
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: '0.92rem',
              color: 'rgba(255,255,255,0.88)',
              lineHeight: 1.55,
            }}
          >
            Conoce cómo operan nuestros rangos de entrega, cortes para el mismo día, recepción en
            domicilio y confidencialidad cuando envías un detalle anónimo.
          </p>
        </header>

        {/* 1. Fecha de compra vs Fecha de entrega */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2D4734' }}>
            <CalendarClock size={18} />
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              1. Fecha de orden vs. fecha de entrega
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#4B4640', lineHeight: 1.6 }}>
            Tu pedido queda registrado en el momento exacto en que se confirma el pago con{' '}
            <strong>tarjeta de crédito/débito (PLUX)</strong> o recibimos tu comprobante de{' '}
            <strong>transferencia / QR DeUna</strong> (estado <em>En verificación</em>). De forma
            independiente, tú defines la <strong>fecha y el rango de horario</strong> en que
            deseas que entreguemos el arreglo — puede ser para el mismo día (sujeto a corte) o
            programado para una fecha futura.
          </p>
          <p style={{ margin: 0, fontSize: '0.84rem', color: '#6B655E', lineHeight: 1.55 }}>
            Por seguridad operativa, el sistema no permite programar fechas de entrega pasadas ni
            franjas cuyo horario de despacho ya haya cerrado.
          </p>
        </section>

        {/* 2. Rangos de horarios configurados */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2D4734' }}>
            <Clock size={18} />
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              2. Rangos de horarios de entrega vigentes
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: '#4B4640', lineHeight: 1.6 }}>
            Nuestros despachos se organizan por <strong>bloques horarios</strong> para cuidar la
            frescura de las flores y optimizar las rutas en Quito y los valles. El mensajero
            entregará el pedido dentro del rango seleccionado:
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '10px',
            }}
          >
            {franjasActivas.map((franja) => (
              <div
                key={franja.id}
                style={{
                  background: '#FAF8F5',
                  border: '1px solid #E2DDD3',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    color: '#2D4734',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Rango {franja.codigo}
                </span>
                <strong style={{ fontSize: '0.94rem', color: '#1F1C19' }}>{franja.etiqueta}</strong>
                <span style={{ fontSize: '0.76rem', color: '#6B655E' }}>
                  Ventana de {franja.horaInicio} a {franja.horaFin}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              background: '#ECF7F0',
              border: '1px solid #C6DFCE',
              borderRadius: '12px',
              padding: '12px 14px',
              fontSize: '0.84rem',
              color: '#1F3A28',
              lineHeight: 1.55,
            }}
          >
            <strong>Entregas el mismo día (hora Ecuador):</strong> recibimos pedidos para despacho
            hoy hasta las <strong>{horarios.horaCorteMismoDia}</strong>, respetando una antelación
            mínima de <strong>{horarios.antelacionMinimaMinutos} minutos</strong> antes del cierre
            de cada bloque para la elaboración artesanal y ruta. Si el horario de corte ya pasó, el
            calendario habilita automáticamente entregas desde el día siguiente.
          </div>

          {horarios.permitirHoraExacta && (
            <p style={{ margin: 0, fontSize: '0.84rem', color: '#57524C', lineHeight: 1.55 }}>
              <strong>Opción de hora puntual:</strong> en días regulares puedes solicitar entrega
              a una hora específica con un recargo adicional de{' '}
              <strong>${recargoHoraExacta.toFixed(2)} USD</strong> (sujeto a confirmación de ruta).
              Esta opción no aplica en fechas de alta demanda.
            </p>
          )}
        </section>

        {/* 3. Fechas especiales */}
        {especialesActivas.length > 0 && (
          <section
            style={{
              background: '#FFFFFF',
              border: '1px solid #E6E2DA',
              borderRadius: '16px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2D4734' }}>
              <Sparkles size={18} />
              <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                3. Fechas especiales y alta demanda
              </h2>
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', color: '#4B4640', lineHeight: 1.55 }}>
              En fechas conmemorativas de alta demanda floral trabajamos con bloques especiales
              para garantizar que cada arreglo llegue fresco y a tiempo:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {especialesActivas.map((esp) => (
                <div
                  key={esp.id}
                  style={{
                    background: '#FFFBEB',
                    border: '1px solid #FDE68A',
                    borderRadius: '11px',
                    padding: '10px 13px',
                    fontSize: '0.83rem',
                    color: '#78350F',
                    lineHeight: 1.5,
                  }}
                >
                  <strong>{esp.nombre}:</strong>{' '}
                  {esp.cerradoTotal
                    ? 'Sin servicio de entregas en esta fecha.'
                    : esp.franjas.map((f) => f.etiqueta).join(' · ')}
                  {esp.notaCliente ? ` — ${esp.notaCliente}` : ''}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 4. Recepción, contacto e instrucciones */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2D4734' }}>
            <Truck size={18} />
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              4. Recepción del pedido e instrucciones del destinatario
            </h2>
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '7px',
              fontSize: '0.87rem',
              color: '#4B4640',
              lineHeight: 1.55,
            }}
          >
            <li>
              Indica el <strong>nombre, teléfono de contacto e instrucciones de acceso</strong> de
              quien recibe (edificio, departamento, garita, recepción o si debemos llamar al
              llegar).
            </li>
            <li>
              Nuestro repartidor esperará hasta <strong>15 minutos</strong> en la dirección
              indicada. Si el destinatario no responde y autorizaste dejarlo en recepción o
              portería, lo entregaremos registrando foto de evidencia y ubicación GPS.
            </li>
            <li>
              Si no hay nadie disponible ni recepción autorizada, coordinaremos contigo por
              WhatsApp una reprogramación (puede aplicar costo adicional de segundo envío).
            </li>
            <li>
              Para pedidos con <strong>transferencia bancaria</strong>, el despacho inicia una vez
              validada la acreditación del pago.
            </li>
          </ul>
        </section>

        {/* 5. Envíos anónimos */}
        <section
          style={{
            background: '#FDF4F7',
            border: '1px solid #E8C5D3',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#9D3B63' }}>
            <EyeOff size={18} />
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              5. Política de envíos anónimos y privacidad del remitente
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '0.87rem', color: '#4B3A41', lineHeight: 1.6 }}>
            Al finalizar tu pago o editar tu tarjeta puedes elegir si tu presente es{' '}
            <strong>anónimo</strong> o si nos autorizas a compartir tu nombre en caso de que quien
            recibe consulte:
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              fontSize: '0.86rem',
              color: '#4B3A41',
              lineHeight: 1.55,
            }}
          >
            <li>
              <strong>Si seleccionas Envío Anónimo:</strong> guardamos absoluta reserva. Ni el
              mensajero ni nuestro equipo de atención revelarán tu nombre, teléfono ni ningún dato
              personal a quien recibe el arreglo.
            </li>
            <li>
              <strong>Si autorizas dar información del remitente:</strong> si el destinatario
              pregunta por seguridad quién envía el detalle, podremos confirmarle únicamente tu
              nombre.
            </li>
          </ul>
        </section>

        {/* 6. Cancelaciones, cambios de fecha y devoluciones (productos perecederos) */}
        <section
          id="devoluciones"
          style={{
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2D4734' }}>
            <ShieldCheck size={18} />
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              6. Política de cancelaciones, cambios de fecha y devoluciones
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '0.87rem', color: '#4B4640', lineHeight: 1.6 }}>
            En Tinkay trabajamos con <strong>flores frescas naturales y productos perecederos</strong>{' '}
            que se adquieren y preparan previamente a la ejecución de cada pedido. Por esta razón,
            aplican las siguientes condiciones:
          </p>
          <ul
            style={{
              margin: 0,
              paddingLeft: '18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '7px',
              fontSize: '0.87rem',
              color: '#4B4640',
              lineHeight: 1.55,
            }}
          >
            <li>
              <strong>Productos perecederos (sin devoluciones tras la entrega):</strong> No se
              aceptan devoluciones físicas una vez entregado el arreglo floral. Si existiera algún
              inconveniente con el estado del arreglo al momento de recibirlo, contáctanos de
              inmediato por WhatsApp para brindarte una solución.
            </li>
            <li>
              <strong>Cancelación con al menos 24 horas de anticipación:</strong> Se realiza la{' '}
              <strong>devolución del 50 % del valor de la reserva</strong>.
            </li>
            <li>
              <strong>Saldo a favor para cambio de fecha (24 horas de anticipación):</strong>{' '}
              Alternativamente, puedes mantener el <strong>100 % del valor pagado como saldo a favor</strong>{' '}
              para reprogramar tu entrega a una nueva fecha, solicitándolo con al menos 24 horas de
              anticipación.
            </li>
            <li>
              <strong>El mismo día de la entrega (menos de 24 horas):</strong>{' '}
              <strong>No se aceptan cancelaciones ni reembolsos</strong>, ya que las flores frescas
              y materiales perecederos ya fueron comprados y reservados para la elaboración de tu
              pedido.
            </li>
          </ul>
        </section>

        {/* 7. Cambios de tarjeta, cobertura y soporte */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1px solid #E6E2DA',
            borderRadius: '16px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#2D4734' }}>
            <ShieldCheck size={18} />
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
              7. Cambios de horario, tarjeta y cobertura
            </h2>
          </div>
          <p style={{ margin: 0, fontSize: '0.87rem', color: '#4B4640', lineHeight: 1.6 }}>
            Puedes actualizar sin costo la <strong>fecha, rango horario, datos de quien recibe</strong>{' '}
            y el <strong>mensaje de tu tarjeta</strong> desde el enlace de tu comprobante PDF o tu
            panel de cliente, siempre que el pedido aún no haya ingresado a{' '}
            <em>En preparación</em> o <em>En ruta</em>.
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.83rem',
              color: '#57524C',
            }}
          >
            <MapPin size={15} color="#2D4734" />
            <span>
              <strong>Punto de salida / retiro:</strong> {configLogistica.origenNombre} —{' '}
              {configLogistica.origenDireccion}.
            </span>
          </div>

          <div style={{ paddingTop: '6px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <a
              href={urlWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
              title="Consultar por WhatsApp sobre horarios o entregas"
              aria-label="WhatsApp Soporte"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '10px 16px',
                borderRadius: '10px',
                background: '#16A34A',
                color: '#FFFFFF',
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.84rem',
              }}
            >
              <MessageCircle size={16} />
              <span>Escribir WhatsApp</span>
            </a>
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 16px',
                borderRadius: '10px',
                border: '1px solid #D6D1C7',
                background: '#FFFFFF',
                color: '#1F1C19',
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.84rem',
              }}
            >
              <span>Ir al catálogo</span>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
