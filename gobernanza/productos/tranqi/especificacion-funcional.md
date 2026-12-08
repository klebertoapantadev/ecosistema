---
tipo: esp_funcional
estado: vigente
version: 1.2
fecha: 2026-09-06
responsables: Kleber Toapanta / Jesus Navarrete
---

# Tranqi — Especificación Funcional (Red Legal & Legaltech)

**Prefijo de código de requerimiento:** `TRQ-xxx`  
**Esquema de Base de Datos:** `tranqui_legal` · **Prefijo de tablas:** `trq_`  
**Propietarios:** Tranqi Legal Network (Ecosistema Legaltech)

**Sistema visual:** [`sistema-visual.md`](sistema-visual.md) — paleta, uso del color por perfil (Cliente, Abogado, Operador/Administrador) y maquetas de referencia. Aplica a `tranqi-web` y aplicaciones móviles.  
**Homologación de Prototipo (87 pantallas):** [`homologacion-prototipo-vs-produccion.md`](homologacion-prototipo-vs-produccion.md) — auditoría y mapeo detallado entre las expectativas del prototipo del cliente y las URLs reales activas en producción (https://www.tranqi24.com).

---

### Estándar de Referencia: Modelo Law Practice Management (LPMS) & Legal Marketplace

Tranqi adopta las mejores prácticas y estándares internacionales de **Law Practice Management Software (LPMS)** (referencias líderes de la industria como *Clio*, *MyCase*, *Smokeball*, *Lawmatics* y *CaseTracking*), combinadas con un modelo marketplace digital (estilo *Uber para servicios legales* y *LegalZoom*), tropicalizadas al marco jurídico de la República del Ecuador (Código Orgánico de la Función Judicial, COGEP, SATJE, Ley Notarial, Ley de Compañías, Ley de Comercio Electrónico y LOPDP).

#### Pilares de la Arquitectura Funcional:
1. **Billetera de Documentos Unificada (Universal Wallet):** Todo usuario (cliente, abogado, operador) dispone de una bóveda digital segura para gestionar documentos recurrentes, con capacidad de compartirlos a Tranqi para revisión puntual o vincularlos a expedientes de casos específicos.
2. **Expediente Digital Unificado (Matters & Cases):** Contenedor central que agrupa cliente, abogados asignados, escritos, documentos probatorios, etapas procesales y pagos.
3. **CRM Legal & Intake Asistido:** Gestión integral de clientes (Personas Naturales y Jurídicas), registro manual por abogados/operadores, auto-registro web y verificación de conflicto de intereses (*Conflict Check*).
4. **Sistema de Gestión Documental Legal (DMS) y Firma PAdES:** Organización por carpetas procesales, versionamiento de minutas/escritos y firma electrónica Zero-Custody `.p12`.
5. **Digitalización del Archivo Físico Histórico:** Ingesta masiva de expedientes en papel, OCR multimodal e indexación semántica como base de conocimiento de precedentes del estudio.
6. **Agentes de IA ARIA Especializados:** Co-piloto de redacción, triaje 24/7, ingestor de expedientes escaneados y auditor de términos procesales perentorios.

---

### Matriz de Responsables de Revisión, Implementación y Avance (%)

| Código | Rol / Ámbito | Funcionalidad / Requerimiento | Estado | Avance (%) | Responsable Asignado |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **`TRQ-COM-001`** | **Común (Todos)** | **Billetera Digital de Documentos Seguros, Extracción OCR y Enlaces TTL** | ✅ Implementado | **100%** | Jesus Navarrete / Kleber Toapanta |
| **`TRQ-COM-002`** | **Común (Todos)** | **Compartición de Documentos a Tranqi (Revisión de Contratos & Vinculación a Casos)** | 🟡 Especificado | **25%** | Kleber Toapanta |
| **`TRQ-COM-003`** | **Común (Todos)** | **Herramienta Universal de Firma Digital de Documentos PDF (.p12 / QR / PAdES)** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-COM-004`** | **Común (Todos)** | **Tema Claro / Oscuro / Sistema del Panel, Guardado en el Perfil del Usuario** | 🟡 En Desarrollo | **90%** | Jesus Navarrete |
| **`TRQ-CRM-001`** | **CRM Jurídico** | **Gestión de Clientes (Naturales/Jurídicas), Registro Manual, Auto-Lead Web (Prospecto) y Conflict Check** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-CAS-001`** | **Expediente** | **Gestión de Trámites Judiciales y Extrajudiciales (Expediente Digital Unificado)** | 🟡 Especificado | **30%** | Kleber Toapanta / Jesus Navarrete |
| **`TRQ-CAS-002`** | **Equipo Legal** | **Asignación Multirrol de Abogados (Titular / Co-patrocinadores / Mesa de Control)** | 🟡 Especificado | **25%** | Kleber Toapanta |
| **`TRQ-DOC-001`** | **Gestión Documental** | **Gestor Documental por Etapas Procesales, Billetera y Versionamiento vN** | 🟡 Especificado | **30%** | Kleber Toapanta |
| **`TRQ-CAS-003`** | **Actuaciones** | **Bitácora Procesal, Plazos COGEP y Notas Internas vs. Públicas** | 🟡 Especificado | **25%** | Kleber Toapanta / Jesus Navarrete |
| **`TRQ-GES-001`** | **Gestor / Tramitador** | **Rol Gestor (Interno / Externo por Honorarios): Asignación Temporal N:M a Casos, Diligencias Operativas y Registro de Horas Facturables** | ⏳ Pendiente | **0%** | Kleber Toapanta / Jesus Navarrete |
| **`TRQ-DIG-001`** | **Digitalización** | **Ingesta de Archivo Físico Histórico, Topología de Bodega, Etiquetado QR y Cerebro de Precedentes** | 🟡 En Desarrollo | **60%** | Jesus Navarrete (IA) / Kleber Toapanta |
| **`TRQ-CLI-001`** | **Cliente** | **Portal de Casos, Solicitud de Patrocinio y Consultas Telemáticas / Presenciales con Triaje ARIA, Salas Automáticas Daily.co (`tranqi.daily.co`), Tracking y Sincronización de Calendario (.ics); «Mis necesidades»: Pedido de Trámites del Catálogo desde el Recorrido (`TRQ-043`)** | 🟡 En Desarrollo | **85%** | Jesus Navarrete / Kleber Toapanta |
| **`TRQ-CLI-002`** | **Cliente** | **Módulo Express de Revisión y Dictamen Legal de Contratos/Minutas (IA)** | ⏳ Pendiente | **0%** | **Jesus Navarrete (IA)** |
| **`TRQ-CLI-003`** | **Cliente** | **Directorio Público y Selección Geolocalizada de Abogados** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-CLI-004`** | **Cliente** | **Calculadora de Honorarios, Pensiones (MIES) e Indemnizaciones Laborales** | ⏳ Pendiente | **0%** | Jesus Navarrete |
| **`TRQ-ABG-001`** | **Abogado** | **Acreditación, Contratación Dual (Firma Digital .p12 / Manual) y Onboarding** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-ABG-002`** | **Abogado** | **Despacho Virtual: Bandeja de Casos, Expediente Digital y Actuaciones SATJE** | 🟡 En Desarrollo | **25%** | Kleber Toapanta / Jesus Navarrete |
| **`TRQ-ABG-003`** | **Abogado** | **Firma Electrónica Avanzada PAdES en Navegador (Zero-Custody `.p12`/`.pfx`)** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-ABG-004`** | **Abogado** | **Agenda Profesional, Contacto WhatsApp del Cliente, Salas de Videollamada Automáticas Daily.co (`tranqi.daily.co`) con Rotación por Cambio de Hora, Confirmación (hasta 1h antes), Tracking en Línea de Tiempo, Ejecución de Cita y Sincronización Automática de Calendarios (.ics + Agenda Institucional Tranqi)** | ✅ Implementado | **100%** | Kleber Toapanta / Jesus Navarrete |
| **`TRQ-ABG-005`** | **Abogado** | **Verificación Inteligente de Identidad y Carnet Profesional con Aria (IA) en Registro Simplificado de Abogados** | ✅ Implementado | **100%** | **Jesus Navarrete (IA) / Kleber Toapanta** |
| **`TRQ-ABG-006`** | **Abogado** | **Portal Informativo de la Red Nacional de Abogados (/abogados): Beneficios, Modelo Operativo y Botón de Registro (única vía desde TRQ-035)** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-ADM-001`** | **Operador/Admin** | **Gestión de Red Profesional, Invitación Individual/Masiva por Correo (`/abogados`), Conversión de Usuarios en Abogados, Cobertura y Disponibilidad** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-ADM-002`** | **Operador/Admin** | **Asignación Inteligente de Casos (IA), Liquidación de Honorarios y Comisiones** | ⏳ Pendiente | **0%** | **Jesus Navarrete (IA)** / Kleber Toapanta |
| **`TRQ-ADM-003`** | **Operador/Admin** | **Auditoría Transversal BDD, Telemetría API y Bitácora de Campañas** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-ADM-004`** | **Operador/Admin** | **Catálogo Comercial, Tarifario de Honorarios, Pasarela Pagoplux (Pagos y Facturación Electrónica SRI) e Historial** | 🟡 En Desarrollo | **50%** | Kleber Toapanta |
| **`TRQ-B2B-001`** | **B2B / Empresas** | **Convenios Corporativos: Cupo de Colaboradores Habilitados, Consultas Jurídicas Gratuitas, Descuento en Servicios y Correo de Bienvenida con Beneficios** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-B2B-002`** | **B2B / Empresas** | **Widget de Nómina Corporativa, Control de Colaboradores Registrados por Convenio, Cupos y Bienvenida por Correo** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`TRQ-B2B-003`** | **B2B / Empresas** | **Portal Empresa: Administradores Corporativos, Roles RBAC, Secreto Profesional y Expedientes** | 🟡 Especificado | **30%** | Kleber Toapanta |
| **`TRQ-B2B-004`** | **B2B / Empresas** | **Tranqi Legal HR: Onboarding/Offboarding Laboral, Firma Contratos .p12 y Finiquitos SUT/MDT** | 🟡 Especificado | **25%** | Kleber Toapanta |
| **`TRQ-B2B-005`** | **B2B / Empresas** | **Corporate Compliance & Legal Health Score: Matriz Regulatoria, Vencimientos y Auditoría con ARIA** | 🟡 Especificado | **25%** | Kleber Toapanta |

---

## 1. Módulos Comunes (Transversales a Todos los Roles)

### TRQ-COM-001 — Billetera Digital de Documentos Seguros, OCR y Enlaces Efímeros (TTL)
**Responsable:** Jesus Navarrete | **Estado:** ✅ Implementado (100%)

#### Descripción
Bóveda digital de documentos personales, familiares y profesionales donde cada usuario (cliente, socio abogado u operador) custodia archivos digitales de uso cotidiano con soporte multi-archivo (anverso/reverso/anexos), reconocimiento y extracción inteligente con el agente de IA **Aria**, gestión de alertas de caducidad configurables y generación de enlaces temporales protegidos (TTL).

#### Reglas de Negocio
1. **Composición Multi-Archivo por Documento (Formatos Restringidos):**
   - Un solo documento puede estar integrado por 1 o múltiples archivos adjuntos (ej. Anverso + Reverso de Cédula, Cédula + Certificado de Votación, Contrato + Anexos).
   - **Formatos permitidos estrictamente:** Únicamente **Imágenes (PNG, JPG, JPEG, WEBP)** o archivos **PDF** (hasta 25MB por archivo).
2. **Tipología y Categorías:**
   - *Personales / Familiares:* Cédulas de identidad (titular, cónyuge, cargas familiares/hijos), Licencia de Conducir, Pasaporte, Certificado de Votación.
   - *Vehiculares:* Matrícula vehicular, SOAT, Póliza de Seguro.
   - *Contratos y Servicios:* Contratos de arrendamiento, servicios residenciales (Internet, luz, agua), pólizas médicas.
   - *Profesionales / Corporativos:* Títulos universitarios, certificados de matrícula, nombramientos, RUC/RIMPE.
3. **Extracción y Metadatos Dinámicos Editables:**
   - Estructura de metadatos 100% dinámica (`clave: valor`) almacenada en JSONB (`doc_detalles.metadatos_dinamicos` y `doc_metadatos_ocr`).
   - El usuario puede editar la etiqueta del campo, editar el valor, eliminar campos existentes o añadir nuevos campos personalizados con `[+ Agregar Campo]`.
   - Asistido por **Aria IA** para sugerir y precargar parámetros automáticamente al analizar los archivos cargados. Un PDF va a ARIA como `document_urls` (2026-09-12): con capa de texto se transcribe; escaneado, se rasteriza y lo lee el modelo de visión.
   - *Mínimo para guardar:* todos los campos son editables y ninguno en concreto es obligatorio, pero un documento no se guarda vacío: exige título, categoría, al menos un dato con etiqueta y valor (titular, número u otro) y, si la alerta de expiración está activa (lo está por defecto), la fecha de caducidad. Lo comprueban el formulario y `POST /api/billetera/documentos`. Mientras Aria analiza, los campos quedan en espera y no se puede guardar; el formulario muestra el progreso del análisis.
4. **Motor de Alertas Proactivas de Caducidad Configurable:**
   - Conmutador para activar o desactivar alertas de vencimiento por documento (`doc_alertar_caducidad`, activo por defecto).
   - Tiempo de anticipación configurable: por defecto **3 meses antes (90 días)**, con opciones de 1 mes, 2 meses, 6 meses o 1 año.
   - Notificaciones multicanal (**In-App**, **Push** y **Email**) previas a la fecha de expiración.
5. **Compartición Externa mediante Enlaces Efímeros (TTL - Time-To-Live):**
   - El usuario puede compartir cualquier documento con terceros mediante URL temporal protegida por token criptográfico.
   - *Opciones de Expiración:* 1h, 3h, 6h, 12h, 24h, 3 días, 7 días, 30 días, *Una Sola Vista ("Burn on Read")* o fecha personalizada con clave PIN opcional.

---

### TRQ-COM-003 — Herramienta Universal de Firma Digital de Documentos PDF (.p12 / QR / PAdES)
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado (100%)

#### Descripción
Widget modular universal (`firma_documentos_pdf`) y ruta directa (`/panel/firma-documentos`) que permite a cualquier usuario o rol del ecosistema firmar electrónicamente cualquier documento PDF local mediante su certificado digital (`.p12` o `.pfx`), estampando una firma visual oficial con código QR y metadatos PAdES conformes a la Ley de Comercio Electrónico del Ecuador.

#### Diagrama de Flujo Criptográfico y Experiencia de Usuario:

```mermaid
graph TD
    A["1. Carga de Documento PDF Local<br/>(Hasta 25MB, cálculo de páginas vía pdf-lib)"] --> B["2. Carga de Certificado .p12 / .pfx<br/>y Contraseña"]
    B --> C["3. Descifrado Zero-Custody en Memoria (node-forge)<br/>Extracción de Titular, Emisor, Vigencia, Serial y Hash SHA-256"]
    C --> D["4. Visor Interactivo 1:1 y Posicionamiento de Firma<br/>Arrastre táctil/mouse con accesos rápidos y micro-ajustes"]
    D --> E["5. Estampado PAdES y Generación Criptográfica (pdf-lib)<br/>Incrustación de marco, QR oficial, tipografía y metadatos"]
    E --> F["6. Previsualización Inmediata y Descarga Directa<br/>(Botón 'Descargar PDF' o 'Firmar Otro')"]

    style A fill:#F5F3FF,stroke:#5000BA,stroke-width:2px;
    style C fill:#F0FDF4,stroke:#16A34A,stroke-width:2px;
    style D fill:#FFFBEB,stroke:#F59E0B,stroke-width:2px;
    style E fill:#EFF6FF,stroke:#2563EB,stroke-width:2px;
    style F fill:#F0FDF4,stroke:#0E6648,stroke-width:2px;
```

#### Reglas de Negocio y Estándares Técnicos:
1. **Privacidad Zero-Custody Absoluta:**
   - Ni el archivo `.p12`, ni la contraseña, ni el documento PDF son transmitidos a ningún servidor externo.
   - El descifrado ASN.1/PKCS#12 y la composición gráfica ocurren al 100% en la memoria RAM del navegador.
2. **Proyección Matemática de Coordenadas 1:1:**
   - La estampa visual mantiene una relación de aspecto fija (`230pt x 72pt`) proyectada matemáticamente desde el DOM porcentual hacia el sistema de coordenadas PDF de origen inferior-izquierdo:
     $$\text{xPdf} = \left(\frac{\text{posicionX}}{100}\right) \times \text{widthPage}$$
     $$\text{yPdf} = \text{heightPage} - \left(\frac{\text{posicionY}}{100}\right) \times \text{heightPage} - \text{boxHeight}$$
3. **Soporte Táctil Móvil Fluido:**
   - Eventos táctiles nativos (`touchmove`, `touchend`, `touchcancel`) con `touch-action: none` para prevenir colisiones con el scroll de la página.
4. **Disponibilidad Universal en Base de Datos:**
   - Registrado en `comun_seguridad.seg_widget` (`firma_documentos_pdf`) y asignado a todos los roles (`CLIENTE`, `ABOGADO`, `OPERADOR`, `ADMINISTRADOR`, `SUPERADMIN`) en `seg_rol_widget`.
   - Indexado en el buscador global (`BuscadorModulosGlobal`), catálogo superadmin (`ConsolaSuperAdminModular`) y matriz de perfiles (`AdministracionPerfilesWidget`).

---

### PLT-004 — Buddie Conversacional en el panel (asistentes Aria por perfil)
**Responsable:** **Jesus Navarrete (IA)** | **Estado:** ✅ Implementado (base)

#### Descripción
El requerimiento vive en la [especificación de Plataforma](../plataforma/especificacion-funcional.md);
aquí se registra cómo lo concreta Tranqi. Hasta ahora el único agente era el buddie
de venta de la landing pública, que no sabe quién lo lee. Ahora el panel autenticado
tiene un asistente que sí lo sabe, y es la base sobre la que operan **TRQ-CLI-002**,
**TRQ-ABG-005** y **TRQ-ADM-002**.

#### Reglas de Negocio
1. **Barra lateral, no burbuja flotante.** Tercera columna del panel, a la derecha del
   contenido, para que el usuario pueda leer su expediente mientras pregunta por él.
   Colapsa a pestaña por debajo de 1080 px. Toma el color del perfil de las mismas
   variables que el rail.
2. **Un agente por perfil.** `cliente` y `abogado` tienen agentes distintos en Aria, con
   herramientas distintas. Operador, técnico, administración y superadmin no tienen barra
   todavía: su asistente es TRQ-ADM-002.
3. **Historial persistido** en `trq_conversacion` / `trq_mensaje` (regla 3 de PLT-004). Un
   administrador **no** lee esas conversaciones: son consultas legales personales, y la
   visibilidad de oficio sería un problema de privacidad, no una comodidad de soporte.
4. **Las herramientas son servidores MCP** servidos por la propia `tranqi-web` y consumidos
   por Aria. La identidad del usuario viaja en una cápsula firmada, fuera del alcance del
   modelo, y toda consulta va bajo RLS — nunca `service_role`. Ver
   [ADR-0005](../../arquitectura/adr/0005-frontera-de-identidad-en-herramientas-de-ia.md).
5. **Consola de agentes** en `/panel/agentes`, solo `ADMINISTRADOR` y con MFA `aal2`: editar
   el prompt de un agente cambia lo que se le responde a todos los afiliados. Usa una key de
   *tenant* de Aria, que por diseño del backend no alcanza a ningún otro tenant.
6. **Los asistentes leen documentos, no solo los listan (2026-09-12).** Ambos roles tienen
   `mis_documentos` (la billetera propia, TRQ-COM-001) y `leer_documento`, que entrega el
   contenido de un documento de la billetera o del expediente (`detalle_caso` /
   `documentos_del_caso` devuelven el id). La herramienta no devuelve el contenido: devuelve
   un enlace firmado de cinco minutos ligado al usuario, y es ARIA quien lo descarga,
   transcribe el PDF o rasteriza uno escaneado, y lo lee en el mismo turno. El endpoint que
   sirve los bytes vuelve a resolver la fila bajo RLS con esa identidad. Detalle en la adenda
   del [ADR-0005](../../arquitectura/adr/0005-frontera-de-identidad-en-herramientas-de-ia.md).
   El cliente puede pedir *qué dice* un documento suyo (datos, fechas, a nombre de quién);
   *qué hacer con él* sigue siendo asesoría y sigue prohibido en su prompt.

#### Modelo de datos que aporta
`trq_caso_judicial`, `trq_cita`, `trq_documento_caso`, `trq_honorario`, `trq_conversacion`
y `trq_mensaje` (migración `20260823…_tranqui_legal_casos_y_asistente`). Son el cimiento
operativo que TRQ-CLI-002, TRQ-ABG-005 y TRQ-ADM-002 consultan; ver
[`especificacion-tecnica.md`](especificacion-tecnica.md).

---

## 2. Módulos para el Rol Cliente

### TRQ-CLI-001 — Portal de Casos, Solicitud de Patrocinio y Consultas Telemáticas / Presenciales con Triaje ARIA
**Responsables:** Jesus Navarrete / Kleber Toapanta | **Estado:** 🟡 En Desarrollo (65%)
- **✅ Agendamiento Inteligente con Clasificación por ARIA y Pago Confirmado (2026-11-08):**
  - **1. Diagnóstico en Lenguaje Natural con ARIA (Paso 1):** El cliente no elige entre términos jurídicos técnicos (`Arrendamiento e Inquilinato`, `Constitucional`, etc.). En `/panel/agendar`, conversa con **ARIA** explicando su problema en sus propias palabras (o seleccionando un ejemplo cotidiano). ARIA analiza el motivo de la consulta y determina automáticamente la especialidad jurídica (`trq_materia`) requerida; si el problema es general o ambiguo, asigna automáticamente la especialidad por defecto configurada por el negocio (`Civil`). Desde `TRQ-041` (2026-11-27) este mismo asistente es lo primero del inicio del cliente (`/panel`), en variante «recorrido»: ver el punto del inicio del cliente.
  - **2. Selección de Modalidad, Fecha y Horario de Atención (Paso 2):** El cliente elige entre **Consulta Telemática (Videollamada)** o **Consulta Presencial (En Despacho)** y selecciona fecha y hora agrupadas por día calendario.
  - **3. Confirmación y Pago Integrado (Paso 3):** Antes de finalizar, se solicita el pago mediante `ModalCheckoutPayphone` (salvo que la consulta esté cubierta por su plan activo). Una vez confirmado el pago (`cit_cobertura = 'pagada'`, `cit_pago_id`), la cita queda agendada y confirmada de inmediato (`cit_estado = 'confirmada'`).
  - **4. Disponibilidad de Abogados, Horarios por Defecto (Telemático y Oficina), Fechas Exactas y Cupo por Hora (`disponibilidad_abogados` / `horarios_atencion_agenda`):** Los operadores y administradores configuran en `comun_agenda.age_config_negocio` (`ConfiguracionHorariosAtencionWidget`) el horario laborable normal editable para **consultas telemáticas** y otro independiente para **consultas en oficina**, además de excepciones por **fechas exactas** (`cgn_fechas_especiales`, p. ej. en Navidad `2026-12-25` habilitar solo teleconsultas de `08:00` a `16:00` con oficina cerrada) y el parámetro de **número máximo de citas en la misma fecha/hora** (`cgn_max_citas_simultaneas = 1` por defecto). El sistema controla el cupo disponible por hora, permite agendar y cobrar dentro de esos horarios aunque aún no se cuente con el horario individual de los socios abogados (`cit_asignacion = 'contingencia'`, `cit_materia_id` clasificada por ARIA), y ofrece un modo híbrido evolutivo para sumar automáticamente la disponibilidad de los socios abogados conforme se incorporen.
- **✅ Inicio del cliente con datos reales (2026-09-22, `TRQ-013`, actualizado 2026-11-08):** `/panel` muestra los trámites abiertos, las consultas respondidas, la billetera (con lo vencido o por vencer) y la próxima cita, contados desde `trq_caso_judicial`, `trq_consulta_rapida`, `trq_billetera_documento` y `trq_cita`; y el caso abierto más reciente con su etapa, sus documentos y sus citas. Solo lectura, filtrado por el propio cliente además de RLS. Sin datos inventados. Si el cliente no posee un plan activo contratado, el panel de planes y servicios (`RejillaPlanes`) se prioriza en primera posición para incentivar la afiliación; si ya tiene un plan activo, se muestra primero su tarjeta de cobertura y beneficios, ubicando el catálogo de planes/servicios en la parte inferior. En la navegación lateral (`NavegacionSidebar`) del rol `CLIENTE` se muestran únicamente `Inicio`, `Agendamiento` (que el cliente ve como «Mis necesidades» desde `TRQ-043`) y `Mi cuenta` (omitiendo la consola de configuración `Clientes`). En la rejilla de accesos rápidos del cliente (`ACCESOS_CLIENTE`) se muestran exclusivamente las opciones para clientes finales (`Catálogo & Servicios`, `Avisos & Alertas`, `Billetera digital`, `Firmar un documento` y `Financiamiento`; `Agendar cita` salió con `TRQ-041`), omitiendo accesos duplicados o de postulación profesional (`Ser abogado socio`, `Subir documento`), y vinculando `Crédito Diferido` al widget informativo de pagos diferidos (`WidgetFinanciamientoCredito`, `/panel/herramientas?widget=financiamiento`), donde se informa al cliente que puede diferir servicios profesionales y trámites jurídicos a 3, 6, 9 o 12 meses de plazo con tarjeta de crédito. Ver `apps/tranqi-web/modulos/inicio-cliente/README.md`.
  - **Del problema a la solución (`TRQ-041`, 2026-11-27):** contar la necesidad es lo principal del inicio, así que el asistente de agendar (`FormularioAgendar`, variante `recorrido`) va arriba del todo, antes de planes y cifras, en una sola tarjeta sin pestañas con cuatro hitos visibles: **Tu problema → Tu especialista → Tu cita → En marcha**. El cliente escribe su problema (o elige una idea rápida); si ARIA identifica la especialidad, la tarjeta pasa sola a la cita y deja arriba, resumido, lo que contó y lo que se entendió (con opción de cambiar la especialidad); si ARIA necesita una aclaración, se queda en la pregunta. Modalidad, horario y pago son los del Paso 2/3 del agendamiento. Al confirmar, la tarjeta muestra «Tu caso ya está en marcha» con los pasos siguientes y no redirige: refresca las cifras del inicio. El estado vacío «Aún no tienes casos abiertos» y el acceso rápido «Agendar cita» se retiran por duplicar la tarjeta; la cifra «Próxima cita» sin citas lleva a `#resolver`. Si los datos de agenda no se pueden leer, el inicio vuelve al botón «Agendar cita» hacia `/panel/agendamiento`. Origen: comentario de negocio (Galo, 27-nov-2026) y maqueta `TRANQUI/demo/cliente-del-problema.html`.
  - **Trámite o cita, y «Mis necesidades» (`TRQ-043`, 2026-11-28):** lo que el cliente cuenta puede acabar en un **trámite** que tranqi hace por él o en una **cita** con un especialista. Antes de llamar a ARIA, el recorrido comprueba si lo contado es un trámite del catálogo de comercio (productos `SERVICIO` de la categoría `tramites`, «Trámites Puntuales»: notarizaciones, poderes, declaraciones juramentadas, salida de menores…) con reglas sobre el texto y las etiquetas del producto (`modulos/tramites/deteccion.ts`); si el cliente pide un abogado o describe un conflicto (despido, herencia, divorcio, demanda…), sigue a la cita. En el camino del trámite los hitos son **Tu necesidad → Tu trámite → Pedirlo → En marcha**: se muestra lo que se entendió, lo que tranqi hace por él, el plazo, las opciones del producto con su precio con IVA, los requisitos del catálogo y el pago con el checkout de siempre; «Prefiero hablarlo antes con un abogado» lo lleva a la cita. Al pagar, «Tu trámite ya está en marcha». El widget `agendar_cita` usa ahora este mismo recorrido (título «Resolver una necesidad»). Para el cliente, el panel `Agendamiento` se llama **Mis necesidades** y el widget `mis_citas` (mismo código) reúne los trámites pagados (pagos `APROBADO` cuya variante es un trámite del catálogo) y las citas, con filtro Todas/Trámites/Citas. Sin tabla nueva: aún no hay seguimiento por pasos del trámite (eso es del rol Gestor, `TRQ-GES-001`), ni se aplica el descuento de plan en gestores y trámites (`DESCUENTO_GESTORES`). Origen: comentario de negocio (Galo, 28-nov-2026: «Agendamiento debe ser más citas o necesidades, ejemplo quiero sacar la escritura de la notaría, o quiero una cita con abogado») y maqueta `TRANQUI/demo/cliente-necesidades.html`.
- **✅ Planes y servicios rediseñados (2026-11-07, maqueta `TRANQUI/demo/planes.html`):**
  - `RejillaPlanes` abre con un carrusel de destacados: la foto del catálogo de fondo con degradado lateral. **Desde el 2026-11-14 (`TRQ-022`, correcciones del cliente):** una diapositiva por modalidad (variante) del plan principal, cada una con su tono (violeta, esmeralda, azul); los servicios ya no entran al carrusel salvo que no haya plan. **Desde el 2026-11-16 (`TRQ-023`):** los tonos pasan a plena saturación y cada variante lleva su propia foto (`var_detalle_variante.portada_url`; si falta, se usa la del producto).
    - El selector deslizante de modalidades lleva a la diapositiva de cada una. Los beneficios salen de los `derechos` de cada variante.
    - Si la variante es `ANUAL`, el titular dice el precio «al año» (resaltado) y debajo se muestra lo que equivale al mes, con la nota «un pago de $X al año».
    - El carrusel avanza cada 12 s y se detiene al pasar el ratón o al usarlo.
  - Debajo, los trámites y servicios aparecen en tarjetas con foto y filtro por categoría. Si un servicio tiene varias opciones, un selector breve las ofrece antes del checkout.
  - El plan corporativo (B2B) no se ofrece a personas.
  - La banda de campañas informativas del inicio del panel se sustituye por un aviso discreto (`AvisoLegalDiscreto`), que el usuario puede ocultar. Usa los mismos datos y tiene el aspecto de tranqi. Desde el 2026-11-14 no rota: muestra el aviso de más prioridad y, al ocultarlo, el siguiente.
- **Orientación y Consulta Telemática:** Atención de consultas preliminares asistidas por ARIA (`trq_consulta_rapida`), escalamiento a reserva de citas profesionales (`PLT-020` / `TRQ-ABG-004`) y acceso a salas de videoconsulta telemática segura.
- **Portal de Casos y Patrocinio Judicial (Parcial: el inicio ya muestra el caso abierto más reciente; el resto pendiente):** Solicitud de patrocinio legal por materias, visualización de la línea de tiempo procesal del caso, abogados asignados, próximas audiencias y actuaciones procesales sincronizadas desde el SATJE.

### TRQ-CLI-002 — Módulo Express de Revisión de Contratos y Minutas
**Responsable:** Jesus Navarrete | **Estado:** ⏳ Pendiente (0%)
- Carga de contratos en Word/PDF desde la Billetera para revisión preventiva antes de la firma.
- Devolución del dictamen legal con semáforo de riesgo (cláusulas abusivas, penalidades, contingencias tributarias).

### TRQ-CLI-003 — Directorio Público de Abogados Verificados
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado (100%)
- Carrusel público en la landing page (`/api/abogados-publicos`) y búsqueda por especialidad y provincia.

### TRQ-CLI-004 — Calculadora de Honorarios y Pensiones
**Responsable:** Jesus Navarrete | **Estado:** ⏳ Pendiente (0%)
- Simulador de pensiones alimenticias conforme a la tabla oficial del MIES / Consejo de la Judicatura y cálculo de liquidaciones laborales por despido intempestivo / desahucio.

---

### TRQ-024 — Landing pública de la membresía

Página `/` (`apps/tranqi-web/modulos/landing`), rehecha el 2026-11-16 a partir del «Recorrido gráfico de la landing membresía», revisión 1, y del brandbook (tipografía Inter). Maqueta aprobada: `maquetas/landing-membresia-v2.html`.

- **Bloques, en este orden:** Hero (precio «desde» del catálogo, `/api/planes-publicos`) · Cómo funciona (3 pasos) · Qué incluye la membresía (6 beneficios) · Soluciones legales (collage) · Planes: Personas y **Empresas** · ¿Tienes una duda legal? · Red de expertos · ¿Eres abogado? · Contacto · FAQ · Nosotros.
- **Menú:** Planes (Personas / Empresas) · Cómo funciona · Beneficios · Red profesional · Nosotros · Contacto · Ingresar.
- **Destinos:** «Contrata aquí» → `/ingresar`; Empresas → `/empresas/contacto`; «¿Eres abogado?» → `/abogados`; «Hablar con tranqi ahora» abre el buddie (PLT-004).
- **Formulario «Escríbenos»:** tres públicos (para mí, mi empresa, soy abogado). Valida con Zod, avisa por correo a operaciones y, si es una empresa, la registra en `tranqui_legal.trq_contacto_empresa`. Campo trampa contra robots.

## 3. Módulos para el Rol Abogado (Socio Profesional)

### TRQ-ABG-001 — Acreditación, Negociación de Contratos en Markdown (.MD) y Contratación Dual
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado y Verificado (100%)

#### Ciclo de Vida de Acreditación, Negociación y Versionamiento de Contratos:

```mermaid
graph TD
    A["1. Solicitud de Postulación"] -->|Revisión SENESCYT y Foro de Abogados| B["2. Validación por Operador / Admin"]
    B --> C["3. Operador Edita Contrato en Markdown (.MD)"]
    C --> D["4. Previsualización y Descarga de Borrador PDF"]
    D -->|Notif 1: Contrato vN Emitido / Ajustado| E{"5. Opciones del Solicitante (vN)"}
    E -->|"Opción 1: Aceptar y Firmar"| F["Firma Digital .p12 con QR Oficial / Manual PDF"]
    E -->|"Opción 2: Enviar Comentarios"| G["Observaciones sobre Cláusulas (Sin Aceptar)"]
    G -->|Notif 2: Observaciones vN al Operador| C
    F -->|Notif 3: Contrato vN Firmado por Abogado| H["6. Operador Contra-Firma Digitalmente vN"]
    H -->|Firma Digital .p12 de Tranqi| I["7. Contrato Bi-firmado y Activación de Rol ABOGADO"]
    I -->|Notif 4: Bienvenido a Tranqi| J["8. Socio Abogado 100% ACTIVO"]
```

#### Reglas de Negociación, Edición y Versionamiento Inmutable:
1. **Edición Dinámica en Markdown (.MD) por Operador/Admin:**
   - El operador o administrador puede editar directamente las cláusulas del contrato en un editor Markdown (.MD) antes de emitir la versión `vN` al solicitante.
   - Cuenta con soporte de variables dinámicas interpoladas (`{{nombre_completo}}`, `{{cedula}}`).
   - Dispone de **Previsualización en tiempo real en PDF** y **Descarga del borrador vectorial en PDF** antes de aprobar y emitir la versión.
2. **Opciones Exclusivas del Postulante:**
   - **Opción 1 (Aceptar y Firmar Contrato vN):**
     - *Firma Electrónica en Línea (.p12 / .pfx):* Asistente interactivo en navegador (Zero-Custody) con posicionamiento visual libre, estampa de QR oficial ecuatoriano y descarga de copia firmada.
     - *Firma Manual / Escaneada (PDF):* Descarga del PDF oficial, firma física, escaneo y subida en PDF.
   - **Opción 2 (Enviar Comentarios / Observaciones sin Aceptar):**
     - El postulante formula observaciones específicas sobre cláusulas, guardadas inmutablemente y notificadas de inmediato al staff.
3. **Firma y Contra-Firma sobre la Última Versión Activa:**
   - Ambas partes firman y contra-firman siempre sobre la versión más reciente emitida (`v1`, `v2`, `v3`...).
4. **Trazabilidad Inmutable en Base de Datos (`trq_version_contrato_socio`):**
   - Registro inmutable de cada versión, autor, rol (`ADMINISTRADOR`, `OPERADOR`, `SOLICITANTE`), timestamp, motivo y archivo PDF bi-firmado.
5. **Notificaciones Bidireccionales Clarificadas por Fase:**
   - *Fase 1 (Emisión/Ajuste):* `📋 Contrato de Sociedad (Versión N) Emitido — Revisa y Firma` (Operador ➔ Solicitante).
   - *Fase 2A (Observaciones):* `💬 Observaciones al Contrato (Versión N) de {nombre}` (Solicitante ➔ Staff).
   - *Fase 2B (Firma del Abogado):* `📄 Contrato (Versión N) Firmado por el Abogado — Listo para Contra-Firma` (Solicitante ➔ Staff).
   - *Fase 3 (Contra-Firma y Activación):* `🎉 ¡Bienvenido a tranqi! Contrato Bi-firmado y Activación Exitosa` (Staff ➔ Solicitante).

---

### TRQ-ABG-002 — Despacho Virtual y Expediente Digital
**Responsable:** Kleber Toapanta / Jesus Navarrete | **Estado:** ⏳ Pendiente (0%)
- Bandeja de causas asignadas, acceso a los documentos compartidos por los clientes, gestor de escritos judiciales y bitácora de actuaciones.

---

### TRQ-ABG-003 — Firma Electrónica Avanzada PAdES en Navegador (Zero-Custody)
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado y Verificado (100%)

#### Arquitectura de Criptografía sin Custodia en Servidor:
1. **Descifrado Local:** El navegador procesa el archivo `.p12`/`.pfx` mediante `node-forge` en memoria volátil (`ArrayBuffer`).
2. **Validación X.509:** Extracción en tiempo real del nombre del titular, cédula/RUC, entidad certificadora (Security Data, BCE, CJ, ANFAC, etc.), número de serie y período de validez.
3. **Estampa Visual PAdES:** Utilizando `pdf-lib`, se dibuja el recuadro oficial de firma con sello institucional, timestamp oficial de Ecuador (ECT), razón jurídica, número de serie y hash criptográfico SHA-256.
4. **Purga Inmediata de Memoria:** Las claves privadas y contraseñas se eliminan de la memoria inmediatamente tras generar el PDF firmado. **Nunca se transmiten por red ni se almacenan en servidores backend**.

---

### TRQ-ABG-004 — Agenda Profesional, Citas Presenciales, Tracking en Línea de Tiempo y Sincronización de Calendarios (.ics)
**Responsables:** Kleber Toapanta / Jesus Navarrete | **Estado:** ✅ Implementado (100%)  
**Estándar de Plataforma:** [`PLT-020`](../plataforma/especificacion-funcional.md#plt-020--agenda-disponibilidad-citas-y-consulta-telemática) (Motor Común `comun_agenda` y `@eco/agenda`)

#### 1. Diagnóstico y Corrección de Vulnerabilidad Funcional en Producción
- **Falla detectada:** La herramienta actual del cliente `agendar_cita` (`apps/tranqi-web/modulos/asistente/herramientas-cliente.ts:180`) inserta registros en `tranqui_legal.trq_cita` omitiendo `cit_abogado_id` y `cit_fin_en`. Como la política RLS del abogado (`trq_cita_abogado_select`) filtra por su propio `cit_abogado_id`, **toda cita creada de este modo queda huérfana e invisible para cualquier abogado**.
- **Solución:** Se retira `agendar_cita` y se reemplaza por la herramienta transaccional `reservar_cita` apoyada en la función RPC `tranqui_legal.trq_fn_reservar_cita()`.
- **Blindaje RLS:** Se elimina la política `trq_cita_cliente_insert` que permitía al cliente insertar directamente por cliente Supabase sin validar franjas horarias ni anti-solape. Toda creación de cita exige invocar la función RPC transaccional.

#### 2. Modelo de Datos Especializado en `tranqui_legal`
Para articular con `comun_agenda` (PLT-020) y desacoplar la especialidad de la solicitud de acreditación original, se incorporan las siguientes entidades:

1. **Especialidades y Cobertura Territorial (N:M independientes):**
   - `trq_abogado_materia`: `amt_abogado_id` (FK `trq_abogado`), `amt_materia_id` (FK `trq_materia`).
   - `trq_abogado_provincia`: `apr_abogado_id` (FK `trq_abogado`), `apr_provincia_id` (FK `cat_provincia`).
   - *Backfill automático:* Se migran inicialmente desde `trq_solicitud_materia` y `trq_solicitud_provincia` de las solicitudes aprobadas, permitiendo al abogado actualizar su catálogo sin alterar la solicitud histórica.
2. **Ampliación Aditiva de `tranqui_legal.trq_cita`:**
   - `cit_reserva_id uuid references comun_agenda.age_reserva(res_id)`: Enlace al motor de ocupación y anti-solape (`btree_gist`).
   - `cit_tipo_cita_id uuid references comun_agenda.age_tipo_cita(tci_id)`: Enlace al tipo de consulta.
   - `cit_origen text check (cit_origen in ('panel', 'asistente', 'operador', 'escalado_rapida'))`.
   - `cit_sala_nombre text`, `cit_sala_expira_en timestamptz`: Parámetros de la sala de videoconsulta.
   - `cit_confirmada_en timestamptz`.
   - `cit_cancelada_por uuid references comun_seguridad.seg_usuario(usu_id)`.
   - `cit_modalidad_cobro text check (cit_modalidad_cobro in ('no_aplica', 'cubierto_por_plan', 'cupon_gratis', 'pagada_pasarela'))`.
   - `cit_recordatorio_24h_enviado timestamptz`, `cit_recordatorio_1h_enviado timestamptz`: Control idempotente para el despachador de alertas agnóstico (Vercel / Linux propio).
3. **Tipos de Cita como variantes de `comun_comercio` (no un catálogo propio):**
   - En lugar de desvirtuar el catálogo canónico de 12 materias del Código Orgánico de la Función Judicial (Civil, Penal, Familia y Niñez, Laboral, etc.) con términos coloquiales como "Divorcio" o "Conciliación" (que corresponden a figuras jurídicas o métodos MASC transversales), estos se modelan como **variantes de servicio en `comun_comercio.com_variante`**, con su materia rectora y su duración declaradas en `var_detalle_variante` (`{"materia_codigo": ..., "duracion_min": ...}`).
   - **No se crea `age_tipo_cita`.** Un catálogo de tipos de cita paralelo al de productos violaría el [ADR-0003](../../arquitectura/adr/0003-catalogo-compartido.md): de la variante ya salen duración, precio e IVA, y es lo que el cliente compra. El cliente pide lo que entiende ("quiero divorciarme") y el sistema clasifica y rutea por materia.
   - Variantes previstas: divorcio de mutuo acuerdo (Familia y Niñez, 45 min), conciliación extrajudicial (Civil / Familia, 60 min), accidente de tránsito (Tránsito, 45 min), orientación inicial breve (15 min) y consulta de patrocinio formal (45 min).

#### 3. Consulta Rápida con ARIA y Escalado (`trq_consulta_rapida`)
- Tabla `trq_consulta_rapida`:
  - `crp_id uuid primary key default gen_random_uuid()`.
  - `crp_usuario_id uuid references comun_seguridad.seg_usuario(usu_id)`.
  - `crp_conversacion_id uuid references tranqui_legal.trq_conversacion(cnv_id)`.
  - `crp_pregunta text not null`, `crp_materia_sugerida_id uuid`, `crp_tipo_cita_sugerido_id uuid`.
  - `crp_resuelta boolean default false`.
  - `crp_escalada_en timestamptz`, `crp_cita_id uuid references tranqui_legal.trq_cita(cit_id)`.
- **Frontera Ética en el Prompt de ARIA:** ARIA orienta al ciudadano en lenguaje simple y pedagógico, pero **no patrocina ni asegura resultados judiciales**. Cuando el asunto implica plazos de prescripción, revisión de pruebas o demanda formal, ARIA emite el bloque interactivo `tranqi:opciones` en la barra del chat para que el cliente escoja un especialista y reserve una cita.

#### 4. Opciones Estructuradas en Chat (`BarraAsistente.tsx`)
El asistente debe poder emitir bloques interactivos estructurados además de texto plano. **Aún no está construido:** hoy `BarraAsistente.tsx` renderiza solo texto. Formato previsto:
````
```tranqi:opciones
{
  "pregunta": "¿Cuál horario prefieres para tu consulta?",
  "opciones": [
    { "id": "slot_uuid_1", "titulo": "Dra. Paula Andrade", "detalle": "Familia · Martes 10:00 · Virtual" },
    { "id": "slot_uuid_2", "titulo": "Dr. Fernando Mora", "detalle": "Familia · Martes 15:30 · Virtual" }
  ],
  "permite_texto_libre": true
}
```
````
La barra renderiza tarjetas seleccionables que inyectan la respuesta del cliente de forma fluida y transparente para el LLM.

#### 5. Onboarding Conversacional de Disponibilidad del Abogado
- Cuando un abogado accede a su panel y su agenda no está configurada (`agp_configurada_en is null`), ARIA inicia un diálogo de onboarding guiado:
  * Pregunta días laborales, franjas horarias, duración estimada y modalidad (virtual / presencial en despacho).
  * Solicita confirmación explícita con un resumen claro antes de invocar `age_fn_configurar_agenda()`. Nunca escribe disponibilidad sin la confirmación del profesional.

#### 6. Videoconsulta Telemática Segura (Google Meet)
- El enlace lo genera la API de Google Calendar sobre el calendario del abogado (`decisiones-validadas-negocio.md` §2.A.9); las credenciales viven cifradas en Supabase Vault, nunca en tabla. Si Google falla o el abogado no ha conectado su calendario, **la cita se agenda igual** y el enlace queda pendiente.
- La URL oficial solo se suministra a usuarios autorizados por RLS en la ventana temporal activa: **desde 10 minutos antes hasta 30 minutos después** de la cita.

#### 7. Agendamiento y Modificación Manual por Operadores de Tranqi
Para brindar soporte integral a clientes corporativos, personas de la tercera edad o casos asistidos por la Mesa de Control:
- **Agendamiento Manual Asistido:** Los roles `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN` disponen de una acción en su panel para agendar citas directamente:
  * Buscador interactivo de clientes (`seg_usuario`) por cédula/RUC, correo o nombres.
  * Selector de socio abogado habilitado (`trq_abogado`), con visualización de materias y disponibilidad.
  * Definición de fecha, hora, modalidad y motivo, registrándose con `cit_origen = 'operador'`.
- **Modificación Manual de Citas:**
  * El operador puede reprogramar la fecha/hora o reasignar el abogado titular ante contingencias médicas o audiencias sobrevenidas del profesional.
  * Esta acción opera con independencia del cupo de reagendamientos del cliente, requiriendo motivo justificado en `comun_auditoria.aud_registro` y notificando en tiempo real a cliente y abogado.

#### 8. Política de Cancelaciones, Reagendamientos y Aceptación Obligatoria
Implementación estricta de la [`politica-cancelacion-reagendamiento-citas.md`](../../politicas/politica-cancelacion-reagendamiento-citas.md):
- **Parámetros Operativos de Tranqi:**
  * **Límite de Reagendamientos ($N$):** Máximo **1 reagendamiento** por cita (`cit_reagendamientos_restantes = 1` por defecto).
  * **REGLA ESTRICTA DE GRATUIDAD / CUPONES:** Toda consulta gratuita, de cortesía o cubierta al 100% por cupón promocional (`CUPON_GRATIS`, `PRIMERA_CITA`) **NO ADMITE REAGENDAMIENTO**. Si el cliente cancela o no asiste, el beneficio se considera consumido y el cupón expira.
  * **Antelación Mínima ($X$ horas):** Mínimo **12 horas** antes de la hora pactada para cancelar o reagendar con derecho a reembolso.
  * **Porcentaje de Reembolso Oportuno ($X\%$):** **80% de reembolso** acreditado a Billetera o pasarela Payphone (el 20% cubre costos de pasarela y reserva de agenda). Cancelaciones con menos de 12 horas o inasistencia (*No-Show* tras 15 minutos de espera): **0% de reembolso**.
- **Aceptación Contractual Obligatoria del Cliente:**
  * Previo a confirmar el pago en la web o acordar la cita con ARIA, el cliente debe marcar la casilla obligatoria: *"Acepto la Política de Cancelación y Reagendamiento (Máx. 1 cambio con 12h de antelación; citas gratuitas no admiten cambio)"*.
  * La base de datos almacena inmutablemente `cit_politica_aceptada_en` (timestamp) y `cit_politica_version` (ej. `'v1.0-2026-09'`).

#### 9. Estado de construcción (2026-09-06)

**Implementado y verificado contra la base:**
- **Horas operativas configurables** por el propio abogado en `/panel/agenda/disponibilidad`, o conversando con su asistente, que solo escribe tras repetir el resumen y recibir un sí explícito.
- **Reserva sin solapamiento garantizada por la base de datos** (restricción `EXCLUDE` sobre `comun_agenda.age_reserva`, por persona y no por registro de profesional).
- **Asignación por turno rotativo** entre los abogados de la materia, con reasignación manual del operador y **cola de contingencia**: si el abogado cancela, la cita del afiliado no se cancela.
- **Cobertura antes de cobrar:** la cita consume el cupo del plan del afiliado (`com_derecho_consumo`) si lo tiene, y solo si no, se cobra.
- **Herramientas del asistente** para ambos roles: `buscar_horarios`, `mi_cobertura`, `reservar_cita`, `cancelar_cita` del lado cliente; `mi_disponibilidad`, `configurar_disponibilidad`, `bloquear_agenda`, `citas_pendientes_de_confirmar` y `decidir_cita` del lado abogado.
- **Recordatorios de 24 h y 1 h** despachados por `PLT-021`.
- **Contacto directo del cliente (Celular / WhatsApp)** visible para el abogado y el operador en la tarjeta de la cita, con botones de 1 clic para **WhatsApp** (`wa.me` con saludo contextual de la cita) y **Llamar**, más edición rápida del teléfono del cliente.
- **Cambio de Fecha/Hora hasta 1 hora antes con comentario obligatorio y acción "Cambiar Hora y Confirmar" (`reagendar_y_aceptar`):** permite al abogado acordar una nueva hora con el cliente y confirmar la cita en un solo paso, dejando trazabilidad obligatoria en el Tracking.
- **Tracking unificado en Línea de Tiempo para todos los roles (`ABOGADO`, `OPERADOR`, `CLIENTE`):** línea de tiempo vertical cronológica con eventos de creación, asignación, confirmación, reprogramación, ejecución y notas de seguimiento.
- **Agendamiento y actualización automática de calendarios por correo (`.ics` RFC 5545) + Agenda Institucional de Tranqi:** adjunto `cita-tranqi-<id>.ics` (`METHOD:REQUEST` / `METHOD:CANCEL`, `UID` único por cita y `SEQUENCE` incremental) más botones de **Google Calendar**, **Outlook** y descarga `.ICS` enviados al cliente, al abogado asignado y a la cuenta de correo institucional de Tranqi (`notificaciones@tranqi24.com` / SMTP de `cfg_negocio`).

**Pendiente para el 100%:**
- **Sala de Google Meet** generada por la API de Google Calendar (`PLT-020` regla 7): la columna `cit_google_evento_id` y la ventana de acceso al enlace están; la Edge Function que crea el evento, no.
- **Bloques de opciones estructurados en el chat** (sección 4): hoy `BarraAsistente.tsx` renderiza únicamente texto plano. La conversación basta para reservar, pero el bloque interactivo está por construir.
- **Aceptación contractual** `cit_politica_aceptada_en` (sección 8): la columna aún no existe.
- **Sincronización inversa** del calendario del abogado hacia `age_bloqueo`.

---

### TRQ-ABG-005 — Verificación Inteligente de Identidad y Documentos con Aria (IA) en Registro de Abogados
**Responsable:** **Jesus Navarrete (IA) / Kleber Toapanta** | **Estado:** ✅ Implementado (100%)

#### 1. Descripción & Objetivos de Negocio
Integración del agente de IA multimodal **Aria** (`packages/agentes-ia`) en el flujo de postulación y registro de socios abogados (`/panel/solicitud-socio`). Aria valida en tiempo real la legibilidad y coherencia de la Cédula de Identidad/Pasaporte y ejecuta un **cotejo cruzado inmutable (Cross-Document Verification)** para certificar que el 100% de los documentos adjuntos (Título Universitario SENESCYT, Carnet del Foro de Abogados, RUC, Certificados) pertenezcan legítimamente a la misma persona registrada, previniendo suplantaciones y reduciendo la carga de auditoría humana en la Mesa de Control.

#### 2. Diagrama de Flujo de Inspección Inteligente de Identidad:

```mermaid
graph TD
    A["1. Postulante ingresa Nombres, Cédula y sube Identificación"] --> B["2. Aria analiza Documento de Identidad (OCR Multimodal)"]
    B --> C{"¿Coincide Cédula y Nombres del Formulario?"}
    C -->|No / Ilegible| D["❌ Alerta Inmediata: Documento ilegible o datos discordantes"]
    C -->|Sí| E["🟢 Identidad Base Certificada por Aria"]
    E --> F["3. Postulante carga Título SENESCYT, Matrícula del Foro y RUC"]
    F --> G["4. Aria ejecuta Cotejo Cruzado (Cross-Document Matching)"]
    G --> H{"¿Todos los documentos pertenecen al titular?"}
    H -->|Discordancia de Titular| I["🔴 Alerta Crítica: Documento pertenece a otra persona"]
    H -->|Coincidencia Plena| J["✅ Expediente 100% Validado por Aria listo para envío"]
    J --> K["5. Operador evalúa Dictamen con Score de Confianza en Mesa de Control"]
```

#### 3. Reglas de Negocio Estrictas:
1. **Extracción y Validación de Identidad Base:**
   - Aria extrae nombres, apellidos, número de identificación y fecha de caducidad de la cédula o pasaporte.
   - Si la similitud con los datos del formulario es `< 90%` o el Módulo 10 es inconsistente, se bloquea el avance con alerta explicativa.
2. **Cotejo Cruzado de Titularidad Única (Cross-Document Matching):**
   - Aria compara el titular extraído del Título SENESCYT, Matrícula del Foro de Abogados y RUC contra la Identidad Base validada.
   - Si se detecta un titular ajeno, se emite una alerta roja inmediata impidiendo el envío fraudulento.
3. **Semáforo de Confianza de Aria:**
   - 🟢 **90% - 100% (Aprobado):** Coincidencia plena.
   - 🟡 **70% - 89% (Observación):** Variación leve en nombres para revisión del operador.
   - 🔴 **< 70% (Rechazado):** Discrepancia crítica o documento ilegible.
4. **Persistencia e Inmutabilidad en Base de Datos:**
   - El dictamen de Aria se almacena en `tranqui_legal.trq_solicitud_socio.ssc_detalles` (`aria_validacion: { estado, score, documentos_auditados }`) y en `comun_auditoria.aud_registro`.

#### 4. Criterios de Aceptación (Gherkin):

```gherkin
Escenario: Validación exitosa de cédula concordante con el formulario
  Dado que el postulante ingresó "1719103986" y "Carlos Alberto Pérez Mena"
  Cuando sube la fotografía de su Cédula de Identidad en formato JPG
  Entonces Aria analiza la imagen en menos de 3 segundos
  Y muestra un distintivo verde: "✨ Identidad Validada por Aria: Carlos Alberto Pérez Mena (1719103986)"
  Y habilita la carga de los siguientes documentos probatorios.

Escenario: Detección de documento de título perteneciente a otra persona
  Dado que la Identidad Base validada pertenece a "Carlos Alberto Pérez Mena (1719103986)"
  Cuando el postulante sube un Título Universitario perteneciente a "María Fernanda López (1712345678)"
  Entonces Aria detecta la discrepancia de titular
  Y despliega una alerta: "⚠️ El documento cargado pertenece a María Fernanda López y no coincide con tu identidad"
  Y solicita volver a subir el documento correcto antes de permitir el envío.

Escenario: Mesa de Control con Dictamen de Aria para el Operador
  Dado que un operador ingresa a "/panel/socios" para evaluar una postulación
  Cuando abre el expediente del postulante
  Entonces visualiza la tarjeta "Inspección de Identidad Aria" con el desglose de similitud (100%), datos extraídos de cada documento y recomendación de aprobación directa.
```

#### 5. Contrato de API & Integración Técnica:
- **Endpoint:** `POST /api/agentes/aria-verificacion-identidad`
- **Request:** `{ solicitudId, documentoId, tipoDocumento, datosReferencia: { nombres, apellidos, cedula } }`
- **Response:** `{ ok: true, data: { resultado: "APROBADO" | "OBSERVACION" | "RECHAZADO", scoreConfianza: number, datosExtraidos, concordancia, observaciones } }`

> **Corregido el 2026-09-06 respecto a la versión anterior de este contrato**, que
> era `{ usuarioId, tipoDocumento, archivoBase64, archivoNombre, datosReferencia }`:
>
> - **Fuera `usuarioId`.** Un identificador de usuario en el cuerpo de la petición
>   lo elige quien llama, así que cualquiera podría analizar y firmar el dictamen
>   de la solicitud de otro. La identidad sale de la cookie de sesión. Es la misma
>   frontera que fija el [ADR-0005](../../arquitectura/adr/0005-frontera-de-identidad-en-herramientas-de-ia.md)
>   para las herramientas de IA, y aplica igual a un endpoint de la app.
> - **Fuera `archivoBase64`.** El documento ya está en el bucket privado; a Aria
>   se le pasa una URL firmada de 5 minutos (`document_urls` de ARIA descarga el
>   fichero del lado servidor: una imagen la ve el modelo tal cual; un PDF con
>   poco o ningún texto se rasteriza y también se ve). Mandar el fichero en el
>   cuerpo obligaría a reenviarlo entero al proveedor del modelo en cada reintento.

#### 6. Estado de implementación (2026-09-06)

| Pieza | Estado |
| :--- | :--- |
| Validación de cédula por módulo 10, sin IA | ✅ 15 pruebas |
| Comparación de nombres tolerante a orden, tildes y segundos nombres | ✅ |
| Extracción real del documento con Aria (visión) | ✅ verificada contra ARIA |
| Cotejo cruzado de titularidad y semáforo 🟢🟡🔴 | ✅ |
| Persistencia (`ssc_detalles.aria_validacion`, `dcs_analisis`) y RPC | ✅ verificado bajo RLS |
| Interfaz en `/panel/solicitud-socio` | ✅ el postulante lanza la verificación de sus documentos |
| Tarjeta de inspección en `/panel/socios/[id]` | ✅ arriba del expediente, antes de las acciones |

**El dictamen global es el mínimo de los documentos analizados, no la media.** Basta
que uno pertenezca a otra persona para que el expediente no quede verificado;
promediar dejaría pasar una suplantación con un 60 %.

---

## 4. Módulos para el Rol Operador y Administrador

### TRQ-ADM-001 — Gestión de Red Profesional, Invitación por Correo (/abogados), Conversión de Usuarios en Abogados, Registro Manual y Mesa de Control
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado y Verificado (100%)

- **Widget Operativo `gestion_red_abogados` (`GestionRedProfesionalWidget.tsx`)** preconfigurado en `panel_red_profesional` y `panel_administrar` para `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN`, y en `/panel/socios`:
  1. **Conversión de Usuarios Existentes a Socio Abogado:** Buscador en vivo sobre `comun_seguridad.seg_usuario` por nombre o correo para convertir cualquier usuario registrado en parte del equipo legal ingresando únicamente los datos mínimos necesarios (Cédula, Matrícula del Foro de Abogados, Especialidades Legales `trq_abogado_materia` y Provincias de Cobertura `trq_abogado_provincia`).
  2. **Registro Manual Directo (Sin depender de Autogestión):** Permite dar de alta a un nuevo socio abogado creando o vinculando su cuenta en `seg_usuario` y registrándolo en `tranqui_legal.trq_abogado` (`abg_solicitud_id` opcional/nullable, `abg_origen_registro = 'manual_operador' | 'conversion_usuario'`).
  3. **Convocatoria e Invitación de Abogados por Correo Electrónico (Individual y Lista Masiva):**
     - Botón de acción **`Invitar Abogados`** en la cabecera de `GestionRedProfesionalWidget` que despliega un modal de convocatoria.
     - Soporta **ingreso individual**, **pegado de lista de múltiples correos** (separados por comas, punto y coma, espacios o saltos de línea) y **carga de archivo (`.csv` / `.txt`)** con extracción y deduplicación automática de direcciones válidas.
     - Despacha un correo electrónico institucional HTML (vía SMTP de Supabase Vault / variables de entorno / Edge Function `enviar-correo`) con mensaje personalizado opcional y botón CTA directo al portal oficial de registro de abogados: **`https://www.tranqi24.com/abogados`**.
     - Si algún destinatario ya posee cuenta en la plataforma, genera además una notificación `IN_APP` con el enlace directo y registra el envío en la bitácora de campañas.
  4. **Catálogo Resiliente de Zonas de Cobertura (24 Provincias del Ecuador):** Carga garantizada de las 24 provincias (`comun_catalogo.cat_provincia` con respaldo en servidor y cliente) tanto en el modal de incorporación/edición del operador como en la autogestión del abogado (`MiPerfilRedAbogadoWidget`), permitiendo seleccionar provincias individuales o cobertura nacional completa.
  5. **Gestión Dinámica del Catálogo de Especialidades Legales (`tranqui_legal.trq_materia`):**
     - Permite al operador o administrador **agregar nuevas especialidades legales** y **eliminar o desactivar especialidades existentes** tanto directamente dentro del bloque *Especialidades Legales* del modal de incorporación/edición (`+ Gestionar / Agregar`) como desde el botón de cabecera **`Especialidades`**.
     - *Salvaguarda de Integridad Referencial:* Al eliminar una especialidad, se desvinculan las relaciones operativas en `trq_abogado_materia` y `trq_solicitud_materia`, y si existen causas históricas vinculadas (`trq_caso_judicial` o `trq_consulta_rapida`), se aplica baja lógica (`mat_activa = false`) sin romper la trazabilidad ni las variantes de `comun_comercio`.
  6. **Trazabilidad de Registro y Aceptación Obligatoria del Usuario Convertido (`PLT-003.11`):**
     - **Auditoría Visible en Tabla (`Registro / Aceptación`):** Cada registro de abogado almacena y exhibe quién lo incorporó (`Por: nombre y correo del operador/admin`), la fecha y hora exacta de alta (`Alta:`), el estado de aceptación (`✓ Aceptado`, `⏳ Pendiente Aceptación`, `✕ Rechazado`) y la fecha/hora exacta en que el usuario confirmó su aceptación (`Aceptó:`).
     - **Confirmación de Aceptación del Usuario antes de Activar el Rol:** Cuando se convierte un usuario registrado de la plataforma en `ABOGADO` (o se le asigna cualquier nuevo rol desde usuarios registrados), **no se cambia ni activa el rol de forma inmediata**. Se registra la propuesta en estado `pendiente_aceptacion` (`usu_detalle_usuario.propuestas_cambio_rol` y `ficha_abogado.estado_aceptacion = 'pendiente_aceptacion'`) y se envía una notificación In-App/Push y Correo Electrónico con la opción **`Confirmar Aceptación (Socio Abogado)` / `Aceptar Rol`** o **`Rechazar`**.
     - **Activación al Confirmar:** Únicamente cuando el usuario presiona **`Aceptar Rol`** desde su bandeja de notificaciones (`WidgetNotificacionesCliente`), el sistema activa el perfil `ABOGADO` en `seg_membresia` y `seg_membresia_perfil`, pasa `abg_estado` a `'verificado'`, inicializa su agenda base Lun–Vie 09:00–17:00 (`40 cupos/sem` Presencial y Teleconsulta) y recarga el portal como Socio Abogado.
     - **Botón `Notificar` en Mesa Operativa:** Permite al operador enviar o reenviar en cualquier momento la solicitud de aceptación y notificación por correo y plataforma a cualquier abogado registrado (incluyendo los incorporados previamente).
     - **Control de Casos Asignados, Baja Lógica de Rol e Historial Cronológico (`PLT-003.12`):**
       - Queda prohibido el uso de diálogos nativos de navegador (`window.confirm`); toda confirmación utiliza el modal institucional estilizado de la plataforma (`ModalNotificacionPush`).
       - Antes de dar de baja el rol de Socio Abogado (`Baja Rol`), el sistema verifica automáticamente en `trq_caso_judicial`, `trq_caso_abogado_equipo` y `trq_cita` que el abogado **no tenga casos judiciales activos ni citas programadas pendientes**. Si registra causas o citas activas, el sistema bloquea la baja y exige reasignarlas o cerrarlas primero.
       - La eliminación o retiro de rol es **100% lógica (`baja_logica = true`)**: nunca se elimina físicamente la fila de `trq_abogado`, ni sus especialidades, ni su historial de honorarios, permitiendo reactivar el rol en el futuro sin pérdida de trazabilidad.
       - Todo movimiento (`PROPUESTA_ASIGNACION`, `ACEPTACION_USUARIO`, `RECHAZO_USUARIO`, `ACTIVACION_ROL`, `SUSPENSION_ROL`, `BAJA_LOGICA_ROL`, `ACTUALIZACION_FICHA`) se almacena en `usu_detalle_usuario.historial_cambios_rol` y puede consultarse desde el botón **`Historial`** en la fila del abogado.
  7. **Notificaciones Multicanal Garantizadas (`EMAIL` + `PUSH` + `IN_APP` Persistente en `seg_usuario` + Bitácora) en Conversión y Cambios de Estado:**
     - **Propuesta de Conversión a Socio Abogado (`PROPUESTA_CONVERSION`):** Envía correo electrónico institucional HTML y notificación Push/In-App persistida directamente en `comun_seguridad.seg_usuario.usu_detalle_usuario` (garantizando entrega 100% confiable entre instancias Serverless de Vercel) informando quién lo postuló, las especialidades/provincias asignadas y habilitando los botones de aceptación o rechazo.
     - **Cambio de Estado a Suspendido (`SUSPENDIDO` / `CONVERSION_SUSPENDIDO`):** Notifica por correo y Push/In-App que su perfil profesional y la recepción de nuevas citas han sido pausados temporalmente, manteniendo activo su acceso estándar como usuario.
     - **Reactivación de Perfil (`ACTIVADO`):** Notifica por correo y Push/In-App que su cuenta de Socio Abogado y su agenda de citas están nuevamente activas.
     - **Actualización de Ficha (`ACTUALIZADO`) y Retiro de la Red (`RETIRADO`):** Notifica cualquier ajuste administrativo de especialidades/cobertura o la baja de la red profesional.
  8. **Configuración de Disponibilidad desde Mesa Operativa y Autogestión (`mi_perfil_abogado`):** Tanto el operador desde `GestionRedProfesionalWidget` como el propio abogado desde `MiPerfilRedAbogadoWidget` (`/panel/red-profesional?widget=mi_perfil_abogado` y `/panel/agenda/disponibilidad`) pueden gestionar sus **Especialidades Legales**, **Zonas de Cobertura (Provincias)** y su **Disponibilidad de Citas Presenciales y Teleconsulta** (modalidad `ambas`, `virtual` o `presencial`, dirección de consultorio, duración de cita y horarios por día de la semana).
  9. **Purga Total de Solicitudes de Socio Abogado:** Eliminación física completa de todas las solicitudes previas en `tranqui_legal.trq_solicitud_socio` y sus tablas dependientes (`trq_fn_purgar_solicitudes_socio`), más botón de purga manual en la consola operativa.
  10. **Criterio de Gobernanza Dual (`manual_operador` vs. `autogestion`):** La incorporación o conversión directa ejecutada por un Operador/Administrador (`origen_registro = 'manual_operador'`) constituye una **Acreditación Interna Directa** que habilita inmediatamente el perfil `ABOGADO`, mientras que las postulaciones externas captadas por invitación (`/abogados`, `origen_registro = 'autogestion'`) mantienen el flujo formal de validación documental con ARIA (`TRQ-ABG-005`) y firma de contrato `.p12` (`TRQ-ABG-001`).
- Panel de evaluación de solicitudes (`/panel/socios` y `/panel/administrar`), validación de títulos SENESCYT y matrículas del Foro de Abogados, con exigencia estricta de MFA TOTP (`aal2`).
- **Módulo de Contra-Firma Digital Institucional:** El operador/administrador visualiza el contrato firmado por el abogado y ejecuta la contra-firma digital de Tranqi con certificado `.p12` institucional, generando el **Contrato Bi-firmado oficial**.
- **Activación Inmediata de Credenciales:** Al completar la contra-firma, se actualiza el registro en `trq_abogado`, se asigna el perfil `ABOGADO` en `seg_membresia_perfil` y se despacha la notificación formal de bienvenida.
- **Indicadores Contextuales de la Tabla de Socios:**
  - `🎉 Contrato Bi-firmado` ➔ Botón `Ver Expediente`.
  - `📄 Contrato Listo para Contra-firma` ➔ Botón `Contra-firmar y Activar`.
  - `📝 Propuesta Word (N)` ➔ Botón `Revisar Propuesta`.
  - `✍️ Esperando Firma del Abogado` ➔ Estado en espera.
  - `⏳ Postulación Inicial` ➔ Botón `Evaluar`.
- **Notificaciones Automáticas Multicanal (In-App, Push y Email):**
  - *Fase 1:* `📋 ¡Credenciales Validadas! — Descarga y Firma tu Contrato de Sociedad`.
  - *Fase 2:* `📄 Contrato Firmado Recibido — Listo para Verificación y Contra-Firma`.
  - *Fase 3:* `🎉 ¡Bienvenido a tranqi! Contrato Bi-firmado y Cuenta de Socio Abogado Activada`.

### TRQ-ADM-002 — Asignación de Casos y Liquidación de Honorarios
**Responsable:** Kleber Toapanta / Jesus Navarrete | **Estado:** ⏳ Pendiente (0%)
- Ruteo inteligente de causas a abogados según especialidad, carga procesal y provincia.
- Liquidación periódica de honorarios deduciendo la comisión de intermediación de la plataforma.

### TRQ-ADM-003 — Auditoría Transversal BDD y Telemetría
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado (100%)
- Tablero DataGrid de auditoría en `/panel/auditoria` con trazabilidad Antes/Después por triggers en `comun_auditoria.aud_registro`.

---

## 5. Módulo Core de Consultorio Jurídico (LPMS), Archivo Digital y Agentes IA

---

### TRQ-CRM-001 — CRM Jurídico: Gestión de Clientes, Registro Manual Asistido, Validación ARIA y Conflict Check
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado y Verificado (100%)

#### 1. Descripción
Módulo central de administración y ciclo de vida de clientes (Personas Naturales y Jurídicas) que permite su captación e ingesta multicanal: auto-registro web, captura conversacional WhatsApp con ARIA y **alta manual asistida** ejecutada por operadores, recepcionistas o abogados desde el panel.

#### 2. Tipología y Estructura del Cliente

1. **Persona Natural (Ciudadano):**
   - Cédula ecuatoriana (validación estricta de algoritmo Módulo 10) / Pasaporte.
   - Nombres, Apellidos, Estado Civil, Profesión/Ocupación, Teléfonos, Correo electrónico, Domicilio y Casillero Judicial electrónico.
   - **Manejo de Apoderados / Representantes Legales Opcionales:**
     - Toggle colapsable: *"¿Actúa a través de Apoderado, Tutor o Representante Legal?"*
     - Permite ingresar: Nombres del Apoderado/Tutor, Cédula/Pasaporte, Calidad de Representación (*Apoderado General, Apoderado Especial / Procuración Judicial, Representante Legal de Menor en Juicio de Alimentos, Albacea / Administrador Hereditario, Tutor/Curador*) y Notaría/Vigencia.

2. **Persona Jurídica (Empresas / Instituciones / S.A.S.):**
   - RUC de 13 dígitos (validación de Módulo 11 para sociedades privadas/públicas), Razón Social, Nombre Comercial / Fantasía, Actividad Económica / Sector, Dirección Matriz / Sucursal y Casillero Judicial electrónico corporativo.
   - **Representante Legal Principal (Obligatorio para Contratos y Demandas):**
     - Nombres y Apellidos, Cédula de Identidad, Cargo estatutario (*Gerente General, Presidente, Director Ejecutivo, Apoderado Especial*), Fecha de Vigencia / Vencimiento del Nombramiento, y Correo/Celular directo.
     - **Inspección y Certificación con ARIA OCR:** Carga del PDF/imagen del Nombramiento inscrito en el Registro Mercantil; ARIA extrae el titular, cargo, notaría, fecha de inscripción y calcula la vigencia (ej. 2 años), emitiendo el distintivo *"✨ Nombramiento Vigente validado por ARIA (Vence: Oct 2027)"*.
   - **Contacto y Notificaciones Corporativas:**
     - Correo de Facturación Electrónica y Notificaciones Legales.
     - Celular / WhatsApp de Enlace Administrativo.

3. **Log Interactivo de Extracción y Auditoría de Mapeo ARIA OCR en Pantalla:**
   - Panel desplegable en tiempo real que desglosa el 100% de la información extraída del documento oficial cargado (Cédula, RUC digital SRI, Pasaporte o Nombramiento).
   - **Clasificación Dual de Trazabilidad:**
     - 🟢 **Mapeados al Formulario:** Datos vinculados automáticamente a los campos interactivos en pantalla (ej: *Razón Social ➔ Campo `razonSocial`*, *NUI ➔ Campo `identificacion`*), marcados con el badge `✨ Leído por ARIA`.
     - 🔵 **Metadatos Perfil Digital (JSONB Inmutable):** Información complementaria custodiada en `clp_detalle_cliente` (ej: *Nacionalidad, Lugar/Fecha Nacimiento, Estado Civil, Cónyuge, Código Dactilar, Tipo de Sangre, Donante, Código MRZ, Notaría, Período de Funciones*).
   - Filtros rápidos por estado de mapeo y botón de copiado rápido al portapapeles.

#### 3. Reglas de Negocio Validadas

1. **Flujo de Continuidad Post-Alta Manual:**
   - Al completar el formulario de alta manual en el despacho, el sistema ofrece 3 acciones inmediatas para máxima agilidad operativa:
     * `[Solo Guardar]`: Almacena el perfil en el CRM y permanece en la bandeja.
     * `[Guardar y Radicar Expediente]`: Guarda al cliente e inmediatamente abre el asistente de creación de expediente (`TRQ-MAT-YYYY-XXXXX`).
     * `[Guardar y Agendar Cita]`: Guarda al cliente y despliega el modal de agendamiento en `comun_agenda` (`PLT-020`).
2. **Detección Automática de Duplicados:**
   - Búsqueda en tiempo real por número de identificación (Cédula/RUC) o correo electrónico en `comun_seguridad.seg_usuario` y `tranqui_legal.trq_cliente_perfil` para evitar cuentas duplicadas.
3. **Verificación de Conflicto de Intereses (*Conflict Check*) con Alerta en Ámbar:**
   - Al registrar un cliente o ingresar su contraparte procesal, la función `trq_fn_verificar_conflicto_intereses()` busca coincidencias en litigios activos.
   - **Comportamiento Validado:** Si se detecta que la contraparte ya es cliente activo en la red, el sistema despliega un banner de advertencia en ámbar: *"⚠️ Advertencia de Conflicto: La contraparte figura en el caso TRQ-MAT-2026-00012 (Dra. Paula Andrade)"*.
   - **No bloquea la radicación:** Permite continuar el registro, pero deja constancia inmutable en `comun_auditoria.aud_registro` y notifica a la Mesa de Control para supervisión ética.
4. **Visibilidad Segmentada por Privacidad (RLS):**
   - **Operadores y Administradores:** Acceso global a la base 360° de clientes de la red Tranqi.
   - **Socios Abogados:** Visibilidad restringida por RLS exclusivamente a los clientes que tienen causas asignadas a su equipo o citas confirmadas con su despacho.
5. **Ficha Integral 360° del Cliente:** Pestaña unificada con: Datos Generales, Representante Legal validado por ARIA, Expedientes vinculados, Billetera de Documentos (`TRQ-COM-001`), Citas agendadas y Balance de Honorarios.
6. **Auto-Sincronización de Usuarios Web a Prospectos en el CRM:**
   - Todo usuario que se registra en la web (Google OAuth o correo/contraseña) genera de manera reactiva e inmediata su ficha en `trq_cliente_perfil` con estado `PROSPECTO` (`clp_detalle_cliente->>'estado_crm' = 'PROSPECTO'`).
   - Se le asigna un identificador provisional único `WEB-{UUID}` si aún no ha ingresado su cédula formal.
   - La bandeja de CRM incluye botón de sincronización masiva en tiempo real y auto-hidratación al cargar la vista.
7. **Requisitos Documentales Obligatorios y Sincronización Automática con la Billetera Digital (`TRQ-COM-001`):**
   - **Persona Natural (Registro Personal):** Es **obligatorio** subir la Cédula de Identidad o Pasaporte. ARIA extrae automáticamente nombres, apellidos, nacionalidad, fecha/lugar de nacimiento, sexo, estado civil, cónyuge, fecha de expiración y código dactilar.
   - **Persona Jurídica (Empresas / S.A.S.):** Es **obligatorio** subir la Cédula/Pasaporte del Representante Legal y el Nombramiento Vigente Inscrito en el Registro Mercantil. ARIA extrae la razón social, RUC, cargo estatutario, periodo de vigencia, notaría e inscripción mercantil.
   - **Billetera Digital Universal:** Todo documento procesado durante el alta asistida se almacena de forma inmediata y cifrada en `tranqui_legal.trq_billetera_documento`, indexado al `doc_usuario_id` para reutilización directa en contratos, minutas y poderes.
   - **Mapeo Inteligente y Resguardo Estructurado:** Los datos funcionales se mapean a los campos del formulario con insignias de origen (`✨ Leído por ARIA`), mientras que los metadatos secundarios (filiación de padres, tipo de sangre, condición de donante, tomo/folio de inscripción mercantil) se resguardan de forma inmutable en `clp_detalle_cliente` y `doc_metadatos_ocr`.
8. **Envío Automático de Correo de Invitación al Portal Web Digital:**
   - Al registrar a un cliente de forma manual o asistida en el mostrador, si se ingresa su correo electrónico, el sistema despacha de manera automática un correo corporativo oficial (`🏛️ Bienvenido a Tranqi: Activa tu Portal Jurídico Digital`) con enlace directo a la plataforma web para activar su cuenta y consultar sus expedientes, documentos de billetera y citas.
9. **Ciclo de Vida y Estado del Cliente (Inactivo / Pendiente de Pago por Defecto):**
   - Todo cliente registrado manualmente nace en estado **`Inactivo (Pendiente de Pago)`** (`clp_activo = false`, `estado_crm = 'PENDIENTE_PAGO'`).
   - La activación a **`Activo`** se produce automáticamente al confirmarse un pago del cliente (suscripción, abono de honorario o pasarela Payphone) o mediante conmutación explícita por parte de un operador autorizado desde el CRM.
10. **Edición Integral de Datos del Cliente en CRM:**
   - Se proporciona la acción `[Editar Datos]` tanto en la bandeja general de clientes como en la Ficha 360°, permitiendo actualizar en caliente los datos de filiación, domicilio, casilleros judiciales, contacto, representante legal o apoderados, auditando el cambio con el ID del operador en sesión.
11. **Regla de Integridad Procesal Estricta: Prohibición de Eliminación de Clientes con Casos o Pagos:**
   - Ningún cliente confirmado/activo ni ningún cliente que posea al menos un expediente legal (`trq_caso_judicial`), cita agendada (`trq_cita`) o comprobante/pago registrado (`trq_honorario`) puede ser eliminado de la base de datos.
   - El sistema bloquea el borrado físico y permite únicamente su **Inactivación Lógica** (`clp_activo = false`, `estado_crm = 'INACTIVO'`) para garantizar la trazabilidad y custodia procesal inmutable.
12. **Captura conversacional de contactos desde el buddie (ARIA):**
   - **Modelo y Herramienta:** Tabla `tranqui_legal.trq_prospecto`, herramienta MCP `registrar_contacto` con alcance `prospectos:crear` sobre el servidor MCP de catálogo (`/api/mcp/catalogo`).
   - **Consentimiento y Privacidad (LOPDP):** El parámetro `p_autoriza_contacto` es estrictamente obligatorio (`check p_autoriza_contacto = true`). Sin el consentimiento expreso del usuario, el contacto no se almacena.
   - **Normalización e Integridad:** Normalización de números telefónicos a formato E.164 (`+593...`), validación de correo por regex y recorte seguro de cadenas (nombre máx. 120 caracteres, interés máx. 500 caracteres).
   - **Anti-duplicado y Anti-abuso:** Actualización idempotente si el contacto con el mismo WhatsApp en estado `NUEVO` fue registrado en las últimas 24 horas; límite anti-abuso de máximo 30 prospectos por hora por negocio.
   - **Ciclo de Vida y Estados:** Flujo `NUEVO` ➔ `CONTACTADO` ➔ `CONVERTIDO` / `DESCARTADO`.
   - **Bandeja de Gestión:** Pestaña "Contactos del chat" en la bandeja del CRM con acciones rápidas para marcar como contactado, convertido o descartado y registro de notas de seguimiento.
   - **Visibilidad y Seguridad (RLS):** Administradores del negocio y socios abogados habilitados disponen de lectura (`SELECT`); la actualización de estado y notas (`UPDATE`) está reservada a administradores del negocio. La inserción (`INSERT`) se realiza exclusivamente a través de la función `trq_fn_registrar_prospecto` (`SECURITY DEFINER`).

---

### TRQ-CAS-001 — Expediente Digital Unificado: Trámites Judiciales y Extrajudiciales (Matter Management)
**Responsables:** Kleber Toapanta / Jesus Navarrete | **Estado:** 🟡 Especificado (30%)

#### 1. Descripción
Contenedor nuclear (*Matter*) del consultorio jurídico. Centraliza la información fáctica, procesal, documental y económica de cada causa judicial o trámite extrajudicial.

#### 2. Tipología Dual de Trámites
1. **Trámites Judiciales (Contenciosos y Voluntarios):**
   - Sujetos al COGEP / COIP y al sistema SATJE de la Función Judicial.
   - Campos clave: Número de Proceso Judicial (código SATJE de 16 o 21 dígitos), Judicatura / Unidad Judicial, Sala, Juez ponente, Materia rectora y Tipo de Acción.
2. **Trámites Extrajudiciales / Administrativos:**
   - *Notariales:* Minutas de compraventa, poderes generales/especiales, posesiones efectivas, capitulaciones matrimoniales.
   - *Societarios:* Constitución de compañías SAS/Cía. Ltda./S.A. en la Superintendencia de Compañías, aumentos de capital, reformas de estatutos y nombramientos.
   - *Propiedad Intelectual:* Registro de marcas y patentes en el SENADI.
   - *MASC / Mediación:* Solicitudes de mediación y actas transaccionales en centros de arbitraje.

#### 3. Estados y Ciclo de Vida del Expediente
```
[NUEVO / INTAKE] ➔ [ASIGNADO] ➔ [EN PREPARACIÓN] ➔ [EN TRÁMITE / AUDIENCIA] ➔ [EN RESOLUCIÓN] ➔ [CERRADO / GANADO / ARCHIVADO]
```
- Código identificador amigable: `TRQ-MAT-{AÑO}-{SECUENCIAL}` (ej. `TRQ-MAT-2026-00045`).

---

### TRQ-CAS-002 — Asignación Multirrol de Abogados y Trabajo Colaborativo
**Responsable:** Kleber Toapanta | **Estado:** 🟡 Especificado (25%)

#### 1. Descripción
Modelo de conformación de equipos jurídicos por expediente, permitiendo la colaboración estructurada entre socios profesionales, asistentes y la Mesa de Control.

#### 2. Roles en el Expediente (Topología de 4 Actores)
1. **Cliente:** Titular o beneficiario del caso, consulta estados, carga insumos iniciales y abona honorarios.
2. **Abogado Titular / Responsable (*Lead Attorney*):** Patrocinador principal, suscribe escritos con firma `.p12`, comparece a audiencias y lidera la estrategia jurídica.
3. **Gestor (Tramitador Colaborador - Interno o Externo por Honorarios):** Responsable operativo de la radicación, diligencias notariales/registrales, retiro de providencias y carga de habilitantes/tasas con acceso temporal y restringido.
4. **Mesa de Control / Operador Tranqi:** Supervisión de calidad, asignación, contingencia operativa, auditoría de plazos y aprobación de liquidaciones.

#### 3. Reglas de Negocio
- **Aislamiento RLS Estricto:** Un socio abogado solo tiene acceso de lectura/escritura a los expedientes donde figura en el equipo asignado (`trq_caso_abogado_equipo`).
- **Reasignación por Contingencia:** La Mesa de Control puede reasignar el abogado titular o el gestor ante imprevistos, con registro inmutable en auditoría.

---

### TRQ-GES-001 — Rol Gestor (Interno / Externo por Honorarios): Asignación Temporal N:M a Casos, Diligencias Operativas y Registro de Horas Facturables
**Responsables:** Kleber Toapanta / Jesus Navarrete | **Estado:** ⏳ Pendiente (0% Implementado / En Especificación)

> [!WARNING]
> **Estado de Implementación:** El concepto de Gestor **NO existe actualmente en producción ni en base de datos (0% implementado / 100% pendiente)**. No debe confundirse con el rol de Operador. La presente especificación establece la arquitectura funcional y técnica para su posterior desarrollo.

#### 1. Contexto y Visión de Negocio
En la práctica jurídica y de tramitación legal (procesos notariales, vehiculares, mercantiles, societarios, registrales y judiciales), la figura del **Gestor** (tramitador, procurador judicial o paralegal de campo) es el ejecutor operativo de diligencias físicas y digitales. En casos facturables por horas o por arancel fijo de gestión, el sistema debe contemplar la asignación mandatoria o facultativa de un gestor colaborando directamente con el abogado titular y bajo la supervisión de la Mesa de Control de Tranqi.

#### 2. Modalidades de Contratación del Gestor
1. **Gestor Interno:** Personal operativo de planta del estudio legal o de Tranqi, con salario fijo o tarifa interna de horas.
2. **Gestor Externo (Honorarios Profesionales / Freelance):** Tramitador independiente acreditado en la red, contratado por evento/trámite o por bolsa de horas, quien factura honorarios con retención e IVA 15% SRI al liquidar la diligencia.

#### 3. Modelo de Seguridad y Acceso Temporal Restringido (Principio de Mínimo Privilegio)
A diferencia de un operador o administrador, el Gestor opera bajo una política de **Acceso Estrictamente Acotado (Case-Bounded & Time-Bounded Access)**:
- **Sin Directorio Global:** No tiene acceso al catálogo general de clientes, a la facturación global de la firma ni a otros casos de la plataforma.
- **Acceso Exclusivo al Caso Asignado:** Únicamente puede consultar el expediente específico donde exista un registro activo en `trq_caso_gestor`.
- **Ventana de Acceso Temporal (Time-to-Live):** La asignación define un rango de fechas (`fecha_inicio` a `fecha_fin_acceso`). Al cumplirse la fecha o finalizar la diligencia, el RLS revoca automáticamente la visibilidad.
- **Secreto Profesional y Carpetas Protegidas:** El gestor NO puede ver las notas internas de estrategia del abogado litigante (`es_confidencial_abogado = true`) ni documentos no vinculados a su diligencia.

#### 4. Responsabilidades y Flujo Operativo del Gestor
1. **Recepción de Diligencia:** Notificación in-app y WhatsApp de nueva asignación de trámite con plazo máximo de ejecución.
2. **Descarga de Habilitantes:** Consulta y descarga de escritos firmados por el abogado titular y poderes del cliente.
3. **Ejecución y Carga de Evidencias:** Carga digital inmediata de:
   - Fotos/escaneos de fe de presentación o sello de recepción en ventanilla judicial/notarial.
   - Facturas o comprobantes de pago de aranceles y tasas públicas oficiales (SRI, Judicatura, Notaría).
   - Resoluciones, copias certificadas o actas obtenidas.
4. **Cronómetro y Registro de Horas Facturables:** Ingreso de horas invertidas en la diligencia (con justificación y geolocalización opcional) para alimentar la liquidación contable del caso.

#### 5. Modelo de Datos Preliminar (A implementar)
```sql
-- Tabla de perfil de gestores en tranquil_legal
CREATE TABLE IF NOT EXISTS tranqui_legal.trq_gestor (
    ges_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ges_usr_id UUID NOT NULL REFERENCES comun_seguridad.seg_usuario(usr_id),
    ges_tipo VARCHAR(20) NOT NULL CHECK (ges_tipo IN ('INTERNO', 'EXTERNO_HONORARIOS')),
    ges_identificacion VARCHAR(20) NOT NULL,
    ges_nombres VARCHAR(150) NOT NULL,
    ges_telefono VARCHAR(30),
    ges_tarifa_hora NUMERIC(10,2) DEFAULT 0.00,
    ges_activo BOOLEAN DEFAULT TRUE,
    ges_datos_bancarios JSONB DEFAULT '{}'::jsonb
);

-- Tabla de asignación N:M temporal a expedientes
CREATE TABLE IF NOT EXISTS tranqui_legal.trq_caso_gestor (
    cgs_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cgs_cas_id UUID NOT NULL REFERENCES tranqui_legal.trq_caso(cas_id),
    cgs_ges_id UUID NOT NULL REFERENCES tranqui_legal.trq_gestor(ges_id),
    cgs_fecha_inicio TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cgs_fecha_limite TIMESTAMPTZ,
    cgs_estado VARCHAR(20) NOT NULL DEFAULT 'ACTIVO' CHECK (cgs_estado IN ('ACTIVO', 'COMPLETADO', 'REVOCADO', 'VENCIDO')),
    cgs_instrucciones TEXT,
    cgs_honorario_pactado NUMERIC(10,2) DEFAULT 0.00
);
```

---

### TRQ-DOC-001 — Sistema de Gestión Documental Legal (DMS), Carpetas Procesales y Versionamiento vN
**Responsable:** Kleber Toapanta | **Estado:** 🟡 Especificado (30%)

#### 1. Descripción
Gestor documental especializado para la práctica jurídica que estructura las piezas procesales en carpetas estandarizadas, integra la Billetera Digital Universal y ofrece versionamiento inmutable de minutas.

#### 2. Estructura de Carpetas Procesales Estándar
```
📁 Expediente TRQ-MAT-2026-00045
  ├── 📂 01. Identificación y Poderes (Cédulas, RUC, Poderes Notariales, Nombramientos)
  ├── 📂 02. Pruebas y Evidencias (Contratos, Facturas, Informes Periciales, Chats)
  ├── 📂 03. Escritos y Minutas (Demandas, Contestaciones, Alegatos - Versiones v1, v2...)
  ├── 📂 04. Providencias y Notificaciones (Autos de calificación, Citaciones, Sentencias SATJE)
  └── 📂 05. Comprobantes y Facturación (Tasas judiciales, Honorarios, Retenciones)
```

#### 3. Reglas de Negocio
1. **Importación Directa desde la Billetera (`TRQ-COM-001`):** Permite vincular documentos preexistentes del cliente en Storage sin duplicar archivos.
2. **Versionamiento Inmutable de Minutas (`v1`, `v2`, `v3`...):** Cada cambio en una minuta o borrador genera una versión sucesiva inmutable.
3. **Firma Electrónica PAdES Integrada (`TRQ-COM-003`):** Botón directo para estampar la firma electrónica `.p12` Zero-Custody sobre cualquier escrito PDF del expediente.

---

### TRQ-CAS-003 — Bitácora Procesal, Plazos COGEP y Notas Internas vs. Públicas
**Responsables:** Kleber Toapanta / Jesus Navarrete | **Estado:** 🟡 Especificado (25%)

#### 1. Descripción
Línea de tiempo cronológica (*Timeline*) de actuaciones procesales con control de términos legales perentorios del COGEP y separación de notas internas del despacho.

#### 2. Reglas de Negocio
1. **Doble Capa de Visibilidad:**
   - 🔒 **Nota Interna / Estrategia:** Confidencial, accesible exclusivamente por los abogados asignados al caso y operadores.
   - 🌐 **Hito Procesal Informativo:** Redactado en lenguaje ciudadano, visible para el cliente en su portal web/móvil.
2. **Gestión de Términos y Plazos COGEP:**
   - Configuración de plazos en días hábiles (ej. 3 días para recurso de hecho/apelación, 30 días para contestación a la demanda ordinaria).
   - Generación de alertas preventivas en la agenda (`comun_agenda`) y notificaciones multicanal.

---

### TRQ-DIG-001 — Ingesta y Digitalización Masiva del Archivo Físico Histórico
**Responsables:** Jesus Navarrete (IA) / Kleber Toapanta | **Estado:** 🟡 Especificado (25%)

#### 1. Descripción & Retorno de Inversión (ROI)
Módulo para migrar el archivo histórico en papel (carpetas y archivadores de años anteriores) al expediente digital nativo de Tranqi, transformando el archivo pasivo en un **Cerebro de Conocimiento y Precedentes Jurídicos** consultable por abogados y agentes de IA.

#### 2. Metodología de Ingesta y Triaje
1. **Digitalización de Expedientes Vivos / Activos (Prioridad P0):** Se escanean y cargan como casos activos (`cas_estado = 'en_curso'`), asignando equipo y fechas límite inmediatas.
2. **Digitalización de Expedientes Históricos / Cerrados (Prioridad P1):** Se cargan como expedientes históricos archivados (`cas_estado = 'cerrado' / 'archivado'`), sirviendo como base de precedentes y modelos contractuales.

#### 3. Flujo Técnico de Digitalización Asistida por ARIA
1. **Carga Masiva por Lotes (`trq_archivo_digitalizacion_lote`):** Carga de tomos escaneados en PDF de alto volumen (mediante escáner ADF de producción o captura móvil).
2. **Segmentación Inteligente:** ARIA detecta saltos de cuerpo procesal (sellos notariales, firmas, encabezados judiciales) y desglosa el tomo en piezas documentales individuales clasificadas en las carpetas procesales estándar (`01_poderes`, `02_pruebas`, `03_escritos`, `04_providencias`, `05_facturacion`).
3. **Extracción Automática de Metadatos:** ARIA extrae partes procesales (Actor, Demandado), número de juicio SATJE, juzgado, cuantía y genera una **Ficha Sinóptica Ejecutiva** (resumen de 1 página del estado del caso).

#### 4. Topología de Archivo Físico y Coordenadas en Escaparates (*Warehouse Slotting*)
Para que cualquier operador o abogado localice una carpeta física en menos de 15 segundos:
1. **Coordenada Topológica Estructurada en Sistema (`cas_detalle_expediente.archivo_fisico`):**
   - `Bodega / Sala`: Ubicación física (ej. *Matriz Quito Piso 2*).
   - `Escaparate / Módulo`: Número de estantería o cuerpo (ej. *MÓDULO 3*).
   - `Nivel / Balda`: Altura o repisa numerada (ej. *NIVEL 2*).
   - `Caja Archivadora`: Caja norma archivo etiquetada frontalmente (ej. *CAJA CJ-08*).
   - `Posición en Caja`: Número correlativo de carpeta dentro de la caja (ej. *Carpeta #14*).
2. **Etiqueta Adhesiva Inteligente de Lomo con Código QR:**
   - Impresión térmica automatizada al crearse el expediente digital (`TRQ-MAT-YYYY-XXXXX`).
   - **Banda de Color Visual por Materia:** 🟦 Azul (*Civil e Inquilinato*), 🟥 Rojo (*Penal y Tránsito*), 🟩 Verde (*Corporativo y Empresas*), 🟨 Amarillo (*Familia y Niñez*).
   - **Identificador Visible:** Número de posición `#14`, Código `TRQ-MAT-2026-00042`, Nombre del Cliente en mayúsculas `PÉREZ MORALES, JUAN`.
   - **Código QR Enlazado:** Al escanearlo con la app de Tranqi, abre inmediatamente el expediente digital en pantalla o registra el préstamo del cuerpo físico.
3. **Cadena de Custodia y Control de Préstamos (*Check-in / Check-out*):**
   - Toda salida de la carpeta física a juzgados, notarías o audiencias exige escaneo del QR, registrando abogado responsable, destino y hora de salida (`PRESTADO_AUDIENCIA`).
   - Al retornar a la bodega, un nuevo escaneo devuelve el estado a `ARCHIVADO_EN_BODEGA`.

#### 5. Gestión Diferenciada de Personería y Portabilidad B2B2C
1. **Personas Naturales (B2C):** Expedientes individuales donde el cliente es titular exclusivo y único con acceso protegido por RLS.
2. **Empresas (B2B):** Expedientes corporativos donde la titularidad corresponde a la persona jurídica (RUC) y su gestión es delegada a sus apoderados o representantes legales acreditados.
3. **Empleados Beneficiados por Convenios (B2B2C):**
   - **Secreto Profesional y Propiedad:** El caso personal del trabajador (ej. divorcio o inquilinato) le pertenece al trabajador, no a la empresa que subsidia el convenio.
   - **Portabilidad por Desvinculación (Despido / Renuncia):** Al cesar el convenio con la empresa, el trabajador conserva el 100% del acceso a su expediente digital y documentación histórica, realizando una transición transparente a cliente individual (B2C) sin perder sus causas ni sus escritos.

---

### ARIA Legal — Arquitectura de Agentes de IA en Procesos Jurídicos

Tranqi implementa 4 agentes especializados basados en el estándar unificado `packages/agentes-ia`:

```mermaid
graph TD
    subgraph ARIA_INTAKE["1. ARIA Front (Triaje 24/7)"]
        A1["WhatsApp Business / Chat Web"] --> A2["Orientación y Filtro de Viabilidad"]
        A2 --> A3["Pre-registro y Agendamiento (PLT-020)"]
    end

    subgraph ARIA_INGESTOR["2. ARIA Ingestor (Archivo & OCR)"]
        B1["PDFs Escaneados del Archivo"] --> B2["OCR Multimodal y Extracción de Partes"]
        B2 --> B3["Ficha Sinóptica y Auto-clasificación"]
    end

    subgraph ARIA_COPILOT["3. ARIA Co-Pilot (Despacho Abogado)"]
        C1["Redactor de Demandas y Minutas"]
        C2["Cotejo de Pruebas vs. Hechos Alegados"]
        C3["Dictamen de Riesgo Contractual (TRQ-CLI-002)"]
    end

    subgraph ARIA_SUPERVISOR["4. ARIA Supervisor (Auditoría)"]
        D1["Control de Plazos Perentorios COGEP"]
        D2["Detección de Expedientes Inactivos"]
        D3["Cálculo de Liquidaciones y Comisiones"]
    end

    ARIA_INTAKE --> ARIA_INGESTOR
    ARIA_INGESTOR --> ARIA_COPILOT
    ARIA_COPILOT --> ARIA_SUPERVISOR
```

1. **ARIA Front (Triaje y Calificación 24/7):** Atención multicanal que evalúa la materia jurídica y recopila los hechos preliminares sin emitir promesas de resultado judicial.
2. **ARIA Ingestor (Digitalización de Expedientes):** Procesa expedientes escaneados en lote y extrae metadatos para poblar automáticamente el expediente digital.
3. **ARIA Co-Pilot (Asistente del Abogado):** Asiste en la redacción de escritos, cotejo de pruebas contra versiones testimoniales y detección de cláusulas lesivas en contratos.
4. **ARIA Supervisor (Mesa de Control & Plazos):** Audita diariamente los expedientes activos, alertando sobre plazos COGEP críticos y causas sin movimiento procesal reciente.

---

## 6. Módulo B2B / Convenios Corporativos y Beneficios para Trabajadores

### TRQ-B2B-001 — Convenios Corporativos: Consultas Jurídicas Gratuitas, Descuento en Servicios y Billetera Legal
**Responsable:** Kleber Toapanta | **Estado:** 🟡 Especificado (30%)  
**Referencia Plataforma:** Conforme al estándar común transversal [`PLT-023`](../plataforma/especificacion-funcional.md).

#### 1. Descripción
Tranqi habilita un canal comercial corporativo B2B2C donde empresas (personas jurídicas, cooperativas, colegios profesionales, instituciones públicas) contratan convenios o planes corporativos para entregar una canasta de beneficios legales a sus trabajadores y colaboradores.

#### 2. Canasta de Beneficios Jurídicos Configurables
1. **⚖️ Consultas Jurídicas Gratuitas ($N$ Consultas al Año/Mes):**
   - La empresa define un número de consultas telemáticas o presenciales al 100% de subsidio (ej. 2 consultas gratuitas por año para cada colaborador).
   - **Trazabilidad de Consumo:** Cada cita agendada bajo este beneficio descuenta 1 cupo del balance en `com_beneficio_consumo`.
   - **Regla Estricta de Gratuidad:** Conforme a la política general de Tranqi, toda cita reservada con beneficio gratuito **NO ADMITE REAGENDAMIENTO**. Si el trabajador cancela o no asiste sin justa causa calificada, el beneficio se marca como consumido y expira.
2. **🏷️ Porcentaje de Descuento en Servicios y Trámites (% Descuento Preferencial):**
   - Descuento fijo sobre el tarifario oficial de Tranqi (`com_producto` / `com_variante`) en actos extrajudiciales y patrocinios judiciales (ej. 20% de descuento en minutas de compraventa, divorcios por mutuo acuerdo, revisiones de contratos de arrendamiento).
   - Se calcula automáticamente en el checkout y se transparenta en la proforma legal.
3. **💳 Saldo Bono en Billetera Legal (`com_billetera`):**
   - La empresa puede transferir un fondo prepagado a la billetera digital de cada colaborador (ej. bono de $50 USD) para que cubra trámites específicos o tasas notariales.
4. **Herencia y Configuración de Paquetes (Default vs. Personalizado):**
   - **Paquete Base Default de Tranqi:** Si la empresa no define un paquete especial, aplica la plantilla default (1 Consulta Jurídica Gratuita al año + 10% Descuento en catálogo).
   - **Paquete Override por Colaborador:** Soporte para otorgar beneficios VIP a cargos directivos o gerenciales dentro de la misma nómina corporativa.

#### 5. Canal de Captación Comercial B2B y Formulario de Contacto Personalizado (`/empresas/contacto`)
- **Punto de Entrada en Landing:** En la tarjeta de **Planes Corporativos** de la página de inicio, el botón redirige con `Más Información` hacia `/empresas/contacto`.
- **Estructura Informativa y Beneficios:** Presenta la síntesis de beneficios clave (Abogado Empresarial Dedicado, Bienestar Legal B2B2C, Portal Empresa RBAC, Onboarding por dominio `@tuempresa.com`, Blindaje Contractual Preventivo y Tarifas por tramos desde $10.35/mes).
- **Apariencia:** Fondo blanco con la barra superior en violeta, como la landing; los íconos de los beneficios y los acentos van en violeta de marca. Hasta TRQ-039 (26-nov-2026) la página era de fondo casi negro: negocio pidió aclararla porque se veía fúnebre.
- **Captura y Persistencia:** Registro de leads corporativos en la tabla `tranqui_legal.trq_contacto_empresa` con RLS, trazabilidad de IP/agente y auditoría transversal.
- **Despacho Automatizado de Correos:**
  1. **Confirmación al Solicitante:** Notificación con diseño de marca confirmando la recepción y resumen de sus datos, indicando contacto en menos de 24 horas.
  2. **Alerta a Operaciones:** Despacho inmediato de ficha técnica del prospecto a `admin.operaciones@tranqi24.com`.

---

### TRQ-B2B-002 — Widget de Nómina Corporativa, Control de Colaboradores por Convenio y Bienvenida por Correo
**Responsable:** Kleber Toapanta | **Estado:** ✅ Implementado (100%)  
**Identificador de Widget en BDD:** `gestion_convenios_corporativos`  
**Ubicación en UI:** `panel_administracion` / `panel_operador` / Consola de Empresa Cliente

#### 1. Descripción
Widget modular administrativo desarrollado bajo la arquitectura del ecosistema (`packages/comercio/src/componentes/GestionConveniosCorporativos.tsx`) que permite registrar empresas cliente, especificar el **número de colaboradores habilitado para cada convenio (`cve_cupo_colaboradores`)**, configurar sus paquetes de beneficios, **controlar las personas que se registran bajo ese convenio** (`com_beneficiario_empresa`) y **enviar automáticamente un correo de bienvenida indicando todos los beneficios que tiene con el convenio** cuando alguien se registra o es habilitado.

#### 2. Experiencia de Usuario y Componentes del Widget
```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 🏢 GESTIÓN DE CONVENIOS Y BENEFICIARIOS CORPORATIVOS                        │
├─────────────────────────────────────────────────────────────────────────────┤
│ [🖼️ Logo Empresa: logo_pichincha.webp] [ Subir Logo ]                      │
│ Razón Social: Banco del Pichincha C.A.   | RUC: 1790010937001               │
│ Dominios Autorizados: [ @pichincha.com ✖ ] [ @dinersclub.com.ec ✖ ] [+ Tag] │
│ Auto-Afiliación por Dominio: [ ON / Activo ]                                │
│ Convenio Vigente: Plan Corporativo Oro   | Vigencia: 2026-01-01 / 2026-12-31│
│ Paquete: 3 Consultas Gratis/Año | 20% Descuento Catálogo | $50 Bono Billetera│
├─────────────────────────────────────────────────────────────────────────────┤
│ [ Carga Masiva (CSV/Excel) ]   [ + Agregar Colaborador ]   [ ✉ Enviar Pendientes ]│
├─────────────────────────────────────────────────────────────────────────────┤
│ 🔍 Buscar por Cédula, Nombre o Correo...   Filtro: [ Todos los Estados ▾ ]  │
│ ┌───────────────┬──────────────────────────┬──────────────┬───────────────┐ │
│ │ Cédula        │ Colaborador / Correo     │ Estado       │ Acciones      │ │
│ ├───────────────┼──────────────────────────┼──────────────┼───────────────┤ │
│ │ 1712345678    │ Juan Pérez               │ ✅ VINCULADO │ [ Ver Consumos]│
│ │               │ jperez@pichincha.com     │ (2/3 citas)  │ [ Desactivar ] │ │
│ │ 1798765432    │ María Loor               │ ✉ INVITADO   │ [ Reenviar ]  │ │
│ │               │ mloor@pichincha.com      │ (Pendiente)  │ [ Copiar Link]│ │
│ └───────────────┴──────────────────────────┴──────────────┴───────────────┘ │
│ Mostrando 1-2 de 240 colaboradores | Exportar: [ Excel ] [ CSV ]             │
└─────────────────────────────────────────────────────────────────────────────┘
```

#### 3. Reglas de Negocio Técnicas y Validación de Carga Masiva
1. **Carga y Custodia del Logo Corporativo:**
   - La empresa cliente u operador sube el archivo de imagen oficial (SVG, PNG, JPG, WebP de hasta 5MB) en `comun-publico/tranqi/convenios/[cve_id]/logo.webp`.
   - El logo se despliega en el encabezado del widget, en las plantillas de correo co-brandeado y en la vista de onboarding del colaborador.
2. **Gestión de Dominios Corporativos Autorizados (`cve_dominios_autorizados`):**
   - Selector reactivo tipo *Tags / Chips* para definir uno o varios dominios (ej. `pichincha.com`, `dinersclub.com.ec`).
   - Conmutador `cve_auto_afiliacion_por_dominio` (activo por defecto): permite que cualquier colaborador de la empresa que verifique su correo institucional quede enrolado automáticamente al plan corporativo sin necesidad de estar en la nómina precargada.
3. **Validación de Cédulas Ecuatorianas en Frontend y Backend:**
   - La ingesta masiva evalúa cada fila verificando que la cédula tenga 10 dígitos y cumpla el algoritmo Módulo 10 del Registro Civil. Filas con errores son reportadas en una tabla de discrepancias antes de ejecutar la inserción.
4. **Generación de Token Criptográfico y Magic Link:**
   - Para cada colaborador en estado `PENDIENTE` o `INVITADO`, se crea un token aleatorio seguro (NanoID de 24 caracteres o UUIDv4) en `comun_comercio.com_convenio_invitacion`.
   - La URL de invitación contiene los parámetros:
     `https://tranqi.com/registro?inv_token=[TOKEN]&empresa=[SLUG_EMPRESA]`
5. **Despacho Automático de Correo Co-Brandeado:**
   - La inserción encola el mensaje en `comun_notificaciones.not_cola_correo` con la plantilla HTML:
     - Asunto: `Tu empresa [Nombre Empresa] te ha otorgado beneficios legales exclusivos en Tranqi`
     - Remitente oficial: `notificaciones@tranqi.com`
     - Header: Logotipo de la Empresa cliente junto al isotipo de Tranqi Legal.
     - Cuerpo: Saludo con nombres del colaborador, desglose de beneficios ($N$ consultas gratis, descuentos) y botón destacado `[ Activar mis Beneficios Legales ]`.
6. **Flujo de Onboarding Asistido (Auto-Match y Reconocimiento de Empresa Padre):**
   - **Caso 1 (Usuario entra por el Link):** La página de registro lee `inv_token`, llama a `comun_comercio.com_rpc_validar_token_invitacion(p_token)` y dibuja en pantalla: *"Bienvenido colaborador de [Nombre Empresa] [Logo]". Completa tu registro para activar tus [N] consultas legales gratuitas"*. Al registrarse con Google o correo, queda vinculado atómicamente.
   - **Caso 2 (Usuario ya registrado previamente):** Al iniciar sesión con el token, la interfaz le solicita confirmación en un modal: *"¿Deseas activar los beneficios de [Nombre Empresa] en tu cuenta personal?"*. Al aceptar, se actualiza `bnf_usuario_vinculado_id = auth.uid()` y se acredita el bono en su billetera.
   - **Caso 3 (Auto-afiliación por dominio vía OTP):** Si el trabajador ingresa directamente por el portal público de Tranqi, al digitar un correo de los dominios autorizados (ej. `ktoapanta@pichincha.com`), el motor envía un código OTP de 6 dígitos a su correo corporativo; tras validarlo, queda vinculado automáticamente a los beneficios de la empresa.
7. **Auditoría Transversal y Control de Acceso:**
   - El widget queda registrado en `comun_seguridad.seg_widget` con clave `gestion_convenios_corporativos`.
   - Preconfigurado por defecto en `seg_rol_widget` para los roles `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN`.
   - Políticas RLS garantizan que el operador de una empresa cliente solo pueda visualizar y gestionar la nómina de su propia empresa (`cve_id`).

---

### TRQ-B2B-003 — Portal Empresa: Administradores Corporativos, Roles RBAC, Secreto Profesional y Expedientes
**Responsable:** Kleber Toapanta | **Estado:** 🟡 Especificado (30%)  
**Identificador de Módulo:** `portal_empresa_b2b`  
**Ubicación en UI:** `/panel/empresa` / Consola Corporativa B2B

#### 1. Descripción
Consola integral para empresas clientes que contratan servicios corporativos y convenios de beneficios legales en Tranqi. Permite delegar la administración interna de la empresa en múltiples usuarios con perfiles específicos, supervisar métricas de consumo de beneficios de colaboradores, gestionar expedientes corporativos propios y garantizar la frontera de confidencialidad y secreto profesional.

#### 2. Sub-Roles RBAC dentro de la Empresa Cliente (`comun_comercio.com_convenio_administrador`)
1. **`ADMIN_EMPRESA` (Gerente General / Administrador Principal):**
   - Control total de la empresa en la plataforma.
   - Invitar, asignar y revocar otros administradores y gestores.
   - Visualizar la nómina y telemetría de beneficios de colaboradores.
   - Acceso total a los expedientes corporativos y contratos de la persona jurídica.
   - Gestión de facturación, retención y paquetes de convenios.
2. **`GESTOR_TALENTO_HUMANO` (RRHH / Bienestar Laboral):**
   - Carga y actualización de nómina de colaboradores y envío de invitaciones/Magic Links.
   - Supervisión del consumo de cupos de consultas gratuitas y saldo de billetera corporativa.
   - **Frontera de Seguridad:** No tiene acceso a los expedientes corporativos judiciales o contractuales de la empresa.
3. **`GESTOR_LEGAL` (Abogado In-House / Apoderado Especial):**
   - Visualización y seguimiento procesal de expedientes corporativos de la empresa.
   - Carga de documentación y coordinación con los abogados patrocinadores de Tranqi.
   - **Frontera de Seguridad:** No gestiona nómina ni facturación de beneficios.

#### 3. Regla Inviolable de Privacidad y Secreto Profesional (COFJ Art. 335 / LOPDP)
- **Casos Personales de los Trabajadores:** Cuando un empleado utiliza sus beneficios (consultas gratuitas o tarifas preferenciales) para tramitar un asunto personal (divorcio, inquilinato, alimentos, tránsito, etc.), dicho trámite goza de **Secreto Profesional absoluto**.
- **Lo que ve la Empresa:** Únicamente telemetría numérica agregada e individual de consumo (ej. *"Juan Pérez ha consumido 1 de 2 consultas gratuitas del convenio anual"*, *"1 caso personal activo"*).
- **Lo que la Empresa NUNCA puede ver:** Título del caso, materia judicial, nombres de contrapartes, detalles, escritos, audios, chats o documentos adjuntos. Cualquier vulneración de esta frontera acarrea responsabilidad civil y penal.

#### 4. Expedientes Corporativos de la Empresa
- Casos judiciales o trámites extrajudiciales donde el cliente titular es la persona jurídica (`cas_empresa_id = cve_id`).
- Los administradores y gestores legales asignados pueden monitorear el avance procesal, consultar actuaciones del SATJE, revisar minutas y descargar escritos patrocinados por el equipo legal de Tranqi.
- Soporte para permisos granulares: asignación de expedientes específicos a gestores puntuales mediante `cva_permisos->'expedientes_asignados'`.

---

### TRQ-B2B-004 — Tranqi Legal HR: Onboarding y Offboarding Laboral (Contratos, Firma .p12 y Finiquitos MDT/SUT)
**Responsable:** Kleber Toapanta | **Estado:** 🟡 Especificado (25%)  
**Identificador de Módulo:** `tranqi_legal_hr`  
**Ubicación en UI:** Portal Empresa → Pestaña `Legal HR / Laboral`

#### 1. Descripción
Módulo especializado para la administración y blindaje jurídico laboral del talento humano de la empresa. Automatiza la generación de contratos laborales bajo la legislación ecuatoriana, su firma electrónica válida, la custodia de acuerdos de confidencialidad (NDA), reglamentos internos y la liquidación formal en procesos de desvinculación (Actas de Finiquito MDT/SUT y avisos IESS).

#### 2. Funcionalidades y Reglas de Negocio
1. **Onboarding Laboral y Contratación Digital:**
   - Generación guiada de contratos según tipología del Código del Trabajo:
     - Indefinido con periodo de prueba de 90 días.
     - Jornada Parcial / Especial.
     - Teletrabajo / Remoto.
     - Servicios Profesionales / Factura (Civil/Mercantil).
   - Firma electrónica con certificado `.p12` / `.pfx` en navegador (sin custodia del certificado en el servidor).
   - Generación de paquetes de cumplimiento: Acuerdo de Confidencialidad y Propiedad Intelectual (NDA), Notificación de Política de Protección de Datos Personales y Constancia de Entrega del Reglamento Interno de Trabajo.
2. **Offboarding Laboral y Blindaje de Finiquitos:**
   - Calculadora legal de liquidación: cómputo exacto de décimo tercero proporcional, décimo cuarto proporcional, vacaciones no gozadas, bonificación por desahucio (25% por año) e indemnización por despido intempestivo según causales tipificadas.
   - Generación de Acta de Finiquito estandarizada para registro y legalización ante el Ministerio del Trabajo (SUT).
   - Generación de comprobante y constancia de aviso de salida IESS.
   - Checklist de finiquito: revocación de accesos, devolución de equipos y firma de descargo patronal.

---

### TRQ-B2B-005 — Corporate Compliance & Legal Health Score: Matriz Regulatoria y Extracción con ARIA
**Responsable:** Kleber Toapanta | **Estado:** 🟡 Especificado (25%)  
**Identificador de Módulo:** `corporate_compliance_score`  
**Ubicación en UI:** Portal Empresa → Pestaña `Compliance & Score Legal`

#### 1. Descripción
Sistema de gestión de cumplimiento normativo (Compliance) continuo para personas jurídicas en Ecuador. Mantiene una matriz viva de obligaciones regulatorias, societarias, tributarias, laborales y municipales. Utiliza el agente de Inteligencia Artificial **ARIA** para la lectura automatizada de documentos oficiales, extracción de fechas de vigencia/caducidad y cálculo en tiempo real del **Score de Cumplimiento Legal (0 a 100%)**, alertando proactivamente sobre vencimientos para evitar multas, clausuras o sanciones.

#### 2. Matriz Base de Obligaciones Regulatorias (Ecuador)
Toda empresa registrada parte de una matriz base preconfigurada:
- **SRI:** RUC activo y actualizado; Certificado de Cumplimiento Tributario (no adeudar).
- **Superintendencia de Compañías:** Nombramiento vigente de Representante Legal inscrito en Registro Mercantil; Presentación de Balances Anuales y Nómina de Accionistas.
- **IESS:** Certificado de Cumplimiento de Obligaciones Patronales.
- **Municipio (ej. Quito / Guayaquil):** Licencia Única de Actividades Económicas (LUAE) / Tasa de Habilitación; Declaración de Patente Municipal y 1.5 por mil sobre activos totales.
- **Cuerpo de Bomberos:** Permiso de Funcionamiento y Prevención de Incendios.
- **Ministerio del Trabajo:** Registro de Contratos en SUT; Reglamento Interno aprobado (si > 10 trabajadores); Registro de Responsable de Seguridad y Salud.
- **Protección de Datos (SPDP):** Registro de Base de Datos y Política de Tratamiento de Datos Personales.
- **Requisitos Personalizados Sectoriales:** Habilitación de ítems ad-hoc según la naturaleza de la empresa (ej. ARCOTEL para empresas de telecomunicaciones como SATCOM; ARCSA para alimentos/salud).

#### 3. Auditoría Documental con ARIA (IA)
- Ingesta de archivos en formato PDF o imagen de alta resolución.
- ARIA ejecuta OCR y validación contextual:
  - Extrae y valida la razón social y RUC del documento contrastándolo con la empresa.
  - Extrae la fecha de emisión y la **fecha límite de vigencia o caducidad**.
  - Asigna observaciones de consistencia o alerta en caso de documentos mutilados o no legibles.
- Disparo de alertas preventivas multicanal (correo y campanita): 45 días, 30 días, 15 días y al momento de vencimiento.

#### 4. Algoritmo del Legal Health Score (0 a 100%)
El Score se calcula como la media ponderada de las obligaciones según su criticidad:
- **Nivel Crítico (Peso 40%):** RUC, Nombramiento Legal, LUAE, Obligaciones Patronales IESS.
- **Nivel Alto (Peso 35%):** Cumplimiento Tributario, Balances SuperCías, Patente Municipal, Bomberos.
- **Nivel Medio (Peso 25%):** SUT, LOPDP, normativas internas.
- **Estados de cada ítem:**
  - `VIGENTE` = 100% del peso.
  - `POR_VENCER` (< 30 días) = 60% del peso.
  - `VENCIDO` o `PENDIENTE` = 0% del peso.
  - `EXENTO` = Se excluye del divisor para no penalizar sin causa.
- **Escala de Salud Legal:**
  - 🟢 **90% - 100%:** Cumplimiento Excelente (Riesgo legal nulo).
  - 🟡 **70% - 89%:** Cumplimiento Aceptable (Requiere atención a renovaciones próximas).
  - 🔴 **< 70%:** Riesgo Legal Alto (Vulnerabilidad inminente a clausura o multas).

#### 5. Reglas de Persistencia y Cero Pérdida de Datos (Estándar BDD)
- Conforme al principio de resiliencia híbrida y la regla de no supresión de errores:
  - Todo cambio en la matriz de compliance o de administradores se realiza mediante RPCs transaccionales `SECURITY DEFINER` con `search_path = ''`.
  - Queda prohibida la mutación en memoria RAM aislada; el cliente React mantiene caché sincronizada en `localStorage` pero toda acción propaga errores de base de datos `{ ok: false, error: ... }`.
  - Todas las tablas implementan RLS estricto y triggers de auditoría transversal `comun_auditoria.aud_fn_auditar_tabla()`.

---

### TRQ-ABG-006 — Portal Informativo de la Red Nacional de Abogados (`/abogados`)
**Responsables:** Kleber Toapanta | **Estado:** ✅ Implementado (100%)

#### 1. Descripción
Vista dedicada e informativa que replica íntegramente la estructura, propuesta de valor y experiencia de `https://www.somostranqi.com/` para la atracción y captación de profesionales del Derecho a la Red Nacional de Abogados Tranqi.

#### 2. Componentes y Secciones Implementadas
1. **Hero Principal:**
   - Encabezado: *"Tu práctica legal con más casos, más ingresos y más respaldo."*
   - Badges de confianza: Red Nacional de Abogados, beneficios e invitación a la comunidad.
   - Enlace directo a registro y exploración de beneficios.
   - Foto de dos abogados en su despacho (`abogados-firma.jpg`) a la derecha, con degradado violeta bajo el texto; por debajo de 1100 px la foto pasa a fondo completo con el velo encima. Cambiada en TRQ-037 (26-nov-2026): negocio pidió una imagen que representara a la red en lugar del joven en el sofá.
2. **Matriz de Beneficios (8 Pilares):**
   - Nuevas oportunidades laborales, nuevas fuentes de ingresos, beneficios exclusivos del ecosistema, capacitación constante, certificaciones oficiales de idoneidad, red de derivación inteligente de clientes, cuenta digital propia para gestión contable y programas de crédito y desarrollo.
3. **Flujo de Ingreso en 3 Pasos:**
   - Paso 1: Registro inicial de datos y credenciales profesionales.
   - Paso 2: Verificación de título en SENESCYT y matrícula en Foro de Abogados.
   - Paso 3: Activación en la red, recepción de casos y monetización vía app.
4. **App Móvil de Gestión Legal:**
   - Visualización de la herramienta de despacho virtual en el smartphone (agenda, pagos, seguimiento de trámites en curso).
5. **Lámina de Activación y Soporte (Cierre):**
   - Contenedor en el verde principal del brandbook (`#0E6648`) con el checklist de activación rápida y soporte integral.
   - **Botón Obligatorio de Registro:** Conexión directa al flujo de auto-registro y solicitud de socio (`/registro?intencion=abogado&destino=/panel/solicitud-socio`). Es la **única vía** de ingreso que ofrece el bloque.
   - *Retirado en TRQ-035 (26-nov-2026), por observación de negocio:* la foto y el formulario «O solicita que un asesor te contacte» (con `validarCorreoEstructurado`). Juntos daban a entender que había dos formas de entrar a la red.

