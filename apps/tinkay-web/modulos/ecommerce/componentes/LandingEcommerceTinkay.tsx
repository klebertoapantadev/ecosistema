'use client';
import dynamic from 'next/dynamic';

import React from 'react';
import Link from 'next/link';
import {
  construirMensajeWhatsappContextual,
  construirUrlWhatsappTienda,
  leerAtribucionNavegador,
  type InventarioColoresTienda,
} from '@eco/comercio';
import { ProveedorCarrito, useCarrito } from '../contexto-carrito';
import type { CategoriaEcommerce, ProductoEcommerce } from '../tipos';
import { EncabezadoEcommerce } from './EncabezadoEcommerce';
import { CarruselHeroDestacados } from './CarruselHeroDestacados';
import { CarruselProductosDestacados } from './CarruselProductosDestacados';
import { VitrinaCatalogoTinkay } from './VitrinaCatalogoTinkay';
import { CarruselTestimoniosClientes } from './CarruselTestimoniosClientes';
import { DrawerCarritoFloristeria } from './DrawerCarritoFloristeria';
import {
  IconoWhatsappVector,
  abrirWhatsappTiendaConPuenteOmnicanal,
  capturarWrefEntranteNavegador,
  useModoCompraWhatsapp,
} from '../puente-omnicanal-cliente';
import { Sparkles, ShieldCheck, Heart, Truck, Phone, MapPin } from 'lucide-react';

// Componentes pesados (detalle de producto, proforma, checkout con PagoPlux y chat con Mía)
// se cargan después de pintar la página: no bloquean la primera vista en el celular.
const ModalDetalleProducto = dynamic(
  () => import('./ModalDetalleProducto').then((m) => m.ModalDetalleProducto),
  { ssr: false }
);
const DrawerProformaEvento = dynamic(
  () => import('./DrawerProformaEvento').then((m) => m.DrawerProformaEvento),
  { ssr: false }
);
const ModalCheckoutTinkay = dynamic(
  () => import('./ModalCheckoutTinkay').then((m) => m.ModalCheckoutTinkay),
  { ssr: false }
);
const ChatAriaFlotante = dynamic(
  () => import('./ChatAriaFlotante').then((m) => m.ChatAriaFlotante),
  { ssr: false }
);


function ContenidoPaginaEcommerceTinkay() {
  const { navegarACategoria, configTiendaCheckout, categoriaActiva, productoSeleccionadoModal } =
    useCarrito();
  const telefonoTienda = configTiendaCheckout?.whatsappTienda || '+593 99 292 2343';
  // Si el cliente llegó desde un chat de WhatsApp, no se muestra el botón flotante de WhatsApp:
  // ya está conversando con nosotros y vuelve al chat desde "Comprar".
  const modoWhatsapp = useModoCompraWhatsapp();
  const [mensajeWaContextual, setMensajeWaContextual] = React.useState(
    'Hola Tinkay, deseo asesoría para elegir un arreglo floral.'
  );

  React.useEffect(() => {
    capturarWrefEntranteNavegador();
  }, []);

  React.useEffect(() => {
    const attr = leerAtribucionNavegador('tinkay', {
      categoriaActiva,
      productoVistoNombre: productoSeleccionadoModal?.nombre,
      varianteSku: productoSeleccionadoModal?.variantes?.[0]?.sku,
    });
    setMensajeWaContextual(
      construirMensajeWhatsappContextual(attr.intencionDetectada, {
        nombreNegocio: 'Tinkay',
        productoNombre: attr.productoVistoNombre,
        varianteSku: attr.varianteSku,
      })
    );
  }, [categoriaActiva, productoSeleccionadoModal]);

  const urlWhatsappPie = construirUrlWhatsappTienda(telefonoTienda, mensajeWaContextual);

  const irAColeccion = (e: React.MouseEvent<HTMLAnchorElement>, catId: string) => {
    e.preventDefault();
    navegarACategoria(catId);
  };

  return (
    <div className="pagina-ecommerce-tinkay-layout">
      {/* Encabezado Superior con Carrito */}
      <EncabezadoEcommerce />

      {/* Carrusel Principal Hero Editorial */}
      <CarruselHeroDestacados />

      {/* Carrusel de Productos Destacados (Lo más pedido) */}
      <CarruselProductosDestacados />

      {/* Vitrina Completa con Filtros Multidimensionales y Búsqueda */}
      <VitrinaCatalogoTinkay />

      {/* Carrusel de Testimonios y Entregas Reales (Social Proof) */}
      <CarruselTestimoniosClientes />

      {/* Sección de Experiencia y Compromiso Botánico */}
      <section className="seccion-compromiso-tinkay">
        <div className="contenedor-maximo">
          <div className="grid-compromiso-cuatro">
            <div className="tarjeta-compromiso">
              <div className="icono-circulo-dorado">
                <Truck size={24} />
              </div>
              <h3>Entrega en Franja o a Hora Exacta</h3>
              <p>
                Franjas gratuitas en la mañana o tarde en Quito y Valles, o agenda tu entrega a la hora
                exacta para dar la sorpresa soñada.
              </p>
            </div>

            <div className="tarjeta-compromiso">
              <div className="icono-circulo-dorado">
                <Sparkles size={24} />
              </div>
              <h3>Rosas Ecuatorianas Seleccionadas</h3>
              <p>
                Botones gigantes y apertura lenta cultivadas en fincas andinas de altitud, con hidratación
                nutritiva Chrysal incluida.
              </p>
            </div>

            <div className="tarjeta-compromiso">
              <div className="icono-circulo-dorado">
                <Heart size={24} />
              </div>
              <h3>Dedicatoria Impresa y Caligrafía</h3>
              <p>
                Tarjetas personalizadas individuales para cada destinatario impresas en papel verjurado fino
                con mensajes emotivos asistidos por IA.
              </p>
            </div>

            <div className="tarjeta-compromiso">
              <div className="icono-circulo-dorado">
                <ShieldCheck size={24} />
              </div>
              {configTiendaCheckout?.tarjetaCreditoHabilitada !== false ? (
                <>
                  <h3>Pago 100% Seguro con PLUX</h3>
                  <p>
                    Aceptamos todas las tarjetas de crédito y débito Visa y Mastercard con facturación
                    electrónica avalada por el SRI y reserva de eventos en línea.
                  </p>
                </>
              ) : (
                <>
                  <h3>Pagos Seguros y Facturación SRI</h3>
                  <p>
                    Paga fácilmente mediante transferencia bancaria o QR DeUna con verificación rápida
                    y facturación electrónica avalada por el SRI.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Sección de Tienda Física y Taller Floral */}
      <section className="seccion-tienda-fisica-tinkay">
        <div className="contenedor-maximo">
          <div className="tarjeta-tienda-fisica-grid">
            <div className="foto-tienda-neon-wrapper">
              <img
                src="/img/logo/tinkay-tienda-neon.jpg"
                alt="Tinkay Flores y Eventos Tienda Física en Quito"
                className="foto-tienda-neon-img"
                loading="lazy"
              />
              <div className="badge-taller-en-vivo">
                <span className="punto-verde-latente" />
                <span>Taller Floral Activo en Quito</span>
              </div>
            </div>

            <div className="contenido-tienda-fisica">
              <div className="badge-tienda-pre">
                <MapPin size={14} className="icono-dorado" />
                <span>Visítanos en Quito</span>
              </div>
              <h2>Tienda Física &amp; Taller Creativo Tinkay</h2>
              <p>
                Ven a inspirarte con nuestro catálogo en vivo, aromas botánicos y rosas de corte matutino.
                Puedes retirar tus pedidos realizados por la web sin costo de envío o coordinar con nuestras
                maestras floristas composiciones personalizadas para tus eventos.
              </p>

              <div className="datos-tienda-rapidos">
                <div className="dato-tienda-item">
                  <strong>📍 Dirección:</strong>
                  <span>Av. De los Granados E14-619, frente a Medicity, Quito, Pichincha, Ecuador</span>
                </div>
                <div className="dato-tienda-item">
                  <strong>⏰ Horarios de Atención:</strong>
                  <span>Lunes a Sábado: 08:30 – 19:00 • Domingos: 09:00 – 14:00</span>
                </div>
                <div className="dato-tienda-item">
                  <strong>🚗 Retiro en Tienda:</strong>
                  <span>Disponible sin costo adicional para todos los pedidos online</span>
                </div>
              </div>

              <div className="acciones-tienda-fila">
                <a
                  href="https://maps.app.goo.gl/D56gQohzuwha4sLf8"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tienda-maps-cta"
                  title="Abrir ubicación de Tinkay en Google Maps"
                >
                  <MapPin size={18} />
                  <span>Ver Ubicación en Google Maps</span>
                </a>
                <a
                  href="#catalogo"
                  className="btn-ver-catalogo-tienda"
                  onClick={(e) => irAColeccion(e, 'cat-todos')}
                >
                  <span>Ver Productos para Retiro</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pie de Página de la Floristería */}
      <footer className="pie-pagina-ecommerce">
        <div className="contenedor-maximo">
          <div className="grid-pie-columnas">
            <div className="columna-pie-marca">
              <Link href="/" className="logo-tinkay-pie-link">
                <img
                  src="/img/logo/tinkay-logo.png?v=2"
                  alt="Tinkay Flores y Eventos"
                  className="logo-tinkay-imagen-pie"
                  loading="lazy"
                />
              </Link>
              <p>
                Flores con historia, para cada momento. Taller de floristería contemporánea y decoración
                botánica en Quito y Cumbayá.
              </p>
              <div className="telefono-contacto-pie">
                <IconoWhatsappVector size={15} color="#25D366" />
                <a
                  href={urlWhatsappPie}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="enlace-mapa-pie"
                  onClick={(e) => {
                    e.preventDefault();
                    abrirWhatsappTiendaConPuenteOmnicanal({
                      whatsappTienda: telefonoTienda,
                      consultaInicial: mensajeWaContextual,
                    });
                  }}
                >
                  Atención &amp; WhatsApp: {telefonoTienda}
                </a>
              </div>
              <div className="ubicacion-contacto-pie">
                <MapPin size={15} />
                <a
                  href="https://maps.app.goo.gl/D56gQohzuwha4sLf8"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="enlace-mapa-pie"
                >
                  Tienda en Quito: Ver en Google Maps ↗
                </a>
              </div>
            </div>

            <div className="columna-pie-links">
              <h4>Colecciones</h4>
              <ul>
                <li>
                  <Link href="/categoria/arreglos-florales" onClick={(e) => irAColeccion(e, 'grupo-arreglos-florales')}>
                    Arreglos Florales (Toda Ocasión)
                  </Link>
                </li>
                <li>
                  <Link href="/categoria/eventos" onClick={(e) => irAColeccion(e, 'grupo-eventos')}>
                    Eventos &amp; Ceremonias
                  </Link>
                </li>
                <li>
                  <Link href="/categoria/condolencias" onClick={(e) => irAColeccion(e, 'grupo-condolencias')}>
                    Condolencias &amp; Funerarios
                  </Link>
                </li>
                <li>
                  <Link href="/categoria/box-florales" onClick={(e) => irAColeccion(e, 'box-florales')}>
                    Box Florales de Lujo
                  </Link>
                </li>
                <li>
                  <Link href="/categoria/cat-coreanos" onClick={(e) => irAColeccion(e, 'cat-coreanos')}>
                    Bouquets Estilo Coreano
                  </Link>
                </li>
                <li>
                  <Link href="/categoria/cat-floreros" onClick={(e) => irAColeccion(e, 'cat-floreros')}>
                    Ramos Clásicos para Florero
                  </Link>
                </li>
              </ul>
            </div>

            <div className="columna-pie-links">
              <h4>Servicios &amp; Envíos</h4>
              <ul>
                <li><Link href="/entregas">Zonas y costos de entrega</Link></li>
                <li><Link href="/entregas/cumbaya">Quito Urbano &amp; Cumbayá</Link></li>
                <li><Link href="/entregas/valle-de-los-chillos">Tumbaco, San Rafael &amp; Conocoto</Link></li>
                <li><span>Retiro Gratis en Tienda Física</span></li>
                <li><span>Entrega Express en Horario Exacto</span></li>
              </ul>
            </div>

            <div className="columna-pie-links">
              <h4>Legal &amp; Transparencia</h4>
              <ul>
                <li><Link href="/politicas-entrega">Política de Horarios y Entregas</Link></li>
                <li><Link href="/preguntas-frecuentes">Preguntas frecuentes</Link></li>
                <li><Link href="/terminos">Términos y Condiciones</Link></li>
                <li><Link href="/ingresar">Portal de Clientes</Link></li>
                <li><span>Precios B2C en USD con IVA 15%</span></li>
                <li><span className="sello-compilacion">Tinkay v1.0 • E-Commerce</span></li>
              </ul>
            </div>
          </div>

          <div className="sub-pie-copyright">
            <span>© {new Date().getFullYear()} Tinkay Floristería Cía. Ltda. Todos los derechos reservados.</span>
          </div>
        </div>
      </footer>

      {/* Modal de Detalle de Producto */}
      <ModalDetalleProducto />

      {/* Drawer Lateral del Carrito de Compras */}
      <DrawerCarritoFloristeria />

      {/* Drawer Lateral de Autoservicio de Proforma de Evento */}
      <DrawerProformaEvento />

      {/* Modal de Checkout PLUX y Transferencia */}
      <ModalCheckoutTinkay />

      {/* Botón flotante de contacto directo vía WhatsApp (oculto si ya viene desde WhatsApp) */}
      {!modoWhatsapp.activo && (
      <a
        href={urlWhatsappPie}
        target="_blank"
        rel="noopener noreferrer"
        className="btn-flotante-whatsapp-tinkay"
        title="Iniciar conversación directa por WhatsApp"
        aria-label="Contactar por WhatsApp"
        onClick={(e) => {
          e.preventDefault();
          abrirWhatsappTiendaConPuenteOmnicanal({
            whatsappTienda: telefonoTienda,
            consultaInicial: mensajeWaContextual,
          });
        }}
      >
        <IconoWhatsappVector size={26} color="#FFFFFF" />
      </a>
      )}

      {/* Agente de Chat ARIA ("Mía") */}
      <ChatAriaFlotante />
    </div>
  );
}

export interface LandingEcommerceTinkayProps {
  categoriaInicialUrl?: string;
  productoInicialUrl?: string;
  varianteInicialUrl?: string;
  busquedaInicialUrl?: string;
  productosIniciales?: ProductoEcommerce[];
  categoriasIniciales?: CategoriaEcommerce[];
  inventarioColoresInicial?: InventarioColoresTienda | null;
}

export function LandingEcommerceTinkay({
  categoriaInicialUrl,
  productoInicialUrl,
  varianteInicialUrl,
  busquedaInicialUrl,
  productosIniciales,
  categoriasIniciales,
  inventarioColoresInicial,
}: LandingEcommerceTinkayProps) {
  return (
    <ProveedorCarrito
      categoriaInicialUrl={categoriaInicialUrl}
      productoInicialUrl={productoInicialUrl}
      varianteInicialUrl={varianteInicialUrl}
      busquedaInicialUrl={busquedaInicialUrl}
      productosIniciales={productosIniciales}
      categoriasIniciales={categoriasIniciales}
      inventarioColoresInicial={inventarioColoresInicial}
    >
      <ContenidoPaginaEcommerceTinkay />
    </ProveedorCarrito>
  );
}

