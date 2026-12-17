---
tipo: esp_funcional
estado: vigente
version: 1.8
fecha: 2026-07-31
responsables: Kleber Toapanta / Jesus Navarrete
---

# Plataforma — Especificación Funcional Común

**Prefijo de código de requerimiento:** `PLT-xxx`  
**Propietarios:** Plataforma (transversal a todos los negocios del ecosistema)

Este documento describe el **comportamiento compartido por los 4 productos** (Tranqi, FastFix Home, Tinkay, Margaritas Floristería) y por cualquier nuevo negocio que se incorpore. Ningún producto redefine estos requerimientos en su propia especificación; únicamente los referencia por su código `PLT-xxx` y documenta lo específico de su dominio.

**Regla de precedencia:** Esta especificación establece los criterios de aceptación y reglas de negocio no negociables. Los agentes de codificación (Claude Code, Antigravity, Copilot, Cursor) e ingenieros deben implementar la lógica ajustándose strictly a este documento.

### Matriz de Responsables de Revisión, Implementación y Avance (%)

| Código | Funcionalidad / Requerimiento | Estado | Avance (%) | Responsable Asignado |
| :--- | :--- | :---: | :---: | :--- |
| **`PLT-001`** | Identidad Base con Registro, Login, Consentimiento, Callback Google OAuth Resiliente, Activación Garantizada de Membresía y Perfil 100% Aislados por Negocio | ✅ Implementado | **97%** | Kleber Toapanta |
| **`PLT-002`** | Autenticación Multifactor (MFA TOTP) & Expiración por Inactividad | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-003`** | Membresías, Jerarquía & Active Role Switcher | ✅ Implementado | **100%** | Kleber Toapanta / Jesus Navarrete |
| **`PLT-004`** | **Buddie Conversacional (Chat IA ARIA & OCR Multimodal)** | 🟡 En Desarrollo | **85%** | **Kleber Toapanta / Jesus Navarrete** |
| **`PLT-005`** | Auditoría por Triggers y Widget Común | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-006`** | Datos de Facturación SRI, Consola de Emisor y Firma `.p12` en Vault con MFA `aal2` (`configuracion_facturacion_sri`), Emisión Automática con Tarjeta (PLUX / Payphone), Pagos Manuales y Widget de Comprobantes RIDE | ✅ Implementado | **100%** | Kleber Toapanta / Jesus Navarrete |
| **`PLT-007`** | Catálogo Geográfico (Ecuador 24 Provincias) | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-008`** | Configuración de Negocio, WhatsApp Oficial de Tienda & SMTP en Vault | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-009`** | Catálogo Comercial Unificado (Productos, Pago Directo Floristería, Compra Rápida < $50, Transferencia + QR DeUna + Comprobantes, Sets/Combos, Proformas Eventos, Pasarela PLUX / Payphone, Copiado de Configuración y Exportación/Importación Masiva MD/Excel para IA) | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-010`** | **Centro de Ventas Omnicanal & Reemplazo de ManyChat (Fases 1-3C: Chat Web HITL + Multi-Celular WhatsApp YCloud Coexistence con modo Auto/Manual por teléfono + Extracción/Join-Merge + Depurador 2D de Agenda con exportación `.vcf` v3.0 / CSV Google Contacts / Excel + Sincronización OAuth 2.0 Google Contacts People API con Vault + Lista Personal `IGNORAR_TOTAL`/Oculto + FB Messenger & IG Direct Meta Graph API v21.0 + Simulador ARIA + Comentarios Meta, Etiquetas, `/Atajos`, `/LinkPago`, Campos de Venta a Taller y Vista 360°; TikTok Fase 4 planificada)** | ✅ Implementado | **100%** | Kleber Toapanta / Jesus Navarrete |
| **`PLT-011`** | Sistema de Widgets por Rol & DataGrids 2 Capas | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-012`** | **Baja de Cuenta y Derecho al Olvido** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-013`** | Notificaciones Multicanal (Push/Email/In-App) | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-014`** | Motor de Cupones, Promociones (Registrados vs. Generales) y Beneficio de Cobertura Gratuita por Registro | 🟡 En Desarrollo | **75%** | **Kleber Toapanta / Jesus Navarrete** |
| **`PLT-015`** | Calificaciones, Reseñas y Reputación | ⏳ Pendiente | **0%** | **Jesus Navarrete** |
| **`PLT-016`** | Storage Standard (Buckets Privado/Público) | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-017`** | Gestión de Sesiones y Revocación Remota | 🟡 Parcial | **40%** | Kleber Toapanta |
| **`PLT-018`** | Historial de Accesos y Saludo Personalizado | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-019`** | **Reclutamiento, Bolsa de Empleo y "Únete al Equipo"** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-020`** | **Agenda, Disponibilidad, Citas y Consulta Telemática** | 🟡 En Desarrollo | **90%** | Kleber Toapanta |
| **`PLT-021`** | **Despachador de Tareas Programadas (recordatorios, caducidades, cobros)** | 🟡 En Desarrollo | **70%** | **Jesus Navarrete** |
| **`PLT-022`** | **Tokens de Acceso MCP e Integraciones Agénticas por Negocio** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-023`** | **Convenios Corporativos B2B2C, Paquetes de Beneficios y Enlace de Afiliación** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-024`** | **Campañas Informativas, Alertas Institucionales y Paquete de Beneficios** | ✅ Implementado | **100%** | Kleber Toapanta |
| **`PLT-025`** | **Marketing Digital, Meta Pixel + Conversions API (CAPI), Catálogo Facebook/WhatsApp y Atribución IA ARIA** *(Activo y verificado en vivo en `www.tinkay.net`)* | ✅ Implementado | **100%** | Kleber Toapanta |

---

## PLT-001 — Identidad Única y Registro de Usuario Sin Fricción

**Responsable:** Kleber Toapanta  

### Descripción
Un usuario posee una **única identidad base** en todo el ecosistema (`comun_seguridad.seg_usuario`), pero ejecuta un **flujo de registro independiente por cada negocio** al que desea ingresar. El registro inicial prioriza la fluidez y conversión cero fricción.

### Reglas de Negocio
1. **Registro Inicial Ultra-Fluido (Cero Frenos):**
   - **Vía Google OAuth 2.0:** Se completa en 1 solo clic. Se extraen automáticamente el nombre, apellido, correo electrónico y la foto/logo del registro de Gmail. No se solicita ningún dato obligatorio adicional en este paso.
   - **Vía Correo Directo:** Formulario directo con Nombres, Apellidos, Correo Electrónico, Contraseña, **Número de WhatsApp (`+593` u otro código internacional)** y casilla de consentimiento expreso LOPDP para contacto comercial/operativo.
2. **Carga de Foto de Perfil & Sincronización de Avatar de Gmail en Mi Cuenta (`mi_cuenta`):**
   - En la configuración del perfil (`/panel/cuenta`), se habilita la opción de **carga y actualización de Foto de Perfil personalizada** (almacenada y optimizada en WebP en `comun-publico/[NEGOCIO]/avatares-perfil/...`).
   - Cuando el usuario se registró mediante **Google OAuth / Gmail**, la interfaz ofrece explícitamente la opción de sincronizar/utilizar la **foto/logo oficial de su cuenta de Gmail** o cargar un avatar personalizado propio.
3. **Captura de WhatsApp y Consentimiento Expreso LOPDP (`autorizacion_contacto_whatsapp`):**
   - En el registro directo por correo (`/registro`) y en la pantalla de bienvenida post-OAuth (`/bienvenida`), se solicita el número de WhatsApp con selector internacional de país (`+593` por defecto) y una casilla desmarcada por defecto de **consentimiento expreso LOPDP** (`ModalTerminosWhatsapp.tsx`) para autorizar contacto, envío de cotizaciones/proformas e información comercial.
   - En la emisión de proformas de eventos en autoservicio (`DrawerProformaEvento.tsx`), el **número de WhatsApp es opcional**: si el comprador escribe un número de WhatsApp, el check de aceptación LOPDP se marca automáticamente (`true`); si lo deja vacío, la proforma en PDF se envía directamente a su correo electrónico.
   - Se preserva el parámetro `destino` a lo largo de `/registro`, `/verificar-correo`, callback OAuth y `/bienvenida` (ej. `/?proforma=abierta`), retornando al comprador exactamente al punto comercial donde inició su flujo.
   - Sobre `comun_seguridad.seg_usuario` rige `REVOKE UPDATE` de tabla completa y `GRANT UPDATE` exclusivo por columnas no privilegiadas (`usu_nombres`, `usu_apellidos`, `usu_telefono_codigo_pais`, `usu_telefono_numero`, `usu_autoriza_whatsapp`, `usu_consentimiento_whatsapp_en`, `usu_avatar_url`, `usu_terminos_version`, `usu_terminos_aceptados_en`).
4. **Información Transparente de Ubicación y Alcance Local:** En la pantalla de registro u onboarding de cada producto se expone de forma clara la información de presencia local en Ecuador y el alcance de atención (gestionados a través de `PLT-008`).
5. **Registro, Login, Perfil y Consentimientos 100% Aislados por Negocio (`comun_seguridad.seg_membresia` + `registros_negocio`):**
   - Cada negocio del ecosistema opera comercial y visualmente como una empresa **100% independiente** frente al cliente final y a sus administradores locales:
     - **Gating estricto de inicio de sesión (`/ingresar` y `/panel`):** Un usuario registrado únicamente en un negocio (ej. `tranqi`) **no puede iniciar sesión ni ingresar al panel** de otro negocio (ej. `tinkay`) donde no tenga `seg_membresia` activa (`ACTIVO`). El sistema rechaza el ingreso e invita a registrarse en dicho negocio (única excepción: fundadores globales con `usu_superadmin_plataforma = true`). Queda prohibido el auto-enrolamiento silencioso al visitar `/panel`.
     - **Re-registro independiente con el mismo correo:** Si una persona ya tiene credencial en `auth.users` por otro negocio y completa `/registro` o Google OAuth en un nuevo negocio, el sistema valida su credencial (o enlaza OAuth) y crea su registro independiente en `seg_membresia` + `seg_usuario.usu_detalle_usuario.registros_negocio[negocio]` (con nombres, apellidos, WhatsApp, `autorizacion_whatsapp`, `onboarding_completo` y `seg_usuario_consentimiento` propios de ese negocio, sin sobrescribir los datos de otros negocios ni fallar con *"User already registered"*).
     - **Onboarding OAuth por negocio (`/bienvenida`):** Todo ingreso vía Google OAuth a un negocio donde `registros_negocio[negocio].onboarding_completo` no esté completado redirige a `/bienvenida` para confirmar nombres, WhatsApp y consentimiento LOPDP específico de ese negocio.
     - **Aislamiento de notificaciones, convenios y directorio de usuarios:** Las alertas de nuevo usuario (`notificarNuevoUsuarioRegistrado`) y la auto-afiliación por dominio corporativo (`procesarAutoafiliacionYBienvenidaConvenio`) consultan y notifican **exclusivamente** al staff activo (`OPERADOR`, `ADMINISTRADOR`, `SUPERADMIN`) y convenios del negocio donde ocurrió el registro. El widget `/panel/usuarios` lista únicamente cuentas con `seg_membresia` en ese negocio.
6. **Autenticación Biométrica y PIN Móvil (Apps Nativas Capacitor):**
   - En las aplicaciones nativas para smartphones (iOS/Android), se habilita el acceso rápido mediante **Biometría (Face ID / Touch ID / Huella Dactilar)** o mediante la **Clave / Patrón de desbloqueo del dispositivo móvil**, permitiendo re-ingresar al negocio sin solicitar la contraseña de Supabase en cada apertura.
7. **Aceptación de Términos y Widget de Gestión de Consentimientos (`gestion_terminos_consentimientos`):**
   - **Términos Globales:** Se aceptan en el registro inicial del ecosistema. Checkbox obligatorio en registro por correo, disclaimer + registro automático de aceptación en el callback para Google OAuth. Queda versionado por usuario (`usu_terminos_version`).
   - **Widget Administrativo de Términos, Consentimientos y Cláusulas Legales (`gestion_terminos_consentimientos`):** Módulo común configurable por negocio (`PLT-008`) que estructura y gestiona 4 categorías de consentimientos expresos:
     1. **Cliente General / Notificaciones:** Aceptación de recibir notificaciones del sistema y selección flexible por tipo de notificación (`PLT-013`).
     2. **Contacto por WhatsApp:** Autorización explícita desmarcada por defecto (`autorizacion_contacto_whatsapp`) para contacto directo por mensajes del sistema.
     3. **Bolsa de Empleo / Postulantes:** Cláusula de consentimiento LOPDP para autorizar la revisión, investigación de antecedentes y verificación de documentos/Hoja de Vida (`PLT-019`).
     4. **Tranqi (Servicios Legales Confidenciales):** Consentimiento para el almacenamiento, cifrado (`pgcrypto`) y tratamiento seguro de documentos personales y expedientes.

### Estado de implementación

Actualizado en cada PR que toque este requerimiento. `Parcial` significa que existe algo funcionando pero no cubre la regla entera.

| Regla / Ítem | Estado | Dónde vive / Detalle de lo que falta |
| :--- | :---: | :--- |
| 1 · Registro Fluido (Google OAuth + Correo) | ✅ Implementado | `packages/identidad` (`FormularioRegistro.tsx`, `FormularioBienvenida.tsx`, `asegurarMembresiaCliente` con verificación activa + fallback `SECURITY DEFINER`, `20261120000003_fix_asegurar_membresia_cliente_y_oauth_onboarding.sql`) |
| 2 · WhatsApp + Consentimiento LOPDP en Registro y Onboarding | ✅ Implementado | `usu_telefono_codigo_pais`, `usu_telefono_numero`, `usu_autoriza_whatsapp` y `ModalTerminosWhatsapp.tsx` |
| 3 · Ubicación y Alcance Local | ✅ Implementado | Expuesto en onboarding y footer según catálogo `PLT-008` |
| 4 · Aislamiento Estricto de Registro, Login, Perfil y Notificaciones por Negocio | ✅ Implementado | `packages/identidad/src/negocio.ts`, `seg_membresia`, `registros_negocio[negocio]`, `seg_usuario_consentimiento`, auto-reparación post-bienvenida y redirección con diagnóstico explícito en `iniciarSesion` / `LayoutPanel` |
| 5 · Biometría (Face ID / Touch ID) y PIN Móvil | ⏳ Pendiente | Plugin `@capacitor-community/biometrics` en apps nativas Capacitor |
| 6.a · Términos Globales del Ecosistema | ✅ Implementado | Checkbox obligatorio en correo, auto-registro en Google OAuth (`usu_terminos_version`) |
| 6.b · Términos Específicos del Negocio en Markdown | 🟡 Parcial | El texto en `/terminos` es estático; falta renderizarlo dinámicamente desde Markdown (`PLT-008`) |
| *Configuración OAuth en Supabase (Redirect URLs)* | 🟡 Parcial | Funciona 100% en `tranqi-web`; pendiente agregar Redirect URLs en Supabase para FastFix, Tinkay y Margaritas |

**Resumen de Deuda / Pendientes para 100%:**
1. Integrar biometría Capacitor en las Apps Móviles (Regla 5).
2. Conectar la página `/terminos` al Markdown configurable por negocio de `PLT-008` (Regla 6.b).
3. Registrar los Redirect URLs de las 3 apps restantes en Supabase Dashboard.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Registro ultra-rápido con Google OAuth sin fricción
  * **Dado que** un cliente no registrado hace clic en "Registrarse con Google" en el portal de Tinkay.
  * **Cuando** concede permisos en Google.
  * **Entonces** se crea de inmediato su registro en `comun_seguridad.seg_usuario` y accede al sistema sin que se le interrumpa exigiendo campos adicionales obligatorios.
* **Escenario:** Re-ingreso con biometría en App Móvil
  * **Dado que** un usuario registrado abre la app nativa de FastFix en su smartphone.
  * **Cuando** activa el sensor de huella dactilar / Face ID.
  * **Entonces** el sistema valida la credencial biométrica local y le otorga acceso inmediato a su sesión en FastFix.

**Implementación técnica:** Ver [`especificacion-tecnica.md`](especificacion-tecnica.md) §1 (`comun_seguridad.seg_usuario`).

---

## PLT-002 — Autenticación Multifactor (MFA) para Procesos Críticos y Reseteo de Credenciales

**Responsable:** Kleber Toapanta  

### Descripción
Implementa la autenticación multifactor basada en TOTP (compatible con Google Authenticator / Authy) mediante Supabase Auth para proteger transacciones irreversibles o envíos de datos sensibles, permitiendo la gestión autónoma del usuario en su panel y garantizando flujos de enrolamiento y recuperación accesibles.

### Reglas de Negocio
1. **MFA No Bloqueante en Navegación Ordinaria ni Registro:** El MFA no es obligatorio para registrarse, iniciar sesión (en su modalidad por defecto), navegar o consultar datos.
2. **Configuración y Gestión Autónoma en Panel de Usuario (Auto-Servicio MFA):**
   - Desde la sección de seguridad de su panel (`/panel/seguridad`), el usuario puede enrolar, re-vincular o reiniciar (reseteo autogestionado) su autenticador TOTP en cualquier momento sin esperar a ejecutar un proceso crítico.
3. **Modalidades de Exigencia Elegibles por el Usuario (Únicamente 2 Opciones):**
   El usuario puede seleccionar la modalidad de exigencia de MFA según su preferencia de seguridad desde su panel:
   - **Opción A: Solo Procesos Críticos (`SOLO_PROCESOS_CRITICOS` - Modalidad por Defecto / Estándar):** El MFA TOTP se solicita únicamente al ejecutar transacciones irreversibles o envíos de datos sensibles (ej. pasarela de pagos `PLT-006` o solicitudes críticas del negocio).
   - **Opción B: Solicitar Siempre (`SOLICITAR_SIEMPRE` - MFA en cada Inicio de Sesión):** El MFA TOTP se solicita obligatoriamente en cada inicio de sesión (segundo factor completo / 2FA al autenticarse) **además** de la confirmación en procesos críticos.
   - **Regla Estricta:** El sistema permite **exclusivamente** seleccionar entre estas 2 opciones (`SOLO_PROCESOS_CRITICOS` | `SOLICITAR_SIEMPRE`). No existen modalidades intermedias ni la opción de desactivar MFA en procesos críticos si el enrolamiento TOTP está activo.
4. **Enrolamiento Automático Ante la Primera Invocación Crítica:**
   - Si el usuario mantiene la modalidad *"Solo Procesos Críticos"* y aún no ha enrolado TOTP voluntariamente en su panel, el sistema lo interrumpe y exige el enrolamiento TOTP **exclusivamente ante la primera invocación a un proceso crítico**.
   - Si el usuario nunca ejecuta una acción crítica y no enrola MFA voluntariamente desde su panel, el sistema **nunca lo interrumpe** para solicitar MFA.
5. **Procesos Críticos Comunes y Específicos:**
   - **Proceso Crítico Común:** El uso de la **pasarela de pagos (`PLT-006`)** es el proceso crítico común a todas las aplicaciones del ecosistema que exige MFA o confirmación de seguridad.
   - **Procesos Críticos Específicos:** Cualquier otro flujo o acción que requiera MFA (ej. enviar solicitud de abogado socio en Tranqi) se especificará individualmente en la especificación del producto correspondiente (`gobernanza/productos/{producto}/especificacion-funcional.md`).
6. **Mecanismo de Recuperación Estándar de MFA (Auto-Servicio vía Correo OTP & Asistencia):**
   - **Proceso Estándar de Reseteo por Pérdida de App (OTP de Rescate vía Correo):**
     Si el usuario cambió de dispositivo o perdió el acceso a su app autenticadora, selecciona *"¿Perdiste tu app? Resetear vía correo"*. El sistema genera y envía automáticamente un **Código OTP de Rescate de 6 dígitos** (válido por 10 minutos) a su dirección de correo electrónico principal de registro. Al validar este código en el sistema, el MFA anterior queda desvinculado/desactivado de inmediato y el asistente le genera una **nueva Clave Secreta y Código QR** para enrolar su nueva aplicación autenticadora en el acto.
   - **Auto-servicio de Contraseña:** En caso de olvido de contraseña, el usuario puede solicitar el reseteo desde la pantalla de ingreso. El sistema envía automáticamente un enlace seguro de reseteo al correo de registro.
   - **Reseteo Asistido por Administrador:** El Administrador del negocio (o el SuperAdmin de Plataforma) tiene la facultad desde la consola de administración de desvincular el MFA del usuario o enviar un reseteo manual en caso de pérdida total de correo y dispositivo.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Enrolamiento voluntario y cambio de modalidad en panel
  * **Dado que** un usuario autenticado accede a su panel en `/panel/seguridad`.
  * **Cuando** enrola su app de autenticación TOTP y selecciona la opción "Solicitar Siempre".
  * **Entonces** en su próximo inicio de sesión el sistema le exigirá obligatoriamente el código TOTP tras ingresar su contraseña.
* **Escenario:** Enrolamiento automático en primer proceso crítico
  * **Dado que** un usuario en modalidad por defecto ("Solo Procesos Críticos") no ha enrolado MFA TOTP.
  * **Cuando** intenta realizar un pago por primera vez en la pasarela (`PLT-006`).
  * **Entonces** el sistema interrumpe el flujo y le solicita enrolar TOTP antes de procesar el pago.
* **Escenario:** Usuario sin acciones críticas no es interrumpido
  * **Dado que** un usuario registrado solo navega, busca servicios o consulta información.
  * **Cuando** no ejecuta ninguna acción crítica ni ingresa a su panel a enrolar MFA.
  * **Entonces** el sistema nunca le solicita configurar ni ingresar códigos MFA.

---

## PLT-003 — Membresías, Múltiples Perfiles y Jerarquía de Roles por Producto

**Responsables:** Kleber Toapanta / Jesus Navarrete  

### Descripción
Gestiona el control de acceso basado en roles y perfiles (RBAC/ABAC) aislado por negocio a través de `comun_seguridad.seg_membresia` y su jerarquía de perfiles. Implementa el principio de **Gobernanza Exclusiva de Plataforma por SuperAdmin** (para la matriz Perfil-Widget) y la **Operación de Usuarios por Administradores de Negocio** (para la asignación de perfiles a usuarios basada en niveles jerárquicos).

### Reglas de Negocio
1. **Separación de Responsabilidades (Gobernanza vs. Operación):**
   - **Gobernanza de Permisos (`SUPERADMIN` Exclusivo):** **Únicamente el `SUPERADMIN` de plataforma posee la facultad de configurar y modificar la matriz de widgets por perfil (`seg_rol_widget`)** y definir qué capacidades otorga cada perfil. Los Administradores locales de negocio no pueden crear perfiles no autorizados ni reconfigurar los widgets o permisos de un perfil.
   - **Operación de Usuarios (`ADMINISTRADOR` de Negocio):** El Administrador de una empresa asigna y desasigna perfiles pre-aprobados por la plataforma a los usuarios de su negocio, respetando la regla del techo jerárquico ($\le$ a su propia jerarquía).
2. **Registro Inicial Obligatorio como 'CLIENTE' (Jerarquía Base):**
   - Al completar el registro u onboarding por primera vez en cualquier empresa/producto del ecosistema, el sistema asigna **obligatoriamente y por defecto** el perfil `CLIENTE`.
   - `CLIENTE` representa indefectiblemente el nivel jerárquico más bajo (Nivel 1 / Base) en todas las aplicaciones del ecosistema.
3. **Configuración de Múltiples Perfiles por Usuario por Empresa:**
   - En cada empresa o negocio, un mismo usuario puede tener configurados **múltiples perfiles activos simultáneamente** dentro de su membresía (`comun_seguridad.seg_membresia`).
   - *Ejemplos:* Un usuario en Tranqi puede ostentar simultáneamente los perfiles `CLIENTE` y `ABOGADO`; un usuario en FastFix puede poseer los perfiles `CLIENTE` y `TECNICO`.
4. **Escala y Matriz Estándar de Niveles Jerárquicos:**
   - Cada perfil posee un nivel jerárquico numérico ascendente ($1$ a $100$) estandarizado por la plataforma:

   | Nivel Jerárquico | Perfil Estándar | Ámbito de Permisos | Quién lo Asigna a Usuarios | Gobernanza de Permisos/Widgets |
   | :---: | :--- | :--- | :--- | :--- |
   | **1 (Base)** | `CLIENTE` | Empresa | Asignación automática por sistema | Exclusivo `SUPERADMIN` |
   | **30** | `OPERADOR` / `AUXILIAR` | Empresa | Administrador o SuperAdmin | Exclusivo `SUPERADMIN` |
   | **50** | `TECNICO` / `ABOGADO` | Empresa | Administrador o SuperAdmin | Exclusivo `SUPERADMIN` |
   | **80** | `ADMINISTRADOR` | Empresa | SuperAdmin (o Admin existente) | Exclusivo `SUPERADMIN` |
   | **100 (Techo)** | `SUPERADMIN` | Plataforma | Bootstrap / Solo SuperAdmin | Exclusivo `SUPERADMIN` |

5. **Control de Asignación y Delegación por Jerarquía (Techo Jerárquico):**
   - Un usuario gestor únicamente puede **asignar, modificar o remover perfiles** a otros usuarios si la jerarquía del perfil a asignar es **igual o menor ($\le$)** a la jerarquía máxima que ostenta el gestor en esa empresa.
   - Ningún gestor puede asignar perfiles de jerarquía superior a la suya propia ni auto-elevar sus privilegios.
6. **Aislamiento de Perfiles por Negocio y Nomenclatura Diferenciada:**
   - Los perfiles y membresías están aislados por producto tanto en `seg_membresia.mem_negocio` como en el catálogo `comun_seguridad.seg_perfil` mediante `per_negocios text[]` y `per_nombres_por_negocio jsonb`. Tener el perfil `ADMINISTRADOR` en Tranqi no otorga privilegios ni perfiles en Tinkay, FastFix o Margaritas.
   - **Catálogo estricto por negocio:** `tranqi` solo expone y permite asignar `CLIENTE`, `OPERADOR`, `ABOGADO`, `ADMINISTRADOR` (y `SUPERADMIN` como techo de plataforma); `tinkay` y `margaritas` exponen `CLIENTE`, `DELIVERY_EXTERNO`, `DELIVERY`, `TALLER`, `VENTAS`, `OPERADOR`, `ADMINISTRADOR`; `fastfix` expone `CLIENTE`, `OPERADOR`, `TECNICO`, `ADMINISTRADOR`. Los RPCs `seg_fn_asignar_perfil`, `seg_fn_asignar_perfil_negocio`, `seg_fn_perfiles`, `seg_fn_perfiles_de` y `seg_fn_listar_usuarios_negocio` rechazan cualquier perfil ajeno al negocio normalizado.
   - **Nomenclatura diferenciada por negocio:** para evitar confusión operativa entre negocios, las etiquetas visibles llevan el identificador del negocio (`Admin Tranqi` vs `Admin Tinkay` vs `Admin FastFix` vs `Admin Margaritas`, `Operador Tranqi` vs `Operador Tinkay`, `Cliente Tranqi` vs `Cliente Tinkay`, `Abogado Tranqi`, `Técnico FastFix`, `Ventas Tinkay`, `Taller Floral Tinkay`, `Delivery Interno Tinkay`, `Delivery Subcontratado Tinkay`), conservando las claves técnicas `per_clave` para compatibilidad con RLS.
   - **Aislamiento de widgets por dominio:** los módulos exclusivos de floristería / comercio físico / e-commerce (`taller_floral`, `inventario_rosas`, `galeria_inmediata`, `envio_pedidos_taller`, `confirmacion_entregas`, `admin_exequiales`, `configuracion_marketing_meta`, `configuracion_logistica`, `consola_chat`, `directorio_contactos`, `chat_equipo`, `pedidos_tienda`, `testimonios_clientes`, `estadisticas_ecommerce`) no se exponen ni se activan en `tranqi`.
7. **Verificación de Estado Adicional para Capacidades Operativas:**
   - Ostentar un perfil en la membresía es condición necesaria pero no suficiente: si el negocio exige una aprobación explícita en sus tablas operativas (ej. registro en `trq_abogado` en estado `APROBADO` o `ffh_tecnico` habilitado), las capacidades operativas avanzadas se activan únicamente al verificar dicho estado.
8. **Notificación Automática Multicanal por Cambio de Perfil:**
   - Cada vez que a un usuario se le asigna o revoca un perfil dentro de un negocio (vía `seg_fn_asignar_rol`), el sistema dispara **automáticamente e de forma inmediata** una notificación multicanal (`PLT-013`):
     - **Correo Electrónico (Email):** Notificación formal detallando el cambio de perfil y las nuevas capacidades otorgadas en la empresa.
     - **Notificación Push (Web / Mobile Push):** Alerta instantánea al dispositivo móvil / navegador registrado del usuario.
     - **In-App:** Registro persistente en la bandeja/campana de notificaciones de la aplicación.
9. **Experiencia de Usuario Multi-Rol y Selector de Rol Activo (Active Role Switcher UI):**
   - **Independencia Operativa por Aplicación:** Cada negocio (Tranqi, FastFix, Tinkay, Margaritas) opera como una aplicación independiente con su propio dominio/despliegue. La experiencia multi-rol actúa dentro de la propia app del negocio.
   - **Conmutador de Rol Activo (*Active Role Switcher*):**
     - Si un usuario ostenta múltiples perfiles activos en una misma empresa (ej. `CLIENTE` + `ABOGADO` en Tranqi), la interfaz del panel (`MenuCuenta` en la barra superior y `SelectorRolActivo` en Mi Cuenta) despliega **estrictamente los perfiles asignados al usuario** (nunca expone roles no asignados como `OPERADOR`, `ADMINISTRADOR` o `SUPERADMIN` a menos que el usuario sea `SUPERADMIN` de plataforma).
     - Al alternar el rol activo, el panel reestructura instantáneamente su menú de navegación (`NavegacionSidebar`) y renderiza únicamente las secciones y widgets asignados a dicho rol (`PLT-011`). En particular, el perfil `ABOGADO` solo visualiza `Inicio`, `Agendamiento` y `Mi cuenta` en la barra lateral, quedando las consolas operativas (`Clientes`, `Empresas`, `Red profesional`, `Usuarios`, `Términos`, `Administrar`, `Herramientas`, `Configurar`) reservadas para `OPERADOR` / `ADMINISTRADOR` / `SUPERADMIN`.
10. **Persistencia de Rol Favorito y Visibilidad Móvil (PLT-003.10):**
    - **Persistencia de Rol Favorito por Defecto:** Cada opción en el Selector de Rol Activo ("Ver Cómo") incluye un botón de estrella (⭐) que permite al usuario fijar su rol preferido. Dicha elección se persiste en la cookie `tranqi_rol_favorito` y `localStorage`. Al iniciar sesión o ingresar a la plataforma, si no existe una sesión activa de modo temporal, el sistema se tematiza y estructura automáticamente en el rol favorito del usuario.
    - **Garantía de Visibilidad en Dispositivos Móviles:** En pantallas móviles (<640px), las opciones del selector exhiben de forma obligatoria tanto el icono representativo como el **nombre completo del perfil** (`Cliente`, `Operador / Auxiliar`, `Socio Abogado`, `Administrador del Negocio`, `SuperAdmin de Plataforma`), garantizando una navegación legible y operable.
11. **Asignación Directa de Perfiles Operativos y Flujo de Aceptación para Socio Abogado (`PLT-003.11`):**
    - Cuando un Administrador o SuperAdmin asigna perfiles operativos o administrativos (`OPERADOR`, `ADMINISTRADOR`, `VENTAS`, `TALLER`, `DELIVERY`, `DELIVERY_EXTERNO`, `TECNICO`) a un usuario registrado desde `ConsultaUsuariosPerfilesWidget`, el perfil se activa de forma **inmediata** mediante la RPC transaccional `seg_fn_asignar_perfil_negocio` (deduplicando membresías por negocio normalizado, conservando los perfiles previos en `seg_membresia_perfil`, manteniendo en `mem_rol` el perfil de mayor jerarquía y registrando el evento `ASIGNACION_ROL` en `usu_detalle_usuario.historial_cambios_rol` con notificación In-App/correo).
    - Únicamente el perfil `ABOGADO` en Tranqi conserva la propuesta en estado `pendiente_aceptacion` / acreditación por contrato bi-firmado (`TRQ-ABG-001`), enviando notificación In-App y correo electrónico para confirmación explícita en `WidgetNotificacionesCliente`.
    - **Selector Multi-Rol en Menú Lateral:** Todo usuario no-superadmin con más de un perfil activo en el negocio visualiza su etiqueta de rol como enlace directo al conmutador (`/panel/cuenta?widget=ver_como`) para alternar entre sus roles asignados (por ejemplo `ABOGADO` y `OPERADOR`).
12. **Baja Lógica de Roles, Control de Casos Activos, Modal Institucional e Historial de Cambios (`PLT-003.12`):**
    - **Prohibición de `window.confirm` Nativo:** Toda confirmación de cambio o baja de rol utiliza obligatoriamente el modal institucional estilizado de la plataforma (`ModalNotificacionPush`).
    - **Validación de Carga Operativa antes de Baja de Rol:** Antes de retirar o dar de baja un rol operativo (ej. `ABOGADO`), el sistema verifica que el profesional no mantenga casos activos asignados (`trq_caso_judicial`, `trq_caso_abogado_equipo`) ni citas pendientes (`trq_cita`). Si existen obligaciones activas, se bloquea la baja.
    - **Asignación y Baja Lógica con Historial Inmutable:** La remoción de roles opera como baja lógica (`baja_logica = true`), preservando la ficha histórica del profesional y registrando cada transición en `usu_detalle_usuario.historial_cambios_rol` (consultable desde el modal `Historial de Cambios de Rol`).

### Estado de implementación

Actualizado en cada PR que toque este requerimiento. `Parcial` significa que existe algo funcionando pero no cubre la regla entera.

| Regla | Estado | Dónde vive |
| :--- | :--- | :--- |
| 1 · Gobernanza vs. operación | ✅ Implementado | `seg_rol_widget` existe; pantalla de gobernanza e inspección de matriz 2 niveles (`AdministracionPerfilesWidget` en `/panel/configuracion`) |
| 2 · `CLIENTE` obligatorio al registrarse | ✅ Implementado | `seg_fn_asegurar_membresia_cliente()`; crea membresía **y** fila de perfil |
| 3 · Perfiles múltiples simultáneos | ✅ Implementado | `seg_membresia_perfil` (tabla de unión). `mem_rol` queda deprecada |
| 4 · Escala jerárquica 1–100 | ✅ Implementado | `seg_perfil` con `per_nivel`; `SUPERADMIN` figura como techo pero `per_asignable = false` |
| 5 · Techo jerárquico | ✅ Implementado | `seg_fn_asignar_perfil()` / `seg_fn_quitar_perfil()`; la tabla de unión no tiene política de escritura, así que no hay vía que lo evite |
| 6 · Aislamiento por negocio y nombres diferenciados | ✅ Implementado | `seg_perfil.per_negocios` + `per_nombres_por_negocio`, `seg_fn_listar_perfiles_negocio()`, `@eco/gestion-usuarios/catalogo-perfiles-negocio`, validación en RPCs y aislamiento de widgets en `seg_widget` / `seg_rol_widget` |
| 7 · Verificación de estado adicional | ✅ Implementado | `trq_abogado` y validación de perfiles por negocio |
| 8 · Notificación multicanal por cambio de perfil | ✅ Implementado | `emision_notificaciones` (`PLT-013`) + bandeja persistente en `seg_usuario.usu_detalle_usuario` |
| 9 · Conmutador de rol activo & Tematización por Perfil | ✅ Implementado | Conmutador `ver_como` y paleta de colores dinámica por perfil en `AdministracionPerfilesWidget.tsx` |
| 10 · Persistencia de rol favorito y visibilidad móvil | ✅ Implementado | Cookie `tranqi_rol_favorito` y maquetación responsive en `SelectorRolActivo.tsx` y `globals.css` |
| 11 · Aceptación obligatoria del usuario en conversión de rol y auditoría de alta | ✅ Implementado | `propuestas_cambio_rol` en `packages/gestion-usuarios`, `acciones-red-profesional.ts`, `/api/notificaciones/usuario` y `WidgetNotificacionesCliente.tsx` |

**Deuda declarada:** `seg_membresia.mem_rol` sigue existiendo, marcada como deprecada en el comentario de la columna. Es una transición expand/contract deliberada — se retira en una migración posterior, cuando producción lleve tiempo leyendo del modelo nuevo. Ningún código la lee ya.
### Criterios de Aceptación (Gherkin)
* **Escenario:** Asignación automática inicial de perfil CLIENTE
  * **Dado que** un usuario no registrado ingresa por primera vez a FastFix.
  * **Cuando** completa el flujo de registro u onboarding.
  * **Entonces** el sistema le crea su membresía en FastFix asignándole automáticamente el perfil `CLIENTE` como nivel jerárquico base.
* **Escenario:** Asignación de múltiples perfiles en una misma empresa y notificación automática
  * **Dado que** un usuario registrado en Tranqi posee el perfil `CLIENTE`.
  * **Cuando** el Administrador de Tranqi aprueba su solicitud profesional y le asigna el perfil `ABOGADO`.
  * **Entonces** el sistema le agrega el perfil `ABOGADO` manteniendo activo `CLIENTE`, y dispara automáticamente una notificación por Email y Push al usuario informando el cambio de perfil.
* **Escenario:** Conmutación de rol activo en usuario multi-perfil (Active Role Switcher)
  * **Dado que** un usuario registrado en Tranqi posee los perfiles `CLIENTE` y `ABOGADO`.
  * **Cuando** abre el selector de rol activo en el panel y conmuta de "Modo Cliente" a "Modo Abogado".
  * **Entonces** el sistema actualiza la navegación cliente por el panel profesional de abogado, mostrando los widgets de causas asignadas, citas y expedientes.
* **Escenario:** Asignación permitida de perfil de igual o menor jerarquía
  * **Dado que** un usuario gestor posee el perfil `ADMINISTRADOR` (Jerarquía Nivel 80) en Tinkay.
  * **Cuando** asigna a un usuario los perfiles `OPERADOR` (Jerarquía Nivel 30) o `ADMINISTRADOR` (Jerarquía Nivel 80).
  * **Entonces** el sistema valida que la jerarquía es igual o menor a la del gestor y procesa exitosamente la asignación.
* **Escenario:** Intento bloqueado de asignar perfil de jerarquía superior
  * **Dado que** un gestor posee el perfil `ADMINISTRADOR` (Jerarquía Nivel 80) en FastFix.
  * **Cuando** intenta asignar a otro usuario el perfil `SUPERADMIN` (Jerarquía Nivel 100).
  * **Entonces** el sistema bloquea la transacción con una excepción de seguridad indicando "No posee jerarquía suficiente para asignar este perfil".
* **Escenario:** Intento de modificación no autorizada de la matriz de widgets por un Administrador
  * **Dado que** un usuario con perfil `ADMINISTRADOR` de negocio intenta modificar las asignaciones en `seg_rol_widget`.
  * **Cuando** ejecuta la solicitud de actualización de widgets por perfil.
  * **Entonces** la política de seguridad RLS bloquea la operación indicando "La gobernanza de perfiles y widgets es exclusiva del SuperAdmin de plataforma".

---

## PLT-004 — Buddie Conversacional (Chat Asistido por IA)

**Responsable:** **Jesus Navarrete**  

### Descripción
Proporciona una interfaz conversacional inteligente ("buddie") integrada en las aplicaciones del ecosistema, respaldada por agentes especializados en el motor ARIA.

### Reglas de Negocio
1. **Estándar de Diseño Responsive (Mobile-First):**
   - **En pantallas de escritorio (MD/LG):** Widget flotante compacto en la esquina inferior derecha (minimizable).
   - **En pantallas móviles/celulares (SM):** Botón flotante táctil que despliega una interfaz **Drawer Full-Screen / Modal Táctil adaptativo**, diseñado para no superponerse a los elementos principales de la app y compatible con el teclado virtual del teléfono.
2. **Acceso Anónimo vs. Autenticado:**
   - Se permite la interacción anónima para consultas públicas e informativas en las landings del producto.
   - Si la consulta del usuario requiere acceder o modificar información personal, citas o pedidos, el Buddie solicita explícitamente el inicio de sesión.
3. **Persistencia del Historial:** Las conversaciones se persisten en PostgreSQL asociadas al usuario/sesión para permitir reanudar el contexto de la charla en futuras visitas.
4. **Resistencia a Fallos (Fallback):** Si el servidor de ARIA no responde o no hay credenciales, el componente muestra respuestas de contingencia predefinidas sin degradar la aplicación web.

---

## PLT-005 — Auditoría de Cambios y Telemetría

**Responsable:** Kleber Toapanta  

### Descripción
Registra automáticamente todas las modificaciones de datos en las tablas de negocio mediante el trigger PostgreSQL `aud_fn_auditar_tabla()` y despliega el historial a través de un **Widget Único y Común de Auditoría** integrado en las consolas de administración.

### Reglas de Negocio
1. **Auditoría Transparente por DB Trigger:** Todas las operaciones `INSERT`, `UPDATE` y `DELETE` guardan el estado anterior y nuevo (`JSONB`) en `comun_auditoria.aud_registro`.
2. **Widget Único y Común de Auditoría (`auditoria`):**
   - La funcionalidad de visualización de auditoría es un componente de software **único, transversal y reutilizable** para todas las aplicaciones del ecosistema.
   - **Adaptabilidad Visual:** El widget mantiene exactamente la misma lógica operativa en todas las apps, adaptando únicamente su paleta de colores, tokens CSS y tema gráfico al branding del producto que lo hospeda.
3. **Aislamiento y Visibilidad por Rol:**
   - **Rol `ADMINISTRADOR`:** Visualiza únicamente los registros de auditoría pertenecientes al negocio donde ejerce dicho rol (`/admin/auditoria`).
   - **Rol `SUPERADMIN` de Plataforma:** Desde **cualquier aplicación** del ecosistema, al abrir el widget de auditoría posee la facultad de visualizar la auditoría de **todas las aplicaciones** (con selector/filtro global por negocio o vista consolidada).

### Criterios de Aceptación (Gherkin)
* **Escenario:** Administrador visualiza auditoría de su negocio
  * **Dado que** un `ADMINISTRADOR` de FastFix accede al widget de auditoría en FastFix.
  * **Cuando** consulta el historial de registros.
  * **Entonces** solo visualiza las operaciones realizadas dentro del negocio y esquemas de FastFix (`FFH`).
* **Escenario:** SuperAdmin visualiza auditoría global desde cualquier app
  * **Dado que** el `SUPERADMIN` abre el widget de auditoría desde la consola de Tinkay.
  * **Cuando** activa el filtro multitenant o consulta la lista global.
  * **Entonces** puede inspeccionar la auditoría de Tranqi, FastFix, Tinkay y Margaritas sin cambiar de aplicación.

---

## PLT-006 — Facturación Electrónica SRI y Pasarela de Pagos

**Responsable:** Kleber Toapanta  

### Descripción
Unifica el procesamiento de pagos y la emisión de comprobantes electrónicos autorizados por el Servicio de Rentas Internas (SRI) de Ecuador.

### Estado (22-nov-2026)
- ✅ Datos de facturación por defecto y por compra (reglas 3-5), pasarelas multiempresa PLUX / Payphone e **interruptor maestro para habilitar/deshabilitar el procesamiento con tarjeta de crédito/débito por negocio** (`ConfiguracionPasarelaPayphone.tsx`, `cambiarEstadoTarjetaNegocioAction`, RPC `com_fn_establecer_estado_tarjeta_negocio`, bloqueo estricto en servidor y ocultamiento automático en tienda y proformas).
- ✅ Emisión SRI, backend (regla 2): esquema `comun_facturacion`, factura automática al aprobarse un pago (incluyendo líneas detalladas de pedido + envío en `com_proforma`), firma XAdES-BES y envío al SRI desde la Edge Function `facturacion-sri`, RIDE y XML autorizado en Storage, correo al comprador con el SMTP del negocio (`PLT-008`). Ver [ADR-0007](../../arquitectura/adr/0007-facturacion-electronica-sri.md).
- ✅ Widgets de panel transversales en `@eco/comercio`:
  - `configuracion_facturacion_sri` (`ConfiguracionFacturacionSri.tsx` en `/panel/facturacion-sri` y `/panel/configuracion?widget=configuracion_facturacion_sri`): parámetros tributarios del emisor por negocio (RUC, Razón Social, Nombre Comercial, Matriz, Establecimiento/Punto de Emisión `001-001`, Régimen `GENERAL` / `RIMPE_EMPRENDEDOR` / `RIMPE_NEGOCIO_POPULAR`, Contabilidad), numeración secuencial (`01` Facturas / `04` Notas de Crédito), ambiente `1 · Pruebas (CELCER)` / `2 · Producción (CEL)` con cerrojo SuperAdmin, carga validada de firma electrónica `.p12` en Supabase Vault y vista previa RIDE PDF en 1 clic. Por principio de mínimo privilegio, el rol `OPERADOR` queda preconfigurado en `seg_rol_widget`, `MATRIZ_FUNCIONAL_ROLES` y `PanelConfiguracionModular` para consultar esta pantalla y custodiar el archivo `.p12` y su contraseña en Vault vía `com_fn_registrar_certificado_sri` / `fac_fn_puede_cargar_certificado` (manteniendo obligatoria la verificación MFA `aal2`), mientras que la edición de RUC/emisor, ajuste de secuenciales, revocación directa de certificados y pase a Producción siguen restringidos a `ADMINISTRADOR` / `SUPERADMIN`.
  - `facturacion_electronica` (`WidgetFacturacionElectronica.tsx` en `/panel/facturacion` y `/panel/cuenta`): emisión automática con tarjeta, liquidación de órdenes por transferencia, registro de pagos manuales y descarga de RIDE PDF con los datos propios de cada negocio (`Subtotal 0%`, `Subtotal 15%`, `IVA 15%`).
- ✅ Las RPC `com_fn_*_sri` son la única autoridad sobre emisor, secuenciales, ambiente y producción: si rechazan la operación no se escribe nada (antes el servidor lo copiaba igual en `cfg_negocio` con la clave de servicio y respondía «guardado»). La firma `.p12` exige emisor guardado y clave privada incluida, y la pantalla muestra los tres pasos pendientes para facturar (RUC real, firma, producción).
- ⏳ Sustituir los RUC de ejemplo que sembraron las migraciones `20261108000004` y `20261115000005` (`1790016919001` en tranqi, `1790016935001` en tinkay) por los reales de cada contribuyente.
- ⏳ Primer `AUTORIZADO` en producción SRI una vez cargado el `.p12` definitivo de cada contribuyente y habilitado el pase a ambiente `2 (CEL)`.

### Reglas de Negocio
1. **Pasarela de Pagos como Proceso Crítico Común:** El flujo de cobro es la acción crítica común transversal a todas las aplicaciones que activa las garantías de seguridad y MFA TOTP de `PLT-002`.
2. **Emisión de Facturas Electrónicas:** Todo pago completado exitosamente genera la factura electrónica SRI.
3. **Datos de Facturación por Defecto vs. Datos de Facturación por Compra / Checkout:**
   - **Datos por Defecto en Cuenta (`seg_usuario.usu_detalle_usuario.datos_facturacion`):** Los datos configurados en `Mi Cuenta -> Datos de Facturación` (`FormularioDatosFacturacion.tsx`) actúan como los datos predeterminados para cualquier proceso de compra en cualquiera de los 4 negocios.
   - **Precarga Automática en Checkout:** Al abrir cualquier checkout o pasarela de pago (`ModalCheckoutPayphone.tsx`), el sistema consulta y precarga automáticamente los datos de facturación existentes (*Tipo de Documento, Cédula/RUC/Pasaporte, Razón Social, Correo de Facturación, Teléfono Celular y Dirección Fiscal*).
   - **Si NO existen datos de facturación guardados:** El checkout permite ingresarlos y presenta un interruptor (*"Guardar para próximas compras"*), activado por defecto para facilitar el registro de su perfil fiscal. Se guarda con cualquiera de las dos pasarelas: Payphone lo hace al preparar el pago y PLUX mediante `guardarDatosFacturacionAction` antes de abrir su ventana.
   - **Libertad de Facturación Ad-Hoc / Diferente:** El cliente **siempre puede modificar los datos de facturación en el checkout** para emitir la factura a nombre de una persona o empresa totalmente distinta a los datos de su cuenta para esa compra específica.
   - **Opción de Actualización de Perfil:**
     - Si el cliente tiene datos guardados y los altera en el checkout:
       - Si **NO** activa *"Actualizar mis datos guardados"*, la compra se procesa y factura con los nuevos datos suministrados, manteniendo intacto su perfil de facturación por defecto.
       - Si **SÍ** lo activa, la transacción actualiza automáticamente su perfil fiscal en `seg_usuario` para que sirva de nuevo default en futuras compras.
   - **Flujo del checkout (`TRQ-ADM-004`):** tres pasos visibles — *Facturación → Pago → Recibo*. La identificación se valida en el navegador (cédula con dígito verificador módulo 10; RUC y pasaporte por forma) y la dirección es obligatoria solo con PLUX. Tras pagar, el checkout muestra un estado de «procesando» y un recibo imprimible (cliente, documento, desglose con IVA, medio, autorización y referencia) con un «¿Qué sigue?»; si el banco rechaza, deja claro que no hubo cobro. La tarjeta nunca pasa por el checkout: se escribe en la ventana de PLUX o en la página de Payphone. La apariencia la define cada app con variables `--ckt-*`.
4. **Almacenamiento y Snapshot Inmutable de Datos de Facturación por Producto / Transacción:**
   - Cada transacción de compra (`comun_comercio.com_transaccion_pago`), orden o suscripción almacena un **snapshot congelado e inmutable** con la totalidad de los datos de facturación utilizados en esa compra específica dentro de `pag_detalle_transaccion.datos_facturacion`:
     ```json
     {
       "datos_facturacion": {
         "razon_social": "Organización Ejemplo S.A.S.",
         "tipo_identificacion": "ruc",
         "identificacion": "1790012345001",
         "correo_facturacion": "facturas@empresa.com",
         "telefono": "0996438873",
         "direccion": "Av. 6 de Diciembre y Orellana, Edif. Torre 1",
         "guardado_en_perfil": true,
         "fecha_emision": "2026-09-15T09:15:00.000Z"
       }
     }
     ```
   - Este snapshot garantiza el cumplimiento contable y tributario ante el SRI: la factura emitida para un producto conserva inalterables sus datos de emisión históricos, incluso si el usuario modifica posteriormente su perfil fiscal en el panel.
5. **Widget Autocontenido de Datos de Facturación en Mi Cuenta:** Accesible desde `/panel/cuenta`, permite configurar y respaldar de forma permanente: *Nombre Completo / Razón Social*, *Tipo de Documento (Cédula, RUC, Pasaporte)*, *Número de Identificación*, *Teléfono de Contacto*, *Dirección Fiscal* y *Correo Electrónico de Facturación* (diferenciado de los correos de notificación). Incluye la opción de autocompletar *"Usar Nombres del Registro"*.
6. **Arquitectura Multi-Pasarela y Métodos de Pago Directos:**
   - **Adaptador de Pasarelas por Tenant (*Strategy Pattern*):**
     - **Tranqi:** Paymentez / Nuvei (tokenización de tarjetas, suscripciones y 3DSecure) & Payphone API.
     - **Tinkay & Margaritas:** Payphone API (enlaces de cobro, app-to-app y botón Payphone).
     - **FastFix:** Payphone o Paymentez.
   - **Métodos Directos Sin Pasarela (0% Recargo Bancario):**
     - **Deuna (Banco Pichincha):** Código QR o número de celular oficial para transferencias instantáneas.
     - **Transferencia Bancaria Directa:** Presentación de cuentas bancarias oficiales del negocio con carga de foto de comprobante.
   - **Auditoría y Conciliación con ARIA Multimodal:**
     - Las capturas de transferencias y pagos Deuna son procesadas por el OCR multimodal de ARIA (`PLT-004`) extrayendo monto, referencia y fecha, detectando comprobantes duplicados y pre-validando la transacción para aprobación en 1 clic en el widget `conciliacion_pagos`.

---

## PLT-007 — Catálogo Geográfico Unificado (Ecuador)

**Responsable:** Kleber Toapanta  

### Descripción
Proporciona el catálogo maestro de las 24 Provincias y sus respectivos Cantones/Ciudades de la República del Ecuador en `comun_catalogo`.

### Reglas de Negocio
1. **Carga Inicial Completa:** La base de datos se inicializa con la totalidad de las 24 provincias y cantones oficializados por el INEC.
2. **Activación Zonal por Negocio:** Cada producto activa las provincias/ciudades en las que opera comercialmente (ej. Tinkay y FastFix operan inicialmente en *Pichincha / Quito*, mientras que Tranqi habilita *Cobertura Nacional*).
3. **Estandarización de Direcciones:** Cualquier entidad que requiera provincia o ciudad (residencia de cliente, cobertura de abogado, zona de técnico o dirección de entrega) consulta obligatoriamente este catálogo.

---

## PLT-008 — Configuración de Datos Generales del Negocio, Términos y Redes Sociales

**Responsable:** Kleber Toapanta  

### Descripción
Proporciona una consola de configuración para que el Administrador de cada negocio defina la información corporativa, canales de atención, términos legales y locales físicos de su producto.

### Reglas de Negocio
1. **Provincias y Ciudades de Operación:** Selección de 1 o más provincias/ciudades activas del catálogo de `PLT-007` que delimitan la zona de cobertura comercial del negocio.
2. **Canales de Contacto (1 o más):**
   - Tipo de canal: Teléfono de Atención, WhatsApp Oficial, Correo Electrónico de Soporte, Horario de Atención.
   - Estado activo/inactivo por canal.
3. **Redes Sociales Oficiales del Negocio (Top 3 Ecuador):**
   - Configuración de enlaces oficiales para el **Top 3 de Redes Sociales más usadas en Ecuador**:
     - **Facebook** (Página Oficial / Fanpage)
     - **Instagram** (Perfil Oficial)
     - **TikTok** (Cuenta Oficial de Contenido)
     - *(Opcional: WhatsApp Business / X)*
4. **Editor de Términos de Servicio en Markdown (`.md`):**
   - Módulo en la consola administrativa para redactar y editar en formato **Markdown (`.md`)** los Términos de Servicio y Políticas de Privacidad específicos del negocio.
   - Vista previa en tiempo real y versionado de cambios legales.
5. **Locales / Puntos de Atención Física (1 o más):**
   - **Nombre del Local / Sucursal:** Identificador descriptivo (ej. *Matriz Quito Norte*, *Sucursal Cumbayá*).
   - **Dirección Física:** Calle principal, secundaria, número y referencia.
   - **Ubicación en Google Maps:** Coordenadas GPS (latitud, longitud) y/o URL embebida de Google Maps para navegación.
   - **Fotografía del Local (Opcional):** Imagen representativa de la fachada u oficina para brindar confianza visual al cliente.
   - **Indicador de Sede Principal:** Un local debe marcarse como Matriz/Sede Principal.
6. **Servidor de Correo Saliente (SMTP) propio del negocio** — widget `configuracion_correo`, **exclusivo del `SUPERADMIN` de plataforma o `SUPERADMIN` del propio negocio (`seg_fn_es_superadmin_negocio`)**:
   - **Por qué no lo gestiona el `ADMINISTRADOR` del negocio:** quien controla el SMTP puede enviar correo *en nombre* del negocio —códigos de verificación, enlaces de restablecimiento— a cualquier dirección. Es una capacidad de suplantación, no un ajuste de ficha, y por eso no se equipara al resto de `PLT-008`. El widget se registra sin asignaciones en `seg_rol_widget`, lo que por construcción lo reserva a superadmin, y el estrechamiento se aplica además en la política RLS y en los RPC — ocultar el widget por sí solo no cerraría la puerta.
   - Se configura desde la consola el servidor por el que sale el correo transaccional del negocio: **servidor (host), puerto, tipo de cifrado (TLS implícito o STARTTLS), usuario, contraseña y nombre del remitente**. No son variables de despliegue: cambiar de buzón no debe requerir intervención técnica ni un nuevo despliegue.
   - **La contraseña se guarda cifrada en Supabase Vault y no vuelve a mostrarse a nadie**, ni siquiera al Administrador que la escribió. La pantalla solo indica si existe; dejar el campo vacío conserva la guardada, y hay una acción explícita y separada para eliminarla. Ver [`ADR-0005`](../../arquitectura/adr/0005-smtp-por-negocio.md).
   - **Interruptor de activación independiente de la configuración:** los datos pueden quedar cargados sin que el negocio empiece a enviar. Solo se puede activar si host, usuario y contraseña están completos.
   - Mientras un negocio no tenga SMTP activo **no envía correo**: no existe un remitente compartido por defecto que enmascare una configuración faltante. Afecta al código de verificación de registro (`PLT-001`) y al enlace de recuperación de contraseña.
7. **Agente Conversacional ARIA propio del negocio** — widget común `configuracion_aria` (`/panel/aria`), accesible para `ADMINISTRADOR` del negocio y `SUPERADMIN`:
   - Cada aplicación del ecosistema (`tranqi-web`, `fastfix-web`, `tinkay-web`, `margaritas-web`) expone la misma pantalla compartida (`FormularioAria` en `@eco/configuracion-negocio`), guardando los parámetros propios e independientes de su negocio en `comun_configuracion.cfg_aria` (`ari_base_url` / `ARIA_BASE`, `ari_agente_id` / `ARIA_AGENT_ID`, `ari_nombre_agente` y `ari_activo`).
   - **Las credenciales secretas (`ARIA_AGENT_KEY`, y opcionalmente `ARIA_TENANT_KEY` / `ARIA_GATE_KEY`) se cifran exclusivamente en Supabase Vault** vía `cfg_fn_guardar_aria` y jamás vuelven a mostrarse en pantalla. El descifrado (`cfg_fn_obtener_aria_credenciales`) solo puede ejecutarlo `service_role` desde la Edge Function `invocar-aria`.
   - Incluye botón **Probar Agente** para validar la conexión en vivo desde la consola administrativa, y respaldo automático a las variables de entorno `ARIA_BASE` / `ARIA_AGENT_ID` / `ARIA_AGENT_KEY` cuando el negocio aún no activó su registro en Vault (`invocarAgentePorNegocio` en `@eco/agentes-ia`).

### Criterios de Aceptación (Gherkin)
* **Escenario:** Configuración del servidor SMTP del negocio
  * **Dado que** el SuperAdmin de plataforma abre el widget "Servidor de correo" de un negocio.
  * **Cuando** completa servidor, puerto, usuario y contraseña, marca "Enviar los correos de este negocio por este servidor" y guarda.
  * **Entonces** el sistema almacena la contraseña cifrada, deja de mostrarla, y los siguientes códigos de verificación y enlaces de recuperación salen desde ese remitente.
* **Escenario:** Intento de activar el envío sin credenciales completas
  * **Dado que** el SuperAdmin marca la casilla de activación sin haber indicado el servidor.
  * **Entonces** el sistema rechaza el guardado indicando qué dato falta, en vez de activar una configuración que fallaría en cada envío.
* **Escenario:** Un Administrador de negocio intenta llegar al servidor de correo
  * **Dado que** un `ADMINISTRADOR` no ve el widget en su rail y navega directamente a la URL.
  * **Entonces** no obtiene la configuración —la política `cfg_smtp_superadmin_lectura` no le devuelve fila— y cualquier intento de guardado es rechazado por el RPC con "No autorizado".
* **Escenario:** Edición de Términos de Servicio en Markdown
  * **Dado que** el Administrador de FastFix accede al panel `/admin/configuracion-negocio/terminos`.
  * **Cuando** edita el contenido legal en formato Markdown y hace clic en "Guardar y Publicar".
  * **Entonces** el sistema actualiza el texto y lo despliega instantáneamente en el modal de Términos de la app de FastFix.

---

## PLT-009 — Catálogo Comercial Unificado (Productos, Servicios, Suscripciones y Logística)

**Responsable:** Kleber Toapanta  

### Descripción
Motor centralizado de gestión de bienes, servicios, recetas (BOM), inventarios, suscripciones, proformas CPQ, billeteras digitales y logística de despachos para todo negocio del ecosistema (Tinkay, Margaritas Floristería, planes/trámites de Tranqi, servicios técnicos de FastFix). Un solo modelo de datos (`comun_comercio`), aislado por tenant/negocio. Ver [ADR-0003](../../arquitectura/adr/0003-catalogo-comercial-unificado.md) para la arquitectura de 8 capas completa.

### Reglas de Negocio
1. **Jerarquía de tres niveles:** Categoría (navegación) → Producto/Servicio Master (concepto abstracto) → Variante/SKU (unidad facturable concreta, con precio base imponible, impuestos y códigos SRI propios).
2. **Catálogo administrable de tipos de oferta comercial (`com_tipo_oferta`):** cinco tipos oficiales por defecto — Producto Físico (`FISICO`), Servicio Puntual (`SERVICIO`), **Renta de Mobiliario / Alquiler Temporal (`RENTA`)**, Suscripción/Plan Recurrente (`SUSCRIPCION`) y Producto Digital (`DIGITAL`) — más tipos personalizados creados y gestionados por el administrador de cada negocio con control de integridad anti-orfandad.
3. **Matriz de variantes:** un producto master puede tener N variantes con atributos propios (tamaño, cantidad, color, accesorios) y precio/impuesto independiente por variante.
4. **Formularios de personalización por producto/variante:** campos de captura configurables (mensaje de dedicatoria, fecha/rango de entrega, remitente/destinatario) y adicionales de cross-sell sugeridos que incrementan el valor final.
5. **Lista de Materiales y Recetas (BOM):** Deducción automática de insumos (rosas, papel, cinta, repuestos de gasfitería, café en grano) al pasar la orden al estado operativo de elaboración o despacho.
6. **Inventario, Kardex y Mermas:** Registro auditado de entradas, consumos por órdenes, mermas por caducidad/marchitamiento y ajustes de almacén.
7. **Proformas y Cotizaciones (CPQ):** Generación de cotizaciones para servicios complejos (FastFix, eventos Tinkay, causas judiciales Tranqi) con vigencia, desglose de ítems libres y token de aprobación en línea.
8. **Billetera Digital y Convenios Corporativos B2B2C:**
   - Cada usuario posee una billetera virtual por negocio (`wlt_saldo_total = wlt_saldo_recarga + wlt_saldo_bono`).
   - Empresas e instituciones patrocinan convenios (ej. Banco Pichincha, Municipio de Quito, Condominios en FastFix) otorgando bonos con caducidad para redención en trámites y mano de obra.
   - Soporte de pagos divididos (*Split Payment*): liquidación combinando saldo de billetera con pasarela de tarjeta de crédito.
9. **Directorio de Proveedores, Couriers y Despachos Híbridos:**
   - Directorio unificado de transportistas y contratistas: vehículos propios de taller, mensajería de documentos físicos (Tranqi), aplicaciones de movilidad (Uber / Cabify / taxis convencionales para Tinkay) y técnicos subcontratados con respaldo de marca (FastFix Managed Marketplace).
   - Asignación por orden con registro de conductor, teléfono, enlace de seguimiento en vivo (*tracking URL*), costo real incurrido y evidencia fotográfica o firma digital (*Proof of Delivery / POD*).
10. **Aislamiento multitenant:** cada negocio opera sobre su propio subconjunto de `comun_comercio`, identificado por negocio dueño — el catálogo de un negocio nunca es visible como editable para otro.
11. **Desacoplamiento fiscal:** la variante almacena la **Base Imponible** para comprobantes del SRI (`PLT-006`), mientras la tienda web y WhatsApp calculan y muestran precios finales claros al consumidor.
12. **Catálogo publicado es de lectura pública:** un producto/variante activo se puede consultar sin autenticación — la edición queda restringida al `ADMINISTRADOR` u `OPERADOR` del negocio dueño.
13. **Pasarelas de Pago en Línea Multitenant y Autónomas por Negocio (`com_pasarela_configuracion` y `com_transaccion_pago`):**
    - **Configuración Autónoma por Negocio:** La infraestructura de pagos es transversal a los 4 negocios (Tranqi, FastFix, Tinkay, Margaritas), pero cada negocio configura sus parámetros de manera 100% independiente como cliente autónomo ante las entidades procesadoras.
    - **Pasarelas Soportadas:** Integración inicial con **Payphone (Cajita de Pagos v2.0)** para cobros con tarjetas de crédito/débito nacionales e internacionales y saldo Payphone; arquitectura desacoplada mediante interfaz de adaptador para incorporar subsecuentemente **Paymentez (Nuvei)**, Transferencia Bancaria Directa y Deuna. **PLUX (PagoPlux)** se integra como botón de pagos (paybox) junto a Payphone (`TRQ-ADM-004`): el monto lo fija `com_fn_preparar_pago_plux` desde la variante, y el pago solo se aprueba y activa la suscripción cuando llega el webhook de PLUX a la Edge Function `plux-webhook` (`com_fn_confirmar_pago_plux`).
    - **Pasarelas en pruebas solo para probadores:** una pasarela con `psc_ambiente = 'PRUEBAS'` (o con `psc_detalle_pasarela.visibilidad = 'PROBADORES'`) solo se ofrece a superadmins y a los correos de `psc_detalle_pasarela.probadores` (`com_fn_pasarela_visible`). Evita que un comprador real active un plan con una tarjeta de prueba mientras la pasarela está en sandbox. La excepción es explícita: `visibilidad = 'TODOS'` abre un sandbox a todos (decisión de producto, asumiendo ese riesgo).
    - **Credenciales privadas:** `psc_credenciales_privadas` no es legible para `authenticated` (solo escritura); la leen únicamente funciones `security definer`.
    - **Condición de Disponibilidad en Checkout:** Una pasarela solo se habilita y despliega ante los compradores en la tienda web de un negocio si:
      1. Cuenta con sus parámetros y credenciales obligatorias configurados (ej. `storeId`, modo de entorno).
      2. Su interruptor de estado se encuentra explícitamente activo (`psc_activo = true`).
      Si una pasarela no está configurada o se encuentra inactiva, el checkout no la expone como método de pago.
    - **Seguridad Criptográfica y Aislamiento de Credenciales:** Las credenciales privadas (`token` Bearer para confirmar pagos) se almacenan en servidor y nunca se transmiten al navegador web (`psc_credenciales_privadas`). La consulta pública para renderizar el checkout se efectúa mediante la función RPC `com_fn_obtener_pasarelas_activas(negocio)` que retorna exclusivamente datos públicos y metadatos visuales.
    - **Confirmación Obligatoria Server-to-Server:** En Payphone, el servidor ejecuta una solicitud `POST /api/confirm` dentro de los primeros 5 minutos tras el retorno del usuario para verificar la autenticidad y prevenir el reverso automático del dinero.
    - **Trazabilidad Transaccional:** Cada intento o confirmación de pago se registra en `com_transaccion_pago` vinculando cliente, referencia de pedido, montos, desglose impositivo (IVA 15%), código de autorización bancario, marca y últimos dígitos de tarjeta, y payload técnico raw para auditoría financiera.
14. **Separación de Widgets y Experiencias: Vitrina Visual (Storefront) vs Consola de Gestión:**
    - **Vitrina Comercial (`vitrina_comercial`):** Experiencia orientada al cliente final alojada en `panel_herramientas` o catálogo público. Exhibe recursos multimedia HD (imágenes, portadas, videos demostrativos / tutoriales en YouTube o MP4), beneficios ("¿Qué incluye?"), requisitos, tiempos de entrega y checkout directo con Payphone sin elementos de distracción administrativa.
    - **Consola de Gestión (`gestion_catalogo`):** Exclusiva para operadores y administradores en `panel_configuracion` y consola de gestión. Permite el CRUD completo de servicios, honorarios, suscripciones, tarifas impositivas SRI (IVA 15%), variantes y la vinculación de recursos digitales multimedia.
15. **Gestor Dinámico de Multivariantes y Recursos Digitales (`ModalEditarProducto.tsx` & `ModalCrearProducto.tsx`):**
    - **Edición Granular e Independiente por Variante:** Permite modificar o agregar N variantes (ej. tamaños: *Pequeño, Mediano, Grande, Gigante VIP*; o niveles de servicio: *Básico, Integral, Corporativo*) con su propia base imponible, cálculo automático de IVA 15% SRI y total facturable.
    - **Recursos Digitales Enriquecidos:** Cada producto almacena en `pro_recursos_digitales` enlaces a:
      - *Imagen de Portada Principal:* URL de portada optimizada en WebP.
      - *Álbum de Google Photos / Galería de Ejemplos:* Enlace a álbum de muestras reales con clientes para facilitar la elección.
      - *Video o GIF Demostrativo:* URL para previsualizar animaciones, arreglos en movimiento o explicaciones del servicio.
      - *Galería de Imágenes:* Arreglo de URLs con fotos desde distintos ángulos.
    - **Tiempos de Entrega y Modos de Despacho Comercial:** Configuración rápida mediante botones de presets comerciales adaptados al negocio (`⚡ Entrega Inmediata 45-90 min`, `🌸 Pide hoy, recibe hoy`, `📅 Agenda programada`).
16. **Tablero de Disponibilidad Operativa en Vivo (Taller / Despacho / Horas de Atención):**
    - **Control Diario en 30 Segundos (`TableroDisponibilidadOperativa.tsx`):** Módulo ágil con contadores `[ - ] / [ + ]` y botones de estado (`🟢 Disponible`, `🟡 Pocas unidades`, `🔴 Agotado`):
      - *Floristerías (Tinkay, Margaritas):* Conteo en taller de **bonches de rosas** (25 tallos c/u) por variedad/color formal (*Explorer Rojo, Mondial Blanco, Kahala Durazno, Pink Floyd Fucsia, Cherry O Fucsia, Movie Star Bicolor, Hermosa Rosa Suave, High & Magic Amarillo/Rojo, Playa Blanca*) y colores de papel decorativo (*Blanco, Negro, Rosa, Azul, Verde*).
      - *Servicios Jurídicos (Tranqi):* Disponibilidad de horas de consulta legal por seniority de abogado (*Junior, Senior, Socio Líder*) y tipo de cliente.
      - *Mantenimiento (FastFix):* Disponibilidad de cuadrillas técnicas y cobertura por zonas (Norte, Sur, Valles) con despacho express de emergencia.
    - **Integración con Agentes Conversacionales (ARIA MCP):** Expone la disponibilidad operativa en tiempo real a través de endpoints MCP (`consultar_disponibilidad_operativa`), permitiendo a ARIA en WhatsApp o Web confirmar existencias y colores disponibles antes de comprometer pedidos.
17. **Patrón de Herencia y Sobrescritura de Atributos por Variante (*Parent-Child Attribute Inheritance & Override*):**
    - **Atributos Globales del Producto Master:** El producto master define los recursos y textos base en `com_producto.pro_detalle_producto` (imagen de portada principal, álbum de muestras en Google Photos, video demostrativo, promesa de entrega general, descripción base y lista de beneficios "¿Qué incluye?").
    - **Herencia por Defecto en Variantes:** Toda variante (`com_variante`) hereda automáticamente los recursos y textos globales del producto master sin requerir duplicación manual de datos.
    - **Sobrescritura Granular en Variante (`com_variante.var_detalle_variante`):** Cada variante puede personalizar de forma opcional e independiente:
      - *Contenedor Unificado de Fotos (1 a N Fotos por Variante):* Se elimina la duplicidad y fragmentación entre "Foto de Portada" y "Galería". La variante gestiona una única colección ordenada de fotografías (de 1 a N). La foto en la posición `#1` (o marcada con el chip `★ Portada`) actúa automáticamente como la portada de la variante (sincronizada en `portada_url` y `galeria_urls`), incluyendo controles integrados de encuadre, zoom y recorte. Si la variante no tiene fotos propias, hereda de forma transparente la portada y fotos del producto master (`⚪ Fotos Heredadas del Master`).
      - *Álbum de Muestras Reales Específico (`album_url`):* Permite configurar un enlace a álbum de Google Photos o galería de fotos reales exclusivo para ese tamaño o variante puntual. Si se deja vacío, hereda de forma transparente el álbum configurado en el producto master (`album_fotos_url`).
      - *Usos y Ocasiones por Variante (`usos` y `usos_modo`):* Permite configurar los escenarios o casos de aplicación recomendados para la IA (ARIA) y filtros de búsqueda por variante, pudiendo heredar los usos del producto master (`usos_modo: "heredar"`) o definir una selección de usos exclusiva por tamaño (`usos_modo: "personalizado"`).
      - *Reordenamiento Secuencial de Variantes:* Permite reordenar el orden de presentación de las variaciones tanto directamente desde la tarjeta del catálogo comercial como desde el modal de edición (`ModalEditarProducto.tsx`), persistiendo el campo `orden` numérico secuencial (`1..N`) en `com_variante.var_detalle_variante` y garantizando el ordenamiento visual y operacional en tienda web, apps móviles y agentes ARIA.
      - *Tiempo de Entrega Específico:* Permite fijar un SLA particular para esa variante (ej. *Pequeño: Entrega Inmediata 45-90 min* vs *Gigante VIP: Elaboración 24h*).
      - *Modo de Beneficios (`beneficios_modo`):*
        - `heredar` (por defecto): Utiliza la lista base del producto master.
        - `anexar`: Conserva los beneficios del master y adiciona viñetas exclusivas de ese tamaño (`beneficios_custom`, ej: *+ Corona dorada de reina + Mariposas 3D translúcidas*).
        - `reemplazar`: Sustituye 100% los beneficios del master por una lista exclusiva para esa variante.
18. **Bolsa Unificada de Derechos de Consumo y Descarga Atómica (`com_derecho_consumo` & `com_fn_consumir_derecho`):**
    - **Modelado de Bundles por Periodo:** Las suscripciones recurrentes en los distintos negocios del ecosistema (*Tranqi Amparo Familiar*, *Tinkay Club Floral*, *FastFix Hogar Seguro*) no facturan dinero por uso puntual, sino que acreditan una **Bolsa Periódica de Derechos de Consumo** (`CONSULTA_TELEMATICA`, `REVISION_CONTRATO`, `ENTREGA_FLORAL`, `VISITA_TECNICA`).
    - **Liquidación Atómica:** Al agendar una cita o programar un despacho floral, el sistema ejecuta `comun_comercio.com_fn_consumir_derecho()`, verificando en una sola transacción que existan cupos disponibles (`der_consumidos < der_incluidos` o `der_incluidos is null`) y descontando a $0.00.
    - **Política de Restitución:** Si el usuario cancela una cita o entrega con la antelación reglamentaria, la función `comun_comercio.com_fn_devolver_derecho()` reintegra el cupo sin permitir saldos negativos.
19. **Aprovisionamiento Automático de Suscripción Gratuita de Onboarding y Cupones de Bienvenida (`com_fn_asegurar_suscripcion_gratuita`):**
    - Todo cliente nuevo o existente al obtener membresía en un negocio con modelo freemium o recurrente (`tranqi`, `tinkay`, `fastfix`) recibe de forma inmediata e irrevocable una suscripción activa a costo `$0.00` (`com_suscripcion`), asegurando que ningún usuario quede desprovisto de plan base.
    - **Tranqi (`TRQ-PLAN-FREE`):** Inicializa atómicamente en `com_derecho_consumo` **1 Consulta Virtual de Orientación Legal Gratuita** (30 min) y habilita el cupón de bienvenida `TRANQI10TRAMITE` con **10% de descuento en su primer trámite legal**.
    - **Tinkay (`TNK-PLAN-FREE`):** Habilita el cupón de bienvenida `TINKAY-ENVIOGRATIS` con **Entrega Gratuita en su Primera Compra Online** y abre el acceso al *Club Floral* recurrente con descuentos escalonados: Semanal (-20% con florero de cristal de regalo), Mensual (-10%) y Anual (-15%).
20. **Taxonomía Semántica de Usos (Casos de Uso) y Etiquetas de Recomendación IA (`com_producto.pro_detalle_producto.usos` & `etiquetas`):**
    - **Relación 1 a Muchos (Multi-Usos):** A diferencia de la Categoría/Colección que es estructural (1:1), los productos pueden pertenecer a múltiples escenarios o casos de aplicación simultáneos (`usos: ["cumpleanos", "aniversario", "amor_romance", "pedida_mano", "recuperate"]`).
    - **Exclusión Semántica Automática:** Un producto no catalogado para un uso sensible (ej. `condolencias` / `funeral`) queda automáticamente excluido de las consultas de recomendación de IA y filtros de búsqueda bajo ese criterio.
    - **Presencia en MCP de Catálogo (`consultar_catalogo`):** La herramienta MCP para agentes de IA (ARIA) acepta el parámetro `uso` (o alias `ocasion`) y evalúa coincidencias exactas y semánticas sobre `pro_detalle_producto.usos`, `pro_detalle_producto.etiquetas` y metadata, asegurando recomendaciones hiper-precisas en canales conversacionales (WhatsApp, Web, App).
    - **Control de Eliminación de Usos y Validación de No Uso en Productos:**
      - Todo uso (tanto presets de industria como etiquetas personalizadas) dispone de un botón de eliminación `[✕]` integrado en la cuadrícula unificada.
      - **Validación Estricta de Integridad**: Un uso **ÚNICAMENTE** puede eliminarse si **ningún producto ni variante del catálogo del negocio lo está utilizando actualmente** (`com_producto.pro_detalle_producto.usos` y `com_variante.var_detalle_variante.usos`).
      - Si 1 o más productos lo tienen asignado: el sistema bloquea inmediatamente la eliminación, desplegando un modal de alerta explicativa (`ModalBloqueoUso`) con el desglose exacto de los nombres de los productos que lo usan y la instrucción de desmarcarlo de ellos antes de poder retirarlo de las opciones generales.
      - Si ningún producto lo utiliza: el sistema solicita confirmación mediante `ModalConfirmarEliminarUso`, lo elimina del catálogo para ese negocio, lo desmarca de cualquier borrador en edición y habilita el botón `↺ Restaurar usos predeterminados` para recuperarlo si el usuario lo requiere.
21. **Trazabilidad Universal de Consumo y Evidencias Multimedia / Proof of Delivery (`com_derecho_consumo_historial`):**
    - **Registro Obligatorio de Auditoría:** Cada consumo realizado con cargo a una suscripción (`PLAN_SUSCRIPCION`), bono promocional (`CUPON_BIENVENIDA`) o convenio institucional (`CONVENIO_B2B`) persiste una fila inmutable en `comun_comercio.com_derecho_consumo_historial`.
    - **Vínculo Operativo Multi-Dominio:** Relaciona el consumo con la entidad real del negocio (ID de Cita en `trq_cita`, ID de Caso/Expediente en `trq_caso`, ID de Visita Técnica en `ffh_visita_tecnica` o Guía de Despacho en `com_orden`).
    - **Evidencia Multimedia / Proof of Delivery (POD):**
      - *Floristería (Tinkay, Margaritas):* Fotografía obligatoria de entrega en destino (puerta/destinatario), nombre de quien recibe y hora exacta de entrega por el repartidor.
      - *LegalTech (Tranqi):* Enlace al dictamen formal con semáforo de riesgos en PDF o acta de consulta telemática.
      - *Mantenimiento (FastFix):* Fotografía de antes/después de la reparación y reporte técnico firmado.
    - **Consola de Auditoría del Cliente (`ModalHistorialUsoPlan.tsx`):** El cliente consulta en vivo el estado de su membresía, próxima facturación, tarjeta emisora asociada, beneficiarios registrados y la línea de tiempo completa de sus beneficios utilizados con acceso a sus respectivas evidencias.
22. **Copiado de Configuración Individual y Gestión Masiva en Markdown / Excel para Análisis con IA (`catalogoMasivo.ts`, `ModalExportarImportarCatalogo.tsx`, `actualizarProductosMasivoAction`):**
    - **Copiado en Texto de un Producto (`Copiar Config`):** Disponible en la tarjeta de catálogo (modo `Configuración`), en la cabecera del editor (`ModalEditarProducto`) y en el asistente de creación (`ModalCrearProducto`); copia al portapapeles un resumen estructurado con todos los campos del producto, variantes, precios, beneficios, entrega, logística, canales y personalización floral.
    - **Visor y Exportación Completa (MD y Excel Unificado):** Exclusivo para roles `OPERADOR` y `ADMINISTRADOR`. Genera un archivo Markdown (`.md`) determinista (con `pro_id`, `var_id`, metadatos, descripción, beneficios y tabla de variantes) y un libro Excel (`.xlsx`) de 2 hojas: hoja unificada `Catalogo` (donde cada producto tiene su fila `MASTER` seguida inmediatamente de una fila `VARIANTE` por cada tamaño/opción debajo, para comparar y editar precios, SKUs, beneficios, fotos y personalización lado a lado) y hoja `Guia_IA`, junto con un prompt sugerido para análisis/optimización masiva con IA.
    - **Importación Masiva con Vista Previa (Diff) y Autorización Estricta:** Permite cargar archivos `.md`, `.xlsx`, `.xls`, `.csv` (soportando tanto la hoja unificada `Catalogo` con `nivel_fila = MASTER | VARIANTE` como el formato heredado de 2 hojas `Productos` + `Variantes`) o pegar Markdown directo desde la IA, calcular diferencias campo por campo (`Antes → Después`) antes de guardar, seleccionar qué productos aplicar y ejecutar `actualizarProductosMasivoAction` verificando rol operador/admin del negocio y preservando atributos no editados.
22. **Canales de Visibilidad Omnicanal de Productos Master (`canales_visibilidad`):**
    - **Definición de Canales Oficiales:** Cada producto master (`com_producto`) define en qué puntos de contacto, aplicaciones y canales de atención es visible y comercializable:
      1. `ECOMMERCE_WEB`: Portal web y tienda online del negocio (Tinkay, Tranqi, FastFix, Margaritas).
      2. `APP_CLIENTES`: Aplicaciones móviles nativas para clientes (iOS / Android / Capacitor).
      3. `CHATBOT_WEB`: Asistente conversacional ARIA embebido en la plataforma web.
      4. `CHATBOT_APP`: Asistente conversacional dentro de la App móvil de clientes.
      5. `CHATBOT_WHATSAPP`: Chatbots y agentes de mensajería externa (WhatsApp Business Cloud API vía YCloud / n8n).
      6. `OTROS_API`: Servidores agénticos MCP (Model Context Protocol), APIs B2B y socios comerciales.
    - **Política de Cobertura por Defecto:** Todo producto nuevo y existente tiene activos los 6 canales por defecto (`CANALES_POR_DEFECTO`).
    - **Persistencia en JSONB:** Se almacena en la columna estructurada `pro_detalle_producto.canales_visibilidad` dentro del esquema `comun_comercio`, garantizando compatibilidad y extensibilidad sin migraciones destructivas.
    - **Filtrado y Exposición en Consola, Vitrinas y Servidor MCP:**
      - La consola de gestión (`CatalogoProductosComercio.tsx`) permite filtrar por canal activo, conmutar a modo *"Ver Todos (Activar/Desactivar)"* para activar rápidamente productos inactivos en ese canal, y ofrece un **Check / Switch interactivo directo** en la cabecera de cada tarjeta para activar o desactivar la visibilidad en el canal seleccionado con 1 solo clic.
      - En modo Administrador, los badges de canales al pie de cada tarjeta son botones interactivos que permiten conmutar la visibilidad de cualquier canal de forma directa.
      - Los formularios de creación (`ModalCrearProducto.tsx`) y edición master (`ModalEditarProducto.tsx`) proveen selectores interactivos multiselección conmutables.
      - **Control de Calidad Visual (Imagen Obligatoria para Web y App):** Para que un producto sea visible y seleccionable en los canales `ECOMMERCE_WEB` y `APP_CLIENTES`, es mandatorio que cuente con al menos una imagen configurada (en la portada del producto, álbum/galería o en una de sus variantes activas). Si un producto no tiene imágenes, la UI bloquea la activación de dichos canales mostrando una advertencia (`📷 Foto req.`), y las consultas públicas/RPC (`com_fn_obtener_catalogo_productos`) lo excluyen automáticamente para preservar la estética y calidad del portal web y la app móvil.
      - Las consultas de servidor (`obtenerCatalogoProductosAction`) y los endpoints MCP (`consultar_catalogo`, `detalle_producto` en `@eco/agentes-ia`) aceptan el parámetro opcional `canal` para retornar únicamente los productos autorizados para dicho medio.
23. **Motor Geoespacial Híbrido de Zonas de Cobertura, Envío Gratis y Tarifación por Kilómetro Vial (`com_logistica_negocio`, `com_zona_cobertura` y widget `configuracion_logistica`):**
    - **Consola Administrativa Común (`/panel/logistica`, widget `configuracion_logistica`):** Pre-configurada por defecto para `ADMINISTRADOR` y `SUPERADMIN` en `panel_configuracion` e integrada como pestaña nativa en `ConsolaConfiguracionUnificada` (`@eco/configuracion-negocio`) consumiendo `FormularioLogisticaCobertura` (`@eco/comercio`).
    - **Modelo Híbrido de Cobertura (Polígonos + Kilómetro Vial):**
      1. **Sector de Envío Gratis por Defecto:** Configurable por negocio (por defecto `Centro-Norte de Quito` en Tinkay), propagado automáticamente al selector de cobertura de `ModalEditarProducto.tsx`.
      2. **Zonas Poligonales Editables en Mapa (Leaflet + OpenStreetMap):** Polígonos geográficos en Pichincha con modo de cobro conmutable por zona (`GRATIS`, `TARIFA_FIJA` —ej. Cumbayá `$3.50`, Tumbaco `$6.00`, Valle de los Chillos `$6.00`— o `POR_KM`), editor visual de vértices sobre el mapa y simulador GPS en vivo.
      3. **Fórmula Vial Fuera de Zona Fija (OSRM + Respaldo Topográfico Haversine × `1.32`):** Mide los kilómetros reales de conducción desde el taller/sede de origen, multiplica por `tarifa_por_km` (`$0.50/km`), descuenta el subsidio base absorbido configurable (`-$3.00 USD` cuando el producto incluye envío base) y garantiza un mínimo extra configurable (`$1.00 USD`): `Máx(recargo_minimo_extra, (distancia_vial_km × tarifa_por_km) − subsidio_base_usd)`.
      4. **Privacidad Comercial de la Fórmula y Variable `mostrarKilometrosCliente`:** La fórmula interna (`$/km`, subsidio base y mínimo extra) **nunca es visible para el cliente** en Web Chat, Carrito, Checkout ni respuestas MCP/WhatsApp. El administrador controla desde `/panel/logistica` el parámetro booleano `mostrarKilometrosCliente` (por defecto `true`) para decidir si el cliente visualiza o no la distancia en kilómetros junto al valor final del envío.
      5. **Persistencia en el Pedido de Tienda y Bandeja Operativa (`pedidos_tienda`, `/panel/pedidos`):** Al confirmar un pedido en tienda (`registrarPedidoTiendaAction` / RPC `com_fn_registrar_pedido_tienda`), el desglose completo de cálculo logístico interno (`formula_calculo_interno`, distancia vial, zona, enlace GPS, destinatario y dedicatorias) queda persistido en `comun_comercio.com_proforma`, `com_proforma_item` y `com_despacho_asignacion`, y se audita en `BandejaPedidosTienda.tsx` (`/panel/pedidos`, pre-asignado por defecto a `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN`).
    - **Captura Omnicanal Reutilizable (`SelectorUbicacionEntrega` + MCP `cotizar_envio_domicilio`):**
      - Acepta enlaces de **Google Maps** (incluyendo links cortos `maps.app.goo.gl/...` resueltos en servidor priorizando el pin exacto `!3d!4d`), **Apple Maps**, **Waze**, búsqueda de calles/sectores en Pichincha (Nominatim) y selección interactiva en mapa, además de **Retiro Gratis en Tienda**.
      - Conectado de punta a punta en el Carrito/Checkout web, en el Chat Web flotante y expuesto en `@eco/agentes-ia` mediante la herramienta MCP `cotizar_envio_domicilio` (`/api/mcp/catalogo`) para reutilización directa desde **WhatsApp (YCloud)** y **ARIA**.
23. **Biblioteca y Galería Multimedia por Negocio (*Media Library & Storage Manager*):**
    - **Aislamiento Multi-Tenant en Storage:** Cada negocio (`tranqi`, `tinkay`, `fastfix`, `margaritas`) posee su propio árbol de directorios de almacenamiento en Supabase Storage dentro del bucket público `catalogo` (`{negocio}/portadas/`, `{negocio}/variantes/`, `{negocio}/galeria/`, `{negocio}/general/`).
    - **Modal de Gestión y Biblioteca de Medios (`ModalGaleriaMedios.tsx`):**
      - *Exploración Visual y Búsqueda:* Cuadrícula de fotos con búsqueda reactiva en tiempo real por nombre de archivo y filtro por carpeta de destino.
      - *Carga Rápida y Drag & Drop:* Permite arrastrar y soltar múltiples imágenes locales o examinar archivos desde el disco duro del equipo, con barra de progreso por archivo, validación estricta de hasta 5 MB por imagen (con advertencia reactiva en pantalla), optimización/compresión en el cliente y validación de tipos MIME (`JPG`, `PNG`, `WEBP`, `GIF`, `AVIF`, `SVG`).
      - *Selección Asistida:* Con 1 clic, asigna la URL pública de alta resolución a la Portada Master, Portada de Variante o Galería Adicional del producto en edición o creación.
      - *Eliminación Segura con Confirmación:* Modal de advertencia para purgar fotos obsoletas de la nube (`eliminarImagenGaleriaAction`), manteniendo la integridad referencial.
    - **Acceso Directo:** Disponible permanentemente desde la barra superior de la consola de catálogo (`ConsolaGestionCatalogo.tsx`) y como selector directo en los modales de producto.
24. **Desacoplamiento de Transacciones Históricas y Borrado Físico Definitivo (*Snapshot Pattern & Hard Delete*):**
    - **Inmutabilidad Tributaria y Financiera:** Todas las órdenes (`com_orden_item`), cobros (`com_transaccion_pago`), comprobantes electrónicos SRI (`fac_factura_item`) y bitácoras de auditoría capturan y congelan una instantánea (*snapshot*) completa del producto/variante (nombre comercial, base imponible, tarifa de IVA, descripción y SKU) en el instante exacto de la venta.
    - **Autonomía del Catálogo y Borrado Físico Definitivo:** Las modificaciones posteriores de precio, características o la **eliminación física definitiva** (`DELETE FROM comun_comercio.com_producto`) de un producto no distorsionan ni invalidan los registros contables históricos.
    - **Cascada y Purga Limpia:** Al eliminar un producto desde la consola, la base de datos elimina en cascada sus variantes (`com_variante`), categorías asignadas (`com_producto_categoria`), personalizaciones y recursos asociados (`ON DELETE CASCADE`), y el sistema purga inmediatamente los estados y cachés en memoria sin dejar registros residuales (*tombstones*).
25. **Gestión de Insignia 'Destacado' y Exposición en Portadas / Landing (`pro_destacado`):**
    - **Asignación Rápida y en Modales:**
      - La consola de catálogo (`CatalogoProductosComercio.tsx`) provee un botón interactivo directo en la cabecera de la tarjeta para alternar la condición de *Destacado* (`alternarDestacadoProductoAction`) con actualización optimista inmediata en UI y persistencia en Supabase.
      - Los formularios de creación (`ModalCrearProducto.tsx`) y edición master (`ModalEditarProducto.tsx`) incluyen el switch interactivo `⭐ Insignia Destacado: SÍ / ☆ Destacado: NO` junto a la disponibilidad y temporalidad estacional.
    - **Exposición Dinámica en la Sección de Planes (Landing Web Tranqi):**
      - La sección `#planes` de la landing page (`apps/tranqi-web/app/page.tsx` y endpoint público `/api/planes-publicos`) consulta y expone los 2 planes clave: el primer plan destacado del grupo *Planes Familiares* y el primer destacado del grupo *Planes Corporativos*.
      - Se presentan limpiamente sin imágenes, con su breve descripción y el rótulo estandarizado `Planes desde $XX` (calculando automáticamente el valor más bajo de sus variantes activas configuradas).

26. **Gestión, Taxonomía y Eliminación Segura de Categorías con Control de Integridad (`ModalCrearCategoria.tsx` & `com_fn_eliminar_categoria_catalogo`):**
    - **Pestaña Dual en Diálogo de Categorías:** El modal de categorías integra navegación entre creación (`+ Nueva Categoría / Colección`) y administración (`Administrar Categorías`), accesible tanto desde la barra de herramientas del catálogo (`CatalogoProductosComercio.tsx`) como desde los selectores de producto (`ModalCrearProducto.tsx`, `ModalEditarProducto.tsx`).
    - **Control Estricto de Integridad Referencial (Anti-Orfandad):** Antes de eliminar cualquier categoría, el sistema ejecuta una verificación transaccional en la base de datos (RPC `com_fn_eliminar_categoria_catalogo` y `com_fn_obtener_categorias_con_uso`):
      - Si la categoría está asignada como **categoría principal** a 1 o más productos activos (`pro_categoria_principal_id` o `pct_es_principal = true` sin otra categoría asignada), **la eliminación se bloquea estrictamente** (`en_uso: true`). La UI muestra un badge informativo con candado (`🔒 En uso por X productos`) junto con los nombres de los productos asociados y desactiva el botón de eliminación explicando al usuario que debe reasignar o retirar los productos primero.
      - Si la categoría no está asignada como categoría principal a ningún producto activo (`conteo = 0`), el botón de eliminación se habilita en rojo (`Sin productos (Disponible para eliminar)`). Al confirmarse la baja, la RPC desvincula limpiamente cualquier etiqueta secundaria residual en `com_producto_categoria` y efectúa la baja segura de la categoría.
      - **Sincronización Total Consulta-Eliminación:** Tanto la consulta de categorías con uso (`com_fn_obtener_categorias_con_uso`) como la RPC de baja (`com_fn_eliminar_categoria_catalogo`) aplican idéntica regla de conteo e integridad, garantizando coherencia absoluta entre el estado visual del control y la ejecución transaccional.
    - **Actualización Reactiva de Selectores:** Al eliminar exitosamente una categoría, los componentes locales y de formulario purgan inmediatamente la opción sin requerir recargar la página; si el producto que se estaba creando o editando tenía seleccionada dicha categoría, el selector se conmuta automáticamente a la primera categoría disponible.
27. **Sets / Combos Configurables y Escalas de Descuento por Cantidad / Volumen (`com_combo_componente`, `combosVolumen.ts`, `EditorComboYVolumen.tsx`):**
    - **Escalas de Descuento por Volumen en Variantes (`var_detalle_variante.escalas_volumen`):**
      - Toda variante (`com_variante`, tanto en producto simple como multivariante `S / M / L / XL`) admite tramos de descuento automático por cantidad (`min_cantidad >= 2`) bajo 3 modalidades: `PRECIO_FIJO` (ej. de `$70.00` baja a `$60.00 c/u` llevando `2+`), `PORCENTAJE` (ej. `-10% OFF`) o `MONTO_DESCUENTO` (ej. `-$10.00 c/u`).
      - El motor financiero compartido (`calcularPrecioPorVolumen` en `@eco/comercio`) recalcula automáticamente la **base imponible unitaria sin IVA** para cuadrar al centavo con la facturación electrónica SRI (`PLT-006`).
    - **Sets / Combos Compuestos de Productos Individuales (`comun_comercio.com_combo_componente` y `pro_detalle_producto.combo_componentes`):**
      - Permite publicar un Set/Paquete completo con su propia fotografía escénica y PVP preferencial cerrado (ej. *Set de Bienvenida*: `1 × Aro Floral ($150)` + `2 × Cartel Bienvenida/Menú ($70 c/u = $140)` -> Suma individual `$290`, Precio Set Completo `$260`, mostrando insignia `🎁 SET -10% OFF`).
      - Los productos que integran el Set permanecen publicados como productos individuales en el catálogo (incluyendo sus propias variaciones `S / M / L / XL` y escalas por volumen).
      - **Doble Modo de Compra en E-Commerce (`Set Completo` vs `Personalizar`):**
        1. **`Set Completo`:** Aplica el precio paquete cerrado configurado por el administrador (`$260.00`), exhibiendo el ahorro porcentual frente a la suma individual en vivo.
        2. **`Personalizar`:** El cliente puede cambiar la presentación/tamaño (`S / M / L / XL`) y ajustar la cantidad (`0, 1, 2, 3...`) de cada elemento del Set. Al modificar cantidades o variantes, el total suma estrictamente los costos reales de los elementos seleccionados aplicando las escalas de descuento por volumen de cada pieza; si la selección coincide exactamente con la composición base del Set y el precio paquete es menor, el sistema protege automáticamente al comprador aplicando la tarifa preferencial del Set.
28. **Enlaces Directos Omnicanal (Deep Links) a Categorías y Productos para WhatsApp y Chat Web (`enlacesTienda.ts`, `obtener_enlaces_tienda` en MCP):**
    - **Rutas Limpias y Parámetros Compatibles:** Toda tienda e-commerce del ecosistema expone URLs canónicas dedicadas tanto por ruta limpia (`/categoria/{slug}` y `/producto/{slug}?variante={sku}`) como por parámetros de consulta (`/?categoria=...`, `/?producto=...`, `/?variante=...`). Las rutas limpias garantizan que WhatsApp, Instagram y Telegram generen tarjetas de vista previa OpenGraph independientes (`og:title`, `og:description`, `og:image` con la foto real y precio del producto o portada de la categoría) sin colapsar al caché de la página principal.
    - **Generador y Analizador Compartido (`@eco/comercio` → `enlacesTienda.ts`):** Utilitario puro libre de `next/*` (`construirEnlaceCategoriaTienda`, `construirEnlaceProductoTienda`, `interpretarEnlaceTienda`) reutilizable en vitrinas públicas, backoffice administrativo y apps nativas.
    - **Exposición Nativa en MCP para ARIA (`@eco/agentes-ia` → `mcp-catalogo.ts`):** Las herramientas `consultar_catalogo` y `detalle_producto` incluyen automáticamente `url_tienda_producto`, `url_tienda_categoria` y `url_tienda_variante`, además de la herramienta dedicada `obtener_enlaces_tienda` para resolver enlaces directos bajo demanda en WhatsApp (YCloud) y Chat Web.
    - **Copiado en 1 Clic para Asesores Humanos:** Botones rápidos `Link Tienda` / `Copiar link` disponibles tanto en la vitrina pública (barra de categorías, tarjeta de producto y modal de detalle) como en la consola administrativa (`/panel/catalogo-productos` y gestor de categorías).
29. **Catálogo Administrable de Tipos de Oferta Comercial y Modalidad de Renta de Mobiliario (`com_tipo_oferta`, `ModalGestionTiposOferta.tsx`):**
    - **Administración Completa desde Consola y Modales (`+ Nueva` / `⚙ Gestionar`):** Junto al selector *Tipo de Oferta Comercial* (en creación/edición de productos y barra superior de `/panel/catalogo-productos`), el administrador puede crear nuevos tipos de oferta, editar nombres/etiquetas y eliminar los que no estén en uso (`com_fn_obtener_tipos_oferta_con_uso`, `com_fn_guardar_tipo_oferta`, `com_fn_eliminar_tipo_oferta`). Si 1 o más productos activos usan ese tipo, la baja se bloquea estrictamente mostrando el conteo y ejemplos.
    - **Modalidad Oficial `RENTA` ("Renta de Mobiliario / Alquiler para Eventos"):** Pre-cargada por defecto para floristerías y eventos (pedestales, backings, arcos, bases) y mantenimiento, con configuración de condiciones de alquiler en `pro_detalle_producto.renta_config` (`periodo` ej. *Por evento (24h)*, `deposito_garantia_usd`, `incluye_retiro` y `nota_condiciones`).
    - **Visibilidad Clara al Comprador y Agentes IA:** En vitrina pública, ficha modal, carrito y respuestas MCP de ARIA (`es_renta`, `condiciones_renta`), el producto exhibe claramente el distintivo `🪑 EN RENTA` junto con el periodo incluido y la coordinación de entrega/retiro posterior al evento.
30. **Proformas de Eventos en Autoservicio, Versionado Colaborativo de Asesor + Envío de Doble PDF por Correo y Pasarela Multiempresa PLUX (`com_proforma`, `pdf-proforma.ts`, `plux.ts`, `BotonPagoPlux.tsx`):**
    - **Emisión en Autoservicio (`V1 · Original`) con WhatsApp Opcional y Experiencia para No Registrados:** El comprador arma su proforma formal numerada por negocio (`{PREFIJO}-PRF-xxxx`, ej. `TNK-PRF-0001`), capturando datos del evento, correo electrónico y ubicación geoespacial. El **número de WhatsApp es opcional**: si el usuario escribe un número, se marca automáticamente la casilla de consentimiento LOPDP; en caso contrario, el PDF se envía a su correo electrónico. Si el usuario **no está registrado** en el negocio, en `/proforma/{token}` se destaca la descarga directa del archivo PDF (`Descargar Proforma`) junto al botón de contacto directo vía WhatsApp con la tienda (`+593 99 292 2343`). Si el cliente **está registrado y/o entrega su número de WhatsApp**, se emite automáticamente una notificación multicanal (`IN_APP`, `PUSH`, `EMAIL`) a todos los vendedores (`VENDEDOR` / `VENTAS` / `ASESOR`), operadores (`OPERADOR`) y administradores (`ADMINISTRADOR` / `SUPERADMIN`) del negocio indicando que el usuario generó una proforma de evento.
    - **Actualización por Asesor de Ventas con Almacenamiento Multi-Variación (`V2`, `V3`, ...):** Tras una llamada o asesoría comercial, el operador/asesor edita ítems, cantidades, descuentos o condiciones desde `BandejaPedidosTienda.tsx` (`ModalEditarVariacionProforma.tsx`). Cada actualización se almacena como una **nueva variación independiente** vinculada por `grupo_proforma_id` (`{PREFIJO}-PRF-xxxx-V2`), preservando intacta la `V1` original.
    - **Correo Automático con Doble Adjunto PDF (`Original` + `Actualizada`):** Al emitir una nueva variación desde asesoría, `@eco/comercio/pdf-proforma` genera en servidor (`pdf-lib`) y despacha vía `@eco/notificaciones/enviar-correo` (con soporte `encoding: "base64"` en la Edge Function `enviar-correo`) **ambos documentos PDF adjuntos**: `Proforma_Original_{CODIGO}.pdf` y `Proforma_Actualizada_{CODIGO-Vn}.pdf`, junto con tabla comparativa y enlaces directos.
    - **Elección de Variación, Eliminación Pre-Pago y Bloqueo Post-Orden:** Desde `/proforma/{token}` o `/panel`, el cliente compara todas las variaciones, descarga el PDF de cualquiera de ellas (`/api/proforma/[token]/pdf`), elige cuál variación pagar (**Reserva 70%** o **Pago Total 100%** con PLUX o Transferencia Bancaria) y puede **eliminar variaciones no aceptadas o eliminar todas** (`com_fn_eliminar_proformas_cliente`: modos `UNA`, `OTRAS`, `TODAS`) **únicamente antes de confirmar el pedido o acreditar un pago**. Al confirmarse pago u orden sobre una variación, la eliminación queda bloqueada en todo el grupo y las variaciones hermanas pendientes pasan a `NO_ACEPTADA`.
    - **Pasarela Multiempresa PLUX Aislada por Negocio (`com_pasarela_configuracion`):** Cada empresa (`tranqi`, `tinkay`, `fastfix`, `margaritas`) mantiene su propia fila `PLUX` con credenciales en Vault, `nombre_comercio` propio, prefijo transaccional (`TRQ-PLX-...`, `TNK-PLX-...`) y webhook parametrizado (`plux-webhook?negocio={negocio}`), administrable desde el widget pre-configurado `pasarela_payphone` (`/panel/pasarelas`).
31. **Compra Directa en Floristería, Umbral Configurable de Pago Rápido sin Datos (`< $50`), Reglas de Retiro en Tienda vs. Domicilio y Transferencia Bancaria + Código QR DeUna con Comprobante Obligatorio (`configuracion-tienda-checkout.ts`, `acciones-tienda-checkout.ts`, `ModalCheckoutTinkay.tsx`):**
    - **Doble Acción en Productos de Floristería (Excluyendo Eventos):** En todos los productos que **no** pertenecen a Eventos (`!esProductoEvento`), tanto las tarjetas de vitrina (`TarjetaProductoConCarrusel.tsx`) como el modal de detalle (`ModalDetalleProducto.tsx`) ofrecen dos acciones directas: **Agregar al Carrito** (`Carrito` / `Agregar Carrito`) o **Pagar Directamente** (`Pagar` / `Pagar Directo`), abriendo de inmediato `ModalCheckoutTinkay` con selector integrado de **Envío a Domicilio** vs. **Retiro en Tienda ($0.00)**.
    - **Parámetro Configurable `montoMaximoPagoSinDatosUsd` (Por defecto `$50.00 USD`):** Si el total a pagar es menor a dicho parámetro (`< $50.00`), el cliente puede completar el pago **sin ingresar datos de facturación** (`nombre`, `identificación`, `correo`), procesándose por defecto como SRI **Consumidor Final** (`9999999999999`), con opción voluntaria si desea factura nominativa.
    - **Regla de Coordinación WhatsApp vs. Retiro en Tienda:**
      - Si el usuario **no está registrado** en el negocio y elige **envío a domicilio**, el sistema exige obligatoriamente su **número de WhatsApp**, indicando explícitamente que es requerido para contactarlo y coordinar la entrega de su pedido.
      - Si el cliente elige **Retiro en la Tienda**, **ninguna información de entrega ni WhatsApp es requerida** (y si el monto es `< $50`, cero campos personales son obligatorios).
    - **Transferencia Bancaria + Código QR DeUna + Carga de Comprobante y WhatsApp Configurable (`whatsappTienda`):**
      - El checkout exhibe los datos configurables del titular y cuentas bancarias (preconfigurados en Tinkay: *Kleber Toapanta*, Cédula `1714898226`, `tinkay.uio@gmail.com`, *Banco Pichincha* Ahorros `2211739080`, *Produbanco* Ahorros `12054049119` y el **Código QR DeUna** `/img/qr-deuna-tinkay.png`).
      - Advierte explícitamente que **el envío se procesará luego de verificar la acreditación del pago**, exige subir el **comprobante de pago** (`imagen` o `PDF`, almacenado en Storage `{negocio}/comprobantes-transferencia/...` y visible para operadores en `BandejaPedidosTienda.tsx`) y habilita un botón directo para escribir y adjuntar el comprobante al **WhatsApp oficial configurable de la tienda** (`+593 99 292 2343`, administrable en `/panel/pasarelas` y `/panel/configuracion`).

**Implementación técnica:** ver [`especificacion-tecnica.md`](especificacion-tecnica.md) §7 (`comun_comercio`).

---

## PLT-010 — Integración Omnicanal (WhatsApp Business YCloud, ARIA y Consola Humana HITL)

**Responsables:** Kleber Toapanta / Jesus Navarrete  

### Descripción
Ecosistema integral de atención conversacional y distribución comercial omnicanal. Conecta el catálogo unificado (`PLT-009`) y los agentes conversacionales de ARIA (`PLT-004`) con **WhatsApp Business Cloud API** (mediante el proveedor oficial **YCloud**), integrando una **Consola de Supervisión Humana (*Human-in-the-Loop* - HITL)** para asistencia en vivo, toma de control por operadores humanos y atribución de comisiones de venta.

### Reglas de Negocio
1. **Conector Oficial WhatsApp Cloud API vía YCloud:**
   - Cada negocio del ecosistema puede asociar su línea oficial de WhatsApp Business configurando sus credenciales de YCloud (`YCLOUD_API_KEY`, webhook URL) en `comun_seguridad.cfg_negocio`.
   - El webhook entrante `/api/webhooks/ycloud` valida obligatoriamente la firma de seguridad `X-YCloud-Signature` antes de procesar cualquier evento.
2. **Persistencia Unificada y Modelo de Chats (`comun_agentes`):**
   - Toda conversación multicanal se persiste en `comun_agentes.agc_conversacion` y `comun_agentes.agc_mensaje`.
   - El identificador `cnv_id` (UUID) se comparte con ARIA como `conversation_id`, asegurando trazabilidad exacta entre la memoria del modelo y la vista del operador.
   - Las tablas implementan **Supabase Realtime** para actualización instantánea en la consola de operadores sin recargas ni polling.
3. **Máquina de Estados de Atención y Despacho:**
   - **`BOT_ACTIVO`:** ARIA atiende de forma autónoma. Razona con sus prompts de negocio y herramientas MCP (ej. consulta de catálogo, generación de cotizaciones, enlaces a fotos).
   - **`ESCALADO_HUMANO`:** Se activa si ARIA detecta que no puede resolver la duda, el cliente solicita un asesor humano, o hay un reclamo/pedido especial. Se emite notificación prioritaria sonora y visual a la consola de operadores.
   - **`EN_ATENCION_ASESORA`:** Un operador humano tomó el control. El bot ARIA se silencia inmediatamente para ese hilo. El operador responde directamente a WhatsApp desde la consola web mediante YCloud API.
   - **`CERRADO`:** Conversación finalizada o venta concretada.
4. **Consola de Supervisión Humana (*Human-in-the-Loop* - HITL) en Widgets (`PLT-011`):**
   - Construida bajo el patrón unificado de widgets (`consola_chat` / `atencion_whatsapp`).
   - Dispone de 3 paneles:
     - **Bandeja de Entrada:** Filtros rápidos (*Requiere Atención / Escalados*, *Mis Chats*, *Bot Activo*, *Cerrados*), badges de no leídos y tiempo de espera.
     - **Visor de Conversación en Vivo:** Historial cronológico diferenciando burbujas del cliente, del bot ARIA y del operador humano; botones de acción rápida **[ Tomar Control ]** y **[ Reactivar Bot ]**; input para despacho de mensajes a WhatsApp; selector de respuestas rápidas (plantillas).
     - **Ficha de Pedido y Operador:** Panel lateral con datos del contacto, asignación de asesora para comisiones netas, generación directa de link de pago (`/LinkPago` → `/pagar/[token]` vía PLUX o Transferencia/DeUna) y pase a operaciones/taller.
   - **Comandos Rápidos de Cobro Integrados (`/LinkPago` y `/DatosPago`):**
     - **`/LinkPago` (y botón `Link Pago` en `+ Opciones` / `Campos de Venta`):** Permite generar enlaces seguros de cobro (`/pagar/[token]`) respaldados transaccionalmente en `comun_comercio.com_proforma` vía `com_fn_crear_link_pago_chat`, prellenando automáticamente el valor desde los campos de venta del chat (o argumento inline `/LinkPago 45.50`) de forma 100% editable, enviando el link al cliente por Chat Web o WhatsApp YCloud, actualizando el estado de cobro a `PAGO_SOLICITADO` y respetando el interruptor maestro de tarjeta de crédito (`PLT-006`).
     - **`/DatosPago` (y botón `Datos Pago` en `+ Opciones`):** Inserta los medios de pago vigentes del negocio desde `cfg_negocio.cfg_detalle_configuracion.tienda_checkout`: enlace directo **DeUna** (`linkDeuna`), imagen QR DeUna opcional, cuentas bancarias con titular/cédula/correo y la invitación para solicitar pago con tarjeta de crédito/débito (solo cuando `tarjetaCreditoHabilitada` está activo).
     - **Detección Contextual de Solicitud de Tarjeta:** Cuando el cliente responde solicitando pago con tarjeta o enlace de pago (discriminando referencias a tarjetas de dedicatoria floral), la consola presenta un acceso directo de 1 clic (`Generar Link`) para abrir `/LinkPago` prellenado con el monto del chat.
5. **Feed Automatizado para Meta Commerce Manager:**
   - Cada negocio expone un feed estructurado (XML/JSON) que Meta consulta periódicamente para sincronizar el catálogo de productos con WhatsApp Business, Facebook e Instagram.
6. **Botón "Comprar por WhatsApp":**
   - En las tiendas web del ecosistema, el botón genera un enlace profundo con texto estructurado (producto, SKU, PVP en dólares, extras y dirección), enrutándolo al agente ARIA o a la asesora con el tag correspondiente.
7. **Redirección Inversa desde WhatsApp y Chat Web hacia Categorías y Productos en Tienda (*Storefront Deep Linking*):**
   - Tanto el agente conversacional ARIA (vía herramientas MCP `consultar_catalogo`, `detalle_producto` y `obtener_enlaces_tienda`) como las asesoras humanas disponen de enlaces directos limpios hacia cualquier categoría (`/categoria/{slug}`) o producto/variante (`/producto/{slug}?variante={sku}`).
   - En **WhatsApp**, cada enlace despliega previsualización rica OpenGraph con fotografía real y precio en USD, llevando al cliente directamente a la colección filtrada o abriendo automáticamente la ficha interactiva del producto listo para agregar al carrito.
   - En **Chat Web**, los enlaces compartidos por el agente se interceptan en cliente para navegar instantáneamente a la categoría o abrir el modal del producto sin recargar la página.
8. **Paridad y Reemplazo Integral de ManyChat en el Portal Unificado (`ConsolaVentasOmnicanal`, `/panel/conversaciones`):**
   - **Trazabilidad Estricta de IA (ARIA) vs. Intervenciones Humanas:** Cada mensaje en `comun_agentes.agc_mensaje` persiste `msg_origen` (`CLIENTE`, `BOT_ARIA`, `ASESORA_HUMANA`, `FLUJO_AUTOMATICO`, `SISTEMA`), `msg_autor_usuario_id` (vendedor autenticado) y contadores separados por hilo (`cnv_mensajes_ia_conteo` vs. `cnv_mensajes_humano_conteo`), con indicadores KPI en tiempo real del porcentaje de automatización IA vs. cierre humano.
   - **Control Bidireccional en Vivo sobre el Chat Web (`ChatAriaFlotante` ↔ `ConsolaVentasOmnicanal`):** Al pulsar **Tomar Control** o enviar un mensaje como vendedor humano, el hilo pasa a `EN_ATENCION_ASESORA`, silenciando automáticamente a ARIA en `/api/chat` y entregando las respuestas del vendedor en tiempo real en la ventana flotante del comprador en tienda; al pulsar **Reactivar IA**, ARIA retoma el hilo (`BOT_ACTIVO`).
   - **Etiquetas Personalizables, Mensajes Predeterminados (`/atajos`), Notas Internas y Recordatorios:** Tablas dedicadas con RLS y auditoría (`agc_etiqueta`, `agc_conversacion_etiqueta`, `com_cliente_etiqueta`, `agc_respuesta_rapida`, `agc_flujo_automatizacion`), pre-sembradas por negocio con etiquetas operativas (*Seguimiento*, *Pagado*, *Hoy*, *Evento*, *SUR*, *Condolencias*, *VIP*) y plantillas rápidas con interpolación de variables (`{{nombre}}`, `{{asesor}}`).
   - **Integración 360° de Usuarios Registrados, Invitados y Compras Web:** La consola cruza automáticamente conversaciones con el directorio de **Usuarios Registrados en la Web** (`seg_membresia` / `seg_usuario`), **Compradores No Registrados / Invitados** (`com_cliente` / `USUARIO_NO_AUTORIZADO`) y **Compras / Proformas Web** (`com_proforma`), permitiendo abrir seguimiento comercial desde cualquier compra o usuario con 1 clic.
   - **Conectores Externos Planificados sin Intermediarios SaaS:** Fase 2 integra **WhatsApp Business Cloud API vía YCloud** + ejecutor de flujos (`agc_flujo_automatizacion`); Fase 3 integra **Instagram (DMs, Historias, Comentario-a-DM)** y **Facebook Messenger** directo contra **Meta Graph API v21.0** (respetando ventana 24h + tag `HUMAN_AGENT` de 7 días); Fase 4 integra **TikTok** en 3 niveles (UTM Attribution, TikTok Lead Generation Webhook API y TikTok Business Messaging API).
9. **Multi-Línea WhatsApp Business (Coexistencia SMB), Directorio Consolidado de Contactos (Join/Merge) y Privacidad Estricta (`directorio_contactos`, `/panel/contactos`):**
   - **Múltiples Teléfonos WhatsApp por Negocio (`comun_agentes.agc_linea_whatsapp`):** Cada negocio puede conectar múltiples líneas WhatsApp Business en coexistencia (ej. *Ventas*, *Dueño*, *Administradora*, *Operador*) compartiendo la cuenta YCloud o con credenciales propias en Vault. Cada línea configura de forma independiente:
     - **Modo por defecto para desconocidos (`lwa_ia_desconocidos_activa`):** Automática (`BOT_ACTIVO`) o Manual (`EN_ATENCION_ASESORA`) por teléfono (ej. Ventas en Automática por defecto con modo Manual bajo demanda; Dueño en Manual por defecto con activación automática/individual para clientes).
     - **Modo por defecto para clientes conocidos (`lwa_ia_clientes_activa`):** Automática o Manual según política de la línea, con override individual por contacto o por chat.
     - **Política de contactos personales (`lwa_politica_personales`):** Por defecto **`IGNORAR_TOTAL`** (ni mensajes entrantes ni ecos móviles `whatsapp.smb.message.echoes` se guardan en la app; permanecen exclusivamente en el celular). Opcionalmente soporta `OCULTO_ADMIN` o `SOLO_TITULAR`.
     - **Visibilidad de chats comerciales de la línea (`lwa_visibilidad_clientes`):** `EQUIPO_VENTAS`, `SOLO_ADMIN` o `SOLO_TITULAR`.
     - **Despacho por la misma línea y Anti-Bucle Interno:** Toda respuesta humana o de ARIA se despacha obligatoriamente desde el número `lwa_numero_e164` por donde entró la conversación, y todos los teléfonos del propio equipo quedan excluidos de auto-respuesta IA.
   - **Herramienta de Extracción, Join/Merge y Depuración de Contactos (`directorio_contactos`):** Widget compartido con `@eco/datagrid` pre-configurado para `SUPERADMIN`, `ADMINISTRADOR`, `OPERADOR` y `VENTAS` (con aislamiento estricto por propietario y rol). Permite:
     - Extraer e importar múltiples fuentes simultáneamente: archivos `.vcf` (vCard iPhone/Android), `.csv`/`.xlsx` (Google Contacts/Excel), pegado rápido, **Contact Picker API** en Android Chrome y cruce directo con CRM (`com_cliente`, `com_proforma`, `seg_usuario`, `agc_conversacion`).
     - Normalizar teléfonos a `E.164` (`+593...`), ejecutar **Join/Merge** resolviendo conflictos de nombre y preservando trazabilidad por propietario/línea en `comun_agentes.agc_contacto_fuente`.
     - Auto-clasificación *fail-safe* por reglas configurables: detecta `CLIENTE` (patrones como `cliente`, `cli`, `pedido`, `boda`, `evento` o historial de compra), `PROVEEDOR`/`EQUIPO_INTERNO`, y marca por defecto el resto de agendas personales como **`PERSONAL`** (`SIEMPRE_MANUAL` + `IGNORAR_TOTAL`).
   - **Blindaje de Privacidad en 4 Capas:** Los chats marcados como `SOLO_ADMIN` o `SOLO_TITULAR` y los contactos `PERSONAL` se filtran obligatoriamente en **PostgreSQL RLS**, **RPCs de bandeja/mensajes**, **canal Realtime separado** y **Web Push/Campana**. En `ConsolaVentasOmnicanal` existen acciones rápidas de 1 clic (`🔒 Marcar Personal` y `💼 Pasar a Ventas`).

10. **Depurador 2D de Agenda y Sincronización Directa con Google Contacts (People API OAuth 2.0 + Vault):**
    - **Depuración 2D Multi-Fuente (`depurador-agenda.ts`):** Permite depurar agendas completas fusionando duplicados tanto por **teléfono compartido** como por **persona/nombre normalizado** (combinando múltiples teléfonos `TEL 1..4`, correos, empresa `ORG`, cargo `TITLE`, dirección `ADR`, cumpleaños `BDAY`, etiquetas y notas), estandarizando teléfonos a `E.164` (incluyendo migración de celulares ecuatorianos pre-2012 de 9 dígitos `08/09XXXXXXX -> +59398/99XXXXXXX`), limpiando caracteres invisibles/basura, excluyendo patrones configurables y permitiendo separar cualquier fusión antes de aplicar.
    - **Exportación Lista para Re-Importación:** Genera archivos descargables en **CSV oficial de Google Contacts** (con `Group Membership` automático por categoría: *Clientes*, *Clientes Eventos*, *Personal*, *Proveedores*, *Equipo*), **vCard `.vcf` v3.0 UTF-8** y **Excel de auditoría (2 hojas)**.
    - **Conexión OAuth 2.0 Independiente con Google People API (`comun_agentes.agc_google_contacts_conexion`):** Permite conectar una o varias cuentas Gmail (ej. cuenta personal del Dueño, Administradora u Operador) sin alterar ni cerrar la sesión activa del ecosistema. Tanto el `client_secret` como cada `refresh_token` se almacenan cifrados en **Supabase Vault** con RLS estricto y auditoría. Toda escritura directa hacia Google Contacts exige descarga previa de **respaldo `.vcf` automático**, procesa por lotes seguros y permite elegir entre solo etiquetar duplicados o moverlos a la Papelera recuperable de Google (30 días).

**Arquitectura omnicanal completa:** Ver [`arquitectura-omnicanal-reemplazo-manychat.md`](arquitectura-omnicanal-reemplazo-manychat.md).  
**Especificación específica de producto:** Ver [`agente-aria-whatsapp-ycloud.md`](../tinkay/agente-aria-whatsapp-ycloud.md) para el caso de Tinkay Floristería ("Mía").

---

## PLT-011 — Configuración de Empresa y Sistema de Widgets por Rol

**Responsable:** Kleber Toapanta  

### Descripción
Pantalla de configuración del negocio (identidad legal + datos de `PLT-008`) y un sistema de permisos basado en **widgets**: **todas las vistas de las consolas administrativas de todas las aplicaciones deben construirse bajo este único patrón estándar de Widgets** (componentes autocontenidos y reutilizables), donde cada funcionalidad se asigna dinámicamente a roles sin duplicar código entre aplicaciones.

### Reglas de Negocio
1. **Estándar Unificado de Vistas Basado en Widgets ("Un Solo Patrón"):**
   - Todas las consolas de administración de las aplicaciones del ecosistema se rigen obligatoriamente por el **patrón estándar de arquitectura de Widgets**.
   - Cada capacidad administrativa se concibe como un Widget único y autocontenido registrado con clave descriptiva en `seg_widget`.
   - Ninguna aplicación implementa pantallas administrativas ad-hoc fuera de este estándar; la funcionalidad es única y común, adaptando únicamente los estilos visuales (paleta de colores/tema) de cada marca.
2. **Estándar Interactivo de DataGrids y Tablas de Datos en Widgets:**
   - Todo widget que despliegue tablas o listas de datos (ej. `auditoria`, `gestion_usuarios`, catálogos, pedidos, transacciones o cualquier listado tabulado) debe incorporar obligatoriamente un **DataGrid enriquecido** que implementa la **Estrategia de Doble Criterio de Búsqueda y Filtrado (2 Capas)**:
     - **Criterio 1 — Búsqueda y Filtrado Server-Side en Base de Datos (BDD Query Filters):**
       - Formulario / barra de filtros primarios para consultar directamente en la base de datos (PostgreSQL/Supabase) antes de renderizar la tabla.
       - Incluye campos de filtrado específicos según el contexto de la consulta: *Rango de Fechas (Desde / Hasta)*, *Correo Electrónico*, *Nombres y Apellidos*, *Cédula / RUC / Identificación*, *Estado*, *Rol / Perfil*, *Técnico / Abogado Asignado*, *Sucursal / Negocio*, etc.
       - Garantiza paginación eficiente, alto rendimiento y control de volumen de datos traídos desde el servidor.
     - **Criterio 2 — Búsqueda Global Client-Side sobre el Dataset Consultado (In-Memory Grid Search):**
       - Caja de búsqueda en tiempo real habilitada permanentemente en la barra de herramientas del DataGrid.
       - Una vez obtenidos los registros resultantes de la consulta BDD en la vista, evalúa coincidencias instantáneas sobre **la totalidad de las columnas y campos** de los datos retornados en memoria cliente a medida que se tipea, sin realizar llamadas adicionales a la base de datos.
     - **Columnas Ordenables (Sorting):** Ordenamiento ascendente y descendente al hacer clic en los encabezados.
     - **Reordenamiento de Columnas (Drag & Drop):** Permite cambiar el orden visual de las columnas arrastrando los encabezados a la posición deseada.
     - **Agrupamiento Dinámico por Columnas (Drag-to-Group):** Permite arrastrar uno o más encabezados de columna hacia una zona superior de agrupamiento para clasificar y colapsar/expandir filas dinámicamente. Cada encabezado ofrece además un botón `+`/`−` que agrega o quita esa columna del agrupamiento sin arrastrar: el arrastre no es alcanzable con teclado ni cómodo en táctil, así que la misma acción siempre tiene una vía accionable con un clic (ver `ADR-0004`, Decisión 8).
     - **Exportación Nativa a Excel (`.xlsx`) y CSV (`.csv`):** Botones en la barra de herramientas del Grid para exportar el conjunto de datos filtrado o visible directamente a hojas de cálculo.
3. **Identificación legal del negocio:** cada negocio configura su Identificación/NIT, Nombre Comercial y Razón Social, además de los datos de `PLT-008` (redes sociales, canales, términos, locales).
4. **Roles por defecto:** todo negocio tiene como mínimo `SUPERADMIN` (rol de plataforma, no de negocio — ver `PLT-003`), `ADMINISTRADOR`, `CLIENTE`, y puede definir roles adicionales (`OPERADOR`, `TECNICO`, `ABOGADO`, etc.).
5. **Widget Único y Común de Gestión de Usuarios Registrados (`gestion_usuarios`):**
   - Es un componente de software **único y transversal** para todas las aplicaciones. Su diseño y lógica funcional son 100% idénticos en todo el ecosistema, adaptando únicamente la paleta de colores y tema de la app correspondiente.
   - **Comportamiento por Rol:**
     - **Rol `ADMINISTRADOR`:** Ve y gestiona únicamente los usuarios registrados en su propia aplicación (miembros de `seg_membresia` de su negocio).
     - **Rol `SUPERADMIN` de Plataforma:** Desde **cualquier aplicación**, al abrir el widget de gestión de usuarios, posee la facultad de visualizar y administrar a **todos los usuarios registrados de todo el ecosistema** (con selector por negocio o vista consolidada de plataforma).
   - **Gestión Multi-Perfil y Selector por Jerarquía:**
     - Permite asignar o desasignar múltiples perfiles a un usuario en una misma empresa.
     - El selector interactivo de perfiles filtra dinámicamente el catálogo de perfiles, mostrando **exclusivamente los perfiles con jerarquía igual o menor** a la jerarquía máxima que ostenta el usuario gestor autenticado (`PLT-003` regla 4).
6. **Widget de Gobernanza de Permisos (`configuracion_permisos` - Exclusivo `SUPERADMIN`):**
   - La asignación dinámica de widgets por perfil en `seg_rol_widget` se realiza mediante el widget especializado `configuracion_permisos`.
   - **Facultad Exclusiva:** **Únicamente el `SUPERADMIN`** puede acceder a este widget para marcar/desmarcar qué widgets están autorizados para cada perfil (`PLT-003` regla 1). Los Administradores locales no ven ni pueden acceder a este widget de gobernanza.
7. **Widget Único y Común de Emisión de Notificaciones (`emision_notificaciones`):**
   - Componente administrativo transversal registrado en `seg_widget` que permite a los Administradores de negocio y SuperAdmins redactar y despachar comunicaciones masivas o dirigidas (`PLT-013`).
   - Incorpora la matriz de segmentación de audiencia (`TODOS`, `POR_ROL`, `POR_USUARIOS`), selección multicanal (`IN_APP`, `EMAIL`, `PUSH`) y el **Editor WYSIWYG de Texto Enriquecido (HTML)** con barra de herramientas completa (estilos de texto, listas, colores, tablas, hipervínculos, imágenes, variables dinámicas) y conmutación transparente a modo de edición/visualización **Markdown (`.md`)** y **Live Preview**.
8. **Agrupamiento Estructurado de Widgets por Sección/Navegación según Rol:**
   - Cada widget registrado en `seg_widget` posee una categoría de sección (`wdg_categoria`): `INICIO`, `MI_CUENTA`, `PANEL_PROFESIONAL`, `CONSOLA_ADMINISTRATIVA`.
   - **Distribución Estándar de Widgets por Rol Activo:**
     - **Rol `CLIENTE`:**
       - *Sección "Inicio" (Dashboard Principal):* Mis Trámites / Servicios | Chat Buddie (`PLT-004`) | Documentos | Productos/Planes (`PLT-009`).
       - *Sección "Mi Cuenta":* Mi Perfil | Historial de Accesos (`PLT-018`) | Datos de Facturación (`PLT-006`) | Preferencias de Notificaciones (`PLT-013`) | Baja de Cuenta (`PLT-012`).
     - **Rol `SOCIO` / `PROFESIONAL` (`ABOGADO` / `TECNICO`):**
       - *Sección "Panel Profesional":* Causas / Servicios Asignados | Expedientes & Evidencias (`PLT-016`) | Citas Programadas | Calificaciones & Reputación (`PLT-015`) | Mis Honorarios / Cobros.
     - **Rol `ADMINISTRADOR` / `SUPERADMIN`:**
       - *Sección "Consola Administrativa":* Gestión de Usuarios (`gestion_usuarios`), Configuración del Negocio (`configuracion_negocio`), Auditoría (`auditoria`), Emisión de Notificaciones (`emision_notificaciones`), Gobernanza de Permisos (`configuracion_permisos`), Aprobación de Socios.
9. **SuperAdmin de plataforma:** `kleber.toapanta.ch@gmail.com` y `jesus251296@gmail.com` son `SUPERADMIN` en los 4 negocios desde su primer inicio de sesión — no requiere asignación manual y posee acceso universal a todos los widgets en todas las apps. `familiammtg@gmail.com` opera como usuario normal sin privilegios ni protección de plataforma.
10. **Edición de Título y Descripción de Widget por Administradores y Limpieza Visual:**
    - Los usuarios con rol `ADMINISTRADOR` o `SUPERADMIN` disponen de una opción de edición interactiva (botón de lápiz `Pencil`) en las tarjetas de accesos de los paneles (`Administrar`, `Mi Cuenta`, `Configuración`).
    - Al activar la edición, pueden definir un **Título** y **Descripción (subtítulo)** personalizados para cada widget individual.
    - Dicha modificación se guarda por widget y se aplica de forma **global e inmediata a todos los perfiles** de usuario que visualicen dicho widget.
    - Se elimina permanentemente el texto repetitivo `"Abrir Módulo"`, `"Abrir widget"` o `"Abrir"` del pie de las tarjetas, sustituyéndolo por una maquetación limpia con indicador sutil de dirección (`ChevronRight`).
11. **Personalización Administrativa de Ícono de Aplicación y Exigencia de MFA por Inactividad (`ModalEditarWidget.tsx`):**
    - **Edición de Ícono de Aplicación:** El modal de edición de widget permite seleccionar un ícono de la librería oficial (`lucide-react`) para personalizar la apariencia visual de la tarjeta.
    - **Requerimiento de MFA por Inactividad:** Permite configurar si la apertura del widget exige verificación MFA TOTP y definir su periodo de validez por inactividad (ej. 5 min, 15 min, 30 min, 1 hora o Exigir Siempre 0 min). Tras este tiempo de inactividad, se vuelve a solicitar la confirmación de 6 dígitos.
12. **Patrón Responsive Mobile-First para Botones de Acción e Inputs (`.btn-responsive-accion` & `.btn-texto-responsive`):**
    - **Botones de Acción en Móviles:** En pantallas `<640px`, los botones de acción en formularios compactos (subir foto, eliminar ítem, agregar correos) conmutan a **Solo Ícono** (con `<span className="btn-texto-responsive">` oculto), optimizando el ancho utilizable.
    - **Protección contra Traslape en Inputs:** Inputs con badges flotantes (ej. `[🛡️ Verificado]`) llevan `paddingRight: 110px+` y `text-overflow: ellipsis` para prevenir superposición de texto en móviles.
    - **Selectores de Código de País en 1 Sola Fila:** Los selectores de código telefónico (ej. `+593` Ecuador) y el campo numérico se maquetan dentro de un contenedor flex al 100% con ancho compacto (`width: 125px`), impidiendo saltos de línea a 2 filas en móviles.
13. **Deduplicación por Clave de Widget e Identificación Físico-Técnica (`rutaFisica`):**
    - **Deduplicación Estricta:** Se eliminan duplicados tanto a nivel de inicialización en inventario (`WIDGETS_INVENTARIO_INICIALES`) como en lectura de BDD (`Set` / `Map` por `clave`), asegurando que ningún widget se renderice dos veces dentro del mismo panel o perfil.
    - **Ruta Físico-Técnica:** Cada tarjeta de widget en la matriz de configuración expone un badge legible (`<code>`) con la ubicación del archivo del componente (ej. `/notificaciones/EmisionNotificacionesWidget.tsx`, `/identidad/FormularioPerfil.tsx`), facilitando la depuración e inspección a administradores y desarrolladores.
14. **Reorganización Gráfica Inter-Panel (Mover vs. Duplicar), Reordenamiento Posicional Interno y Bloque de Disponibles Sin Asignar:**
    - **Reorganización Inter-Panel (Modal `[⇄ Transferir]`):** Permite transferir gráficamente un widget de un panel a otro mediante un modal interactivo que consulta:
      - *Acción:* `⇄ Mover (Quitar de Origen)` (opción **por defecto**) vs `📋 Duplicar (Mantener en Origen)`.
      - *Panel Destino:* Selector desplegable de paneles receptores autorizados.
    - **Reordenamiento Posicional Interno (`Posición #1, #2...`):** Cada tarjeta dispone de controles direccionales rápidos (`[←]` / `[→]`) para desplazar la posición ordinal del widget dentro del mismo panel.
    - **Bloque Destacado "📦 Widgets Disponibles Sin Asignar", Auto-Asignación Estricta por Rol y Cobertura Total:**
      - **Principio de Rol Estricto:** Cada rol recibe exclusivamente los módulos que le corresponden según su función (ej. el perfil `CLIENTE` recibe herramientas y cuenta, pero nunca herramientas de gestión como aprobación de socios, revisión de términos o auditoría interna).
      - **Regla de Cobertura Total (Diferente de SuperAdmin):** El 100% de los 28 módulos del ecosistema debe estar cubierto y asignado en al menos un rol operativo o administrativo (`CLIENTE`, `ABOGADO`, `OPERADOR` o `ADMINISTRADOR`), asegurando que ninguna funcionalidad quede huérfana ni dependa de SuperAdmin para ser utilizada en el negocio.
      - **Botón `[⚡ Auto-Asignar según Rol]`:** Asigna únicamente los módulos autorizados para el perfil activo con indicador visual interactivo de carga (`Loader2`).
      - **Botón `[🔄 Restaurar Configuración Óptima]`: ** Restablece de inmediato el perfil seleccionado a su matriz canónica autorizada, retirando cualquier módulo indebido que haya sido asignado por error.
      - **Botón Rápido Directo por Tarjeta `[⚡ {Panel}]`:** Permite vincular un módulo específico con un solo clic hacia su panel predeterminado.
      - **Botón `[⚡ Auto-Asignar Todo el Ecosistema]`:** Aplica en masa la alineación de la matriz canónica para todos los perfiles de la plataforma simultáneamente.
15. **Persistencia Dinámica en `localStorage` & Supabase por Negocio (`tranqi_paneles_sidebar_${negocio}`):**
    - **Guardado Inmediato de Estado:** Toda creación de nuevos paneles (ej. *"Herramientas"*), reordenamiento o transferencia de widgets se guarda de forma persistente en `localStorage` y en la base de datos Supabase por negocio.
    - **Restauración al Refrescar (F5):** Garantiza que al recargar la ventana del navegador (`F5`), los paneles personalizados creados por administradores y la distribución de widgets permanezcan intactos.
16. **Arrastre Gráfico HTML5 Drag & Drop (Web Desktop) y Configuración de Íconos de Sidebar:**
    - **Arrastre Gráfico HTML5:** Permite arrastrar libremente tarjetas de widgets (`draggable={true}`) entre paneles o desde la sección *"Widgets Disponibles"* hacia cualquier panel objetivo, destacando visualmente la zona contenedora (`Drop Zone`) con indicador violeta y etiqueta flotante `[📥 Soltar aquí para transferir a {Panel}]`.
    - **Selector de Ícono para el Sidebar:** El modal de creación y edición de paneles incluye un catálogo gráfico de íconos de la librería `lucide-react` (`Home`, `User`, `Settings`, `Shield`, `Sliders`, `Wrench`, `Folder`, `Building`, `Briefcase`, `Bell`, `Database`, `Activity`, `Globe`, `Sparkles`, `Lock`, `KeyRound`, `CheckSquare`, `Terminal`, `Zap`, `Eye`, `Search`, `Pencil`, `LogOut`, `LogIn`, `Forward`, `Inbox`, `Layers`, `LayoutGrid`, `PanelLeft`).
    - **Edición Rápida en Encabezado de Panel (`[⚙️ Configurar Ícono]`):** Cada panel en la matriz de administración expone un botón dedicado para actualizar su nombre, ruta, descripción, requerimiento de MFA TOTP e ícono representativo de la barra de navegación lateral.
17. **Construcción Dinámica de Menú Sidebar por Perfil, Visibilidad de Paneles Vacíos, Vista Combinada SuperAdmin y Modal de Confirmación de Salida (`NavegacionSidebar.tsx` & `BotonCerrarSesion.tsx`):**
    - **Botón Directo `[⚙️ Ícono & Visibilidad]` en Encabezado de Panel:** Cada tarjeta de panel en la consola de administración expone el ícono dinámico representativo y un botón dedicado en su encabezado para abrir el selector gráfico de íconos del sidebar y configurar su visibilidad.
    - **Vista Combinada Total para SuperAdmin:** El rol `SUPERADMIN` visualiza la **unión completa de todos los paneles y widgets asignados a través de todos los perfiles**, permitiendo una supervisión global sin restricciones de perfil individual.
    - **Distintivo Permanente de Rol Activo:** El distintivo de visualización activa (ej. `Rol Activo (cliente)`, `SuperAdmin (administrador)`) se muestra **de forma permanente en la tarjeta inferior de todos los usuarios** en la barra lateral.
    - **Control Configurable de Visibilidad (`mostrarSinWidgets`):** Los administradores pueden activar o desactivar desde la consola de perfiles si un panel sin módulos asignados debe mostrarse en el sidebar (`👁️ Mostrar este panel en el sidebar aunque no tenga widgets asignados`). Si se desactiva (`false`), el panel se oculta 100% para ese perfil.
    - **Agrupamiento 'Próximamente' y Posición del Cierre de Sesión:** Los paneles sin widgets habilitados se agrupan ordenadamente en una sección separada `"Próximamente"`. **El botón 'Cerrar sesión' se garantiza de forma estricta al final absoluto de la barra lateral**, después de todos los paneles activos y de la sección 'Próximamente'.
    - **Modal Interactivo de Confirmación:** Al hacer clic en 'Cerrar sesión', se despliega un diálogo emergente de confirmación `[🚪 Confirmar Cierre de Sesión]` antes de destruir la sesión con Supabase Auth y redirigir al login.
18. **Flujo Directo de Incorporación para Equipo Jurídico / Registro de Abogados (`intencion=abogado` & `destino=/panel/solicitud-socio`):**
    - **Preservación de Intención en Google OAuth & Formularios:** Cuando un profesional inicia su registro o inicio de sesión desde el enlace *"Únete al equipo Jurídico"*, la intención `intencion=abogado` y el destino `/panel/solicitud-socio` se preservan intactos a través de las cookies de sesión y los parámetros de callback de OAuth.
    - **Pantalla de Bienvenida Adaptada:** La pantalla de onboarding `/bienvenida` reconoce automáticamente la intención del abogado desplegando un saludo personalizado (`¡Bienvenido(a), Doctor(a)!`).
    - **Redirección Directa al Formulario de Socio:** Tras confirmar los nombres y apellidos, la plataforma redirige directamente al formulario de registro profesional (`/panel/solicitud-socio`), activando automáticamente el modo de rol Abogado sin desviarlo al tablero genérico de cliente.
19. **Formulario de Registro de Socio Abogado Mejorado (`FormularioSolicitudSocio.tsx`):**
    - **Placeholder de Teléfono Corregido:** Corregido el placeholder de teléfono a un formato válido móvil (`ej. 099 123 4567 o +593 99 123 4567`) evitando mostrar la dirección de correo del usuario.
    - **Editor HTML Enriquecido:** Se incluyó un editor Rich Text en formato HTML con barra de herramientas (`Negrita`, `Cursiva`, `Subrayado`, `Viñetas`, `Encabezado h3`, `Enlace` y conmutación a `Código HTML`) para la reseña profesional.
    - **Controles Multiselección con Opción 'Otros' (Editable):** Selectores desplegables adaptables a Web y Móvil con filtro de búsqueda en vivo y opción `✨ Añadir otra especialidad / ubicación...` para agregar entradas personalizadas.
    - **Enlace Oficial de SENESCYT:** Actualizado el enlace oficial de verificación de títulos a `https://cdn.ecuadorlegalonline.com/modulo/senescyt/consulta-de-titulos.htm`.
    - **Términos de Servicio & Autorización de Verificación LOPDP:** Reemplazada la casilla manual por un bloque formal de aceptación de Términos de Servicio y Autorización expresa para consultar registros en SENESCYT y Foro de Abogados conforme a la Ley Orgánica de Protección de Datos Personales (LOPDP).
20. **Ciclo de Vida Dinámico de la Solicitud de Socio Abogado (`/panel/solicitud-socio`):**
    - **Acceso Continuo a Solicitudes Incompletas:** Si un usuario registrado tiene una solicitud en curso (o sin enviar), el widget de solicitud permanece activo en su panel y menú lateral para retomar y completar el proceso en cualquier momento.
    - **Edición y Envío de Actualizaciones:** Si la solicitud ya fue enviada (estado `enviada` o `en_revision`), el formulario prellena automáticamente toda la información (cédula, universidad, teléfono, especialidades, provincias y experiencia) permitiendo al usuario realizar modificaciones o adjuntar nuevos archivos/fotos y enviar la actualización (`Guardar Cambios y Enviar Actualización`).
    - **Ocultamiento Automático tras Aprobación:** Cuando la solicitud es APROBADA (`aceptada`), la plataforma desactiva/oculta automáticamente el widget de postulación del panel y sidebar, y despliega una tarjeta de confirmación de acreditación exitosa como Socio Abogado.
21. **Diseño Visual Premium del Botón de Registro de Abogados (`FormularioRegistro.tsx`):**
    - **Estilo de Botón Primario Unificado:** Se actualizó el botón de envío del formulario de registro reemplazando el estilo gris básico del navegador por un botón primario con degradado morado de marca (`linear-gradient(135deg, #5000BA 0%, #3B0088 100%)`), esquinas redondeadas (`10px`), elevación con sombra difusa (`box-shadow`), tipografía en negrita (`700`), respuesta táctil y texto destacado con ícono legal (`⚖️ Registrarme como Abogado`).
22. **Ajuste Interactivo de Foto de Perfil & Cobertura Geográfica Nacional (`FormularioSolicitudSocio.tsx`):**
    - **Restricción Estricta de Formatos de Imagen:** El campo de foto de perfil valida y admite exclusivamente formatos de imagen (`JPG`, `PNG`, `WEBP`) rechazando PDFs u otros documentos.
    - **Recortador & Posicionador de Foto en Tiempo Real con Soporte Táctil/Mouse:** Se incorporó un widget interactivo de recorte que despliega una tarjeta de perfil profesional en verde esmeralda idéntica a la vista pública de la red. Soporta arrastre directo con el mouse/dedo (`cursor: grab/grabbing`), controles deslizantes de Zoom (`0.5x` a `3.0x`), movimiento X/Y, botón de reset y procesador canvas `[✂️ Aplicar Recorte]`.
    - **Explicación & Opción 'Todo el Ecuador' en Cobertura Geográfica:** La sección incluye una aclaración guiada sobre la selección de ubicaciones y la opción destacada `🇪🇨 Todo el Ecuador (Cobertura Nacional)` que activa automáticamente la representación territorial nacional.
23. **Corrección de Restricción BDD, Bloqueo de Envío, Edición de Imágenes & Textos Dropzone (`acciones.ts`, `FormularioSolicitudSocio.tsx`, `GestionTerminosConsentimientosWidget.tsx`):**
    - **Resolución de Restricción CHECK BDD (`trq_documento_socio_dcs_tipo_check`):** Se mapean de forma segura los tipos de archivos personalizados a los valores admitidos por PostgreSQL (`'titulo'`, `'matricula'`, `'cedula'`, `'otro'`), eliminando el fallo de restricción en la base de datos.
    - **Habilitación Estricta del Botón de Envío:** El botón de envío de la solicitud se mantiene deshabilitado (`disabled={!declaracion}`) con atenuación visual (`opacity: 0.55`) y mensaje explicativo `🔒 Acepta los Términos LOPDP para Enviar Solicitud` hasta que el usuario marque activamente la casilla de aceptación.
    - **Controles de Tamaño de Imagen en Editor HTML:** Se agregaron botones de dimensionamiento rápido (`25%`, `50%`, `75%`, `100%`) en la barra de herramientas del editor rich text para ajustar el ancho de imágenes pegadas o insertadas.
    - **Corrección de Leyendas en Cajas Dropzone:** Se corrigieron los mensajes de carga para mostrar `Seleccionar o arrastrar archivos` en los campos de Título Universitario y Hojas de Vida (CV), reservando la mención de `fotografía de perfil` exclusivamente para la foto del abogado.
24. **Sanetización de Nombres de Archivos para Supabase Storage / S3 Key Constraints (`esquema.ts`, `FormularioSolicitudSocio.tsx`, `SubirDocumentoRevision.tsx`):**
    - **Normalización y Limpieza Automática de Nombres (`sanearNombreArchivo`):** Se resuelve la falla HTTP 400 Bad Request (`Invalid key`) al subir documentos o imágenes que contienen caracteres especiales (como virgulillas `~`, espacios, acentos, diacríticos y símbolos especiales). La función normaliza acentos NFD (ej. `á` -> `a`, `ñ` -> `n`) y reemplaza caracteres no alfanuméricos por guiones bajos `_`, garantizando claves de almacenamiento 100% compatibles con Supabase Storage keys (S3).
25. **Verificación Criptográfica de MFA TOTP en Servidor / Prevención de Códigos Cruzados (`acciones.ts`, `FormularioPerfilAbogado.tsx`):**
    - **Validación Criptográfica RFC 6238 HMAC-SHA1 (`verificarCodigoTotpUsuario`):** Se eliminó la validación sintáctica cliente basada en longitud (`length >= 6`). La plataforma valida el token de 6 dígitos en el servidor contra la clave secreta Base32 asignada exclusivamente a la cuenta en sesión actual.
26. **Edición Completa del Perfil Profesional de Abogado en Todas sus Instancias (`FormularioPerfilAbogado.tsx`, `FormularioSolicitudSocio.tsx`, `acciones.ts`):**
    - **Habilitación de Edición de Todos los Parámetros:** Al autenticar el acceso con MFA en `/panel/cuenta` (widget `perfil_abogado`) o en `/panel/perfil-abogado`, la plataforma despliega el formulario completo de edición profesional (`FormularioSolicitudSocio`) precargado con todos los datos registrados del socio (foto con recortador zoom, cédula, universidad, año de graduación, años de experiencia, resumen en editor Rich Text HTML, especialidades, provincias de cobertura y experiencia laboral).
    - **Actualización de Solicitudes y Perfiles Aprobados:** Se modificó la Server Action `enviarSolicitudSocio` para permitir que un socio cuya solicitud se encuentre en estado `aceptada` pueda actualizar continuamente su perfil profesional preservando su estado de aprobación y sincronizando sus datos con la tabla `trq_abogado` y `seg_usuario`.
28. **Carga Autenticada de Solicitudes de Socios en Consola Administrativa (`obtenerListaSolicitudesSociosAction`, `PanelAdministrarModular.tsx`):**
    - **Resolución de Bloqueo RLS en Cliente (`AprobacionSociosWidget`):** Se reemplazó la consulta cliente directa a Supabase por la Server Action `obtenerListaSolicitudesSociosAction()`, ejecutada en el contexto del servidor. Esto resuelve el vaciado de lista provocado por RLS cuando el token JWT del navegador está en nivel AAL1, mostrando correctamente todas las solicitudes de socios postulantes (ej. la solicitud de Carolina Colcha).
34. **Gobernanza Estricta de Paneles por Mínimo 1 Widget & Consola Unificada de SuperAdmin (`NavegacionSidebar.tsx`, `app/panel/page.tsx`):**
    - **Visibilidad Estricta de Paneles (Sidebar):** `NavegacionSidebar.tsx` condiciona la visibilidad de cualquier panel (excepto los núcleos `Inicio` y `Mi cuenta`) a la existencia de **al menos 1 widget asignado** (`(widgetsPorPanel[panelId] || []).length > 0`) para el perfil activo. Si un panel carece de widgets asignados en la matriz BDD/local, se oculta automáticamente del menú lateral.
    - **Consola Master Unificada SuperAdmin:** Para el perfil `SUPERADMIN`, el menú sidebar se restringe a `Inicio` y `Mi cuenta`, desplegando en la pantalla principal de Inicio (`/panel`) los 16 módulos operativos del ecosistema organizados en categorías (`PanelSuperAdmin`), garantizando acceso directo sin navegación redundante por subpaneles.
35. **Resolución de Bloqueo RLS de Solicitudes de Socios para SuperAdmin (`trq_fn_listar_solicitudes_admin`, `acciones.ts`, `20260811000001_fix_superadmin_mfa_bypass_rls.sql`):**
    - **RPC Security Definer & Bypass MFA RLS:** Se creó la función PostgreSQL `trq_fn_listar_solicitudes_admin()` con `SECURITY DEFINER` y se actualizó `trq_fn_es_admin_mfa_verificado()` para otorgar acceso inmediato al perfil `SUPERADMIN` sin requerir claim JWT `aal2`. La Server Action `obtenerListaSolicitudesSociosAction()` ejecuta la función RPC con fallback administrativo, garantizando que la consola de SuperAdmin cargue y despliegue el 100% de las solicitudes de socios postulantes en el ecosistema.
36. **Funcionalidades de Eliminación Total & Reset del Sistema para Pruebas desde Cero (`seg_fn_superadmin_eliminar_usuario`, `seg_fn_superadmin_resetear_sistema`, `20260907000001_reset_sistema_solo_usuarios_y_datos.sql`):**
    - **Purga Individual en Cascada (`eliminarUsuarioSuperAdminAction`):** Habilita al SuperAdmin la eliminación permanente de cualquier cuenta de usuario objetivo (borrando sus registros en `trq_abogado`, `trq_solicitud_socio`, `seg_membresia`, `seg_usuario` y `auth.users`), liberando la cuenta para pruebas limpias con clave foránea `ON DELETE CASCADE`.
    - **Reset Seguro del Sistema Aislado Exclusivamente por Negocio (Tranqi `TRANQ`):** Se garantiza que el Reset Master purga **únicamente** los usuarios de prueba, perfiles asignados y datos operacionales (`trq_caso`, `trq_expediente`, `trq_billetera_documento`, `trq_lead_crm`, transacciones de comercio y notificaciones) del negocio indicado (`TRANQ`), conservando el 100% de las configuraciones del negocio (`cfg_negocio`), credenciales SMTP (`cfg_smtp`), términos y consentimientos (`seg_termino_condicion`), plantillas de contratos (`trq_plantilla_contrato`), catálogo comercial unificado (`com_producto`) y el catálogo maestro de perfiles (`seg_perfil`). Queda estrictamente aislado para no afectar jamás a los demás negocios (`FFH`, `TNK`, `MRG`).
    - **Accesibilidad y Microcopia de Eliminación en Widgets de Perfiles y Tablas:** El botón de eliminar cuenta y el botón de retirar/eliminar perfiles en `AdministracionPerfilesWidget`, `ConsultaUsuariosPerfilesWidget` y `FilaUsuario` implementan modo responsive `.btn-responsive-accion` con columna fija `sticky` para ser 100% accesibles en dispositivos móviles sin desbordes.
37. **Widget Universal de Autogestión "Baja de Cuenta / Eliminar mi Cuenta" (`PanelCuentaModular.tsx`, `EliminarCuenta.tsx`):**
    - **Disponibilidad LOPDP por Defecto para Todos los Roles:** Se integró el identificador de widget `baja_cuenta` (`peligro`) en los presets por defecto de `/panel/cuenta` para **todos los perfiles** (`CLIENTE`, `OPERADOR`, `ABOGADO`, `ADMINISTRADOR`, `SUPERADMIN`), permitiendo la autogestión directa de cualquier usuario mediante la confirmación tipeada `"ELIMINAR"`.
    - **Soporte Deep-Linking:** Habilitado el acceso directo por URL mediante los parámetros `?widget=peligro`, `?widget=baja_cuenta` o `?widget=eliminar_cuenta`.
38. **Resolución de Conflicto de Solicitud de Socio & Despacho Automático Multicanal (`FormularioSolicitudSocio.tsx`, `acciones.ts`, `almacen.ts`):**
    - **Resolución de Error Duplicate Key (`trq_solicitud_materia_sma_solicitud_id_sma_materia_id_key`):** Se aseguró la deduplicación de arrays (`Set`) para materias y provincias y el uso de `crearClienteAdmin()` para la limpieza de relaciones relacionales, garantizando escrituras de solicitudes libres de bloqueos RLS.
    - **Redirección Clara a Inicio:** Al enviar exitosamente la solicitud, el formulario alerta la confirmación y redirige automáticamente al usuario al menú principal (`/panel`).
39. **Conmutador "Ver Como" Restringido a Perfiles Asignados (`apps/tranqi-web/app/panel/cuenta/page.tsx`, `SelectorRolActivo.tsx`):**
    - **Aislamiento Estricto de Roles:** El widget *"Ver Como"* en `/panel/cuenta` presenta de manera exclusiva los perfiles que el usuario autenticado tiene asignados activamente en su membresía (`CLIENTE`, `OPERADOR`, etc.), previniendo que usuarios con roles específicos vean conmutadores hacia perfiles no autorizados.
    - **Bypass de SuperAdmin:** La cuenta maestra `SUPERADMIN` mantiene la visualización de todos los perfiles de la plataforma para fines de auditoría y pruebas.
40. **Notificaciones Multicanal Automáticas a Staff en Registro y Solicitudes (`notificar-usuario.ts`, `socios/acciones.ts`):**
    - **Notificación por Nuevo Usuario Registrado:** Al registrarse un usuario (vía correo o Google OAuth), se despachan automáticamente notificaciones multicanal (`IN_APP`, `PUSH` y `EMAIL`) a todos los `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN` con enlace directo `/panel/usuarios?buscar=...` a los datos del nuevo miembro.
    - **Notificación por Solicitud de Socio Abogado:** Al postularse o actualizar una solicitud de socio, se despachan notificaciones multicanal con enlace directo de revisión a `/panel/socios` para que el equipo administrativo audite y decida la solicitud.
41. **Alineación de Permisos por Widget Asignado & Reporte Integral de Gobernanza (`AdministracionPerfilesWidget.tsx`, `api/notificaciones/route.ts`):**
    - **Acceso Autorizado por Widget Asignado:** Todo usuario con rol `OPERADOR`, `ADMINISTRADOR` o `SUPERADMIN` que tenga un widget en su panel (ej. *Emisión de Notificaciones Multicanal* en `/panel/herramientas`) tiene plenos derechos para emitir y utilizar las acciones del módulo sin bloqueos innecesarios de API.
    - **Pestaña de Reporte Integral de Gobernanza:** Se implementó en `AdministracionPerfilesWidget` una vista consolidada que relaciona cada **Perfil** (jerarquía 1-100), sus **Paneles de Navegación**, los **Widgets Asignados** y los **Usuarios Reales Vinculados** desde la base de datos.
    - **Herramientas de Exportación y Compartición:** Botones integrados para:
      - 📋 **Copiar Reporte:** Genera y copia un informe estructurado en formato Markdown.
      - 📥 **Exportar CSV:** Descarga la matriz completa en hoja de cálculo CSV / Excel.
      - 🖨️ **Imprimir / Guardar PDF:** Vista lista para imprimir directamente desde el navegador.
42. **Flujo de Incorporación Profesional, Repositorio Común de Archivos & Bienvenida Post-Registro (`FormularioSolicitudSocio.tsx`, `esquema.ts`, `GestionTerminosConsentimientosWidget.tsx`):**
    - **Pantalla Informativa de Beneficios & Términos Preliminares Editables:** Previo a la captura de datos, el postulante visualiza las ventajas competitivas de unirse al equipo jurídico (red nacional, expedientes cifrados pgcrypto, liquidación de honorarios) con un texto introductorio editable respaldado en la configuración centralizada de consentimientos (`incorporacion_red`).
    - **Opción 'No tengo experiencia laboral' (Primera Oportunidad):** Se integró una casilla dedicada para graduados noveles o profesionales sin trayectoria previa, eximiendo la obligatoriedad de registrar empleos anteriores y etiquetando su perfil de manera transparente.
    - **Repositorio Común y Organización de Documentos por Concepto:** Convención jerárquica en Supabase Storage (`{negocio}/{usuario_id}/{concepto}/{referencia_id}/{tipo}-{uuid}-{nombre}`) que categoriza y ordena los archivos de registro, drive personal, trámites, análisis y contratos.
    - **Pantalla de Bienvenida Post-Registro y Seguimiento:** Al completar el formulario, el usuario es guiado a una pantalla de bienvenida que desglosa las etapas de evaluación (recepción, verificación SENESCYT/Foro, activación) y ofrece navegación fluida al menú de cliente mientras se audita su solicitud.
43. **Consola Unificada de Configuración de Términos, Contratos & Beneficios (`GestionTerminosConsentimientosWidget.tsx`, `PanelAdministrarModular.tsx`, `AdministracionPerfilesWidget.tsx`):**
    - **Pilar Tripartito de Gestión Legal:** Integración en un solo widget interactivo de las tres áreas clave de gobernanza textual y legal:
      1. *📜 Términos y Condiciones / LOPDP:* Notificaciones, WhatsApp opt-in, empleo/reclutamiento, contratación de servicios legales y solicitud de socio.
      2. *🤝 Beneficios de Red:* Textos preliminares e incentivos formativos para postulantes.
      3. *⚖️ Contratos de Sociedad & Prestación de Servicios:* Plantilla oficial con variables dinámicas (`{{nombre_completo}}`, `{{cedula}}`, `{{negocio}}`).
    - **Asignación Universal a Operadores y Administradores:** Módulo registrado y habilitado en los presets de navegación tanto para perfiles `OPERADOR` como para `ADMINISTRADOR` y `SUPERADMIN` en todas las apps del ecosistema.
    - **Editor Visual & Live Preview:** Modos de conmutación ágiles entre Editor Markdown con inserción asistida de variables dinámicas e interpolación en tiempo real para previsualización idéntica al documento final.
44. **Pre-configuración Obligatoria por Defecto de Nuevos Widgets y Paneles por Rol:**
    - **Cero Widgets Huérfanos:** Cada widget creado o integrado en el ecosistema DEBE registrarse en `comun_seguridad.seg_widget` y pre-asignarse de forma automática en `comun_seguridad.seg_rol_widget`, `AdministracionPerfilesWidget.tsx` (`PERFILES_INICIALES`), `NavegacionSidebar.tsx` y `PanelDinamicoModular.tsx`.
    - **Distribución Funcional por Defecto:**
      - *Herramientas Digitales, Firma PDF, Billetera OCR/TTL, Catálogo Comercial:* Asignados a `panel_herramientas` para `CLIENTE`, `ABOGADO`, `OPERADOR`, `ADMINISTRADOR`, `SUPERADMIN`.
      - *CRM Jurídico, Directorio 360°, Alta Asistida, Aprobación de Socios, Solicitudes, Historial de Pagos, Notificaciones y Términos:* Asignados a `panel_administrar` para `OPERADOR`, `ADMINISTRADOR`, `SUPERADMIN` (y `ABOGADO` para su CRM).
      - *Configuración de Negocio, SMTP Vault, Pasarela Payphone, Agentes IA, Perfiles:* Asignados a `panel_configuracion` para `ADMINISTRADOR` y `SUPERADMIN`.
    - **Autonomía Operativa Inmediata:** Los administradores mantienen la facultad de reorganizar o transferir widgets posteriormente, pero el acceso inicial queda operativo y accesible de inmediato por defecto desde el código y la base de datos sin requerir ninguna configuración manual.
38. **Persistencia Exacta de Widgets por Panel y Perfil en Base de Datos (`comun_seguridad.seg_perfil.per_detalle_perfil`):**
    - **Sincronización Bidireccional BDD + LocalStorage:** Toda acción de retiro, adición, transferencia o reordenamiento de módulos dentro de un panel en `AdministracionPerfilesWidget` persiste inmediatamente tanto en `localStorage` como en PostgreSQL (`comun_seguridad.seg_perfil.per_detalle_perfil` mediante Server Action `guardarConfiguracionPanelesPerfilAction`).
    - **Alineación Estricta sin Inyecciones Espurias:** Los paneles dinámicos (`PanelDinamicoModular`, `PanelAdministrarModular`, etc.) consumen fielmente la lista exacta de widgets asignados en la configuración. Queda prohibida la acumulación arbitraria de widgets retirados o la mezcla de módulos ajenos (ej. el módulo `crm_clientes` pertenece a Clientes y Empresas, y queda excluido del panel `panel_usuarios` para el perfil Operador).
    - **Cero Parpadeo en Carga Inicial (SSR Anti-FOUC):** Todo panel operativo resuelve `widgetsIniciales` en el servidor (`page.tsx`) antes de enviar el HTML al navegador y lo inyecta como estado inicial en `PanelAdministrarModular` y `PanelDinamicoModular`. Esto erradica por completo el parpadeo de módulos incorrectos durante los primeros milisegundos de renderizado.
    - **Unificación Canónica de Fuentes:** Todos los componentes de navegación (`NavegacionSidebar`, `PanelDinamicoModular`, `PanelAdministrarModular`) consumen la misma matriz canónica `MATRIZ_FUNCIONAL_ROLES` sin listas redundantes ni presets desfasados.
    - **Sincronización Multi-Dominio:** Los cambios aplicados desde cualquier dominio (ej. Vercel o producción) son reflejados instantáneamente en todos los perfiles y paneles gracias a la fuente de verdad centralizada en PostgreSQL.
45. **Personalización Individual del Nombre de Visualización de Widgets por Panel (`panelId:widgetClave`):**
    - **Edición Individual por Panel:** Los usuarios con rol `ADMINISTRADOR` o `SUPERADMIN` pueden personalizar el nombre con el que se visualiza cualquier widget de forma independiente para cada panel donde esté asignado. Por ejemplo, el módulo `vitrina_comercial_visual` puede mostrarse como *"Oferta para Personas Naturales & Familias"* en el panel `/panel/clientes` y como *"Oferta Corporativa & Planes Empresas"* en el panel `/panel/empresas`.
    - **Modal de Edición y Badge de Estado:** La edición se realiza desde `AdministracionPerfilesWidget` mediante el botón `Editar` (`<Pencil />`), con soporte para definir el nuevo nombre o `Restaurar Original`. Si un widget tiene un nombre personalizado, se destaca visualmente con el badge `✏️ Personalizado`.
    - **Sincronización Bidireccional BDD + LocalStorage + Eventos Reactivos:** Los nombres individuales se persisten en `localStorage` (`ecosistema_titulos_widgets_paneles_${negocio}` y `tranqi_custom_widgets_config`), en PostgreSQL (`comun_seguridad.seg_perfil.per_detalle_perfil.titulosWidgetsPorPanel`) y se propagan mediante eventos en vivo (`ecosistema_titulos_widgets_updated`, `tranqi_widget_custom_updated`) para que `PanelDinamicoModular` actualice instantáneamente los títulos de las tarjetas sin recargar la página.
46. **Persistencia Definitiva de Eliminación/Retiro de Widgets por Perfil y Panel (`cfg_negocio.cfg_detalle_configuracion.perfiles_navegacion`, `widgetsRetiradosPorPanel` & `actualizadoEn`):**
    - **Persistencia Primaria en `comun_configuracion.cfg_negocio` y Secundaria en `seg_perfil`:** Toda modificación de paneles y widgets por perfil se persiste de forma primaria en `comun_configuracion.cfg_negocio.cfg_detalle_configuracion.perfiles_navegacion` (tabla con `GRANT SELECT` para `anon, authenticated` y `GRANT UPDATE` para `authenticated` bajo política RLS `seg_fn_es_admin_negocio`) y de forma secundaria en `comun_seguridad.seg_perfil.per_detalle_perfil`, garantizando sincronización inmediata entre distintas sesiones, navegadores y usuarios finales sin depender de `service_role`.
    - **Respeto Absoluto a las Eliminaciones Administrativas y Prioridad de BDD sobre Caché Local Obsoleta:** Cuando un `ADMINISTRADOR` o `SUPERADMIN` retira un módulo de un panel en cualquier perfil (`CLIENTE`, `ABOGADO`, `OPERADOR`, `ADMINISTRADOR`, `SUPERADMIN`), la eliminación se registra en `widgetsAsignadosPorPanel`, `widgetsPorPanel` y `widgetsRetiradosPorPanel`. Los paneles consumidores (`PanelDinamicoModular`, `NavegacionSidebar`, `PanelAdministrarModular`, `PanelCuentaModular`) priorizan la configuración de PostgreSQL sobre cualquier `localStorage` obsoleto o sin marca de tiempo (`actualizadoEn`) en el navegador del cliente.
    - **Eliminación de Sobrescrituras Forzadas al Refrescar (F5) y Guardia de Hidratación (`hidratadoRef`):** Se prohíbe restablecer los perfiles `CLIENTE` o `ABOGADO` a `PERFILES_INICIALES` durante el montaje del componente, así como re-inyectar mediante unión (`[...wCanonicos, ...listW]`) los widgets canónicos cuando el panel ya posee una configuración explícita guardada.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Gestión de usuarios por Administrador de Negocio
  * **Dado que** el `ADMINISTRADOR` de Tinkay abre el widget de Gestión de Usuarios en Tinkay.
  * **Cuando** busca en la lista de usuarios.
  * **Entonces** solo obtiene los usuarios con membresía registrada en Tinkay.
* **Escenario:** Vista global de usuarios por SuperAdmin
  * **Dado que** el `SUPERADMIN` accede al widget de Gestión de Usuarios desde la app de Tranqi.
  * **Cuando** selecciona la opción de filtro "Todos los Negocios".
  * **Entonces** puede visualizar y gestionar los usuarios de Tranqi, FastFix, Tinkay y Margaritas.
* **Escenario:** Interacción avanzada y exportación en DataGrid de Widget
  * **Dado que** un usuario administrativo abre cualquier widget con listados de datos (ej. auditoría o usuarios).
  * **Cuando** arrastra una columna a la zona de agrupamiento y presiona el botón "Exportar a Excel".
  * **Entonces** la tabla agrupa dinámicamente los registros por dicha columna y genera la descarga inmediata del archivo `.xlsx` estructurado.
* **Escenario:** Filtrado en dos capas (Server-Side BDD + Client-Side Multi-columna) en DataGrid
  * **Dado que** un usuario administrativo aplica un filtro por rango de fechas y correo en el formulario de BDD (Criterio 1).
  * **Cuando** el servidor retorna el conjunto de registros filtrados y el usuario escribe un término en la caja de búsqueda global del DataGrid (Criterio 2).
  * **Entonces** la tabla filtra instantáneamente en memoria cliente sobre todas las columnas del dataset consultado sin re-consultar a la base de datos.

**Implementación técnica:** ver [`especificacion-tecnica.md`](especificacion-tecnica.md) §1.1 y §9.

---

## PLT-012 — Baja de Cuenta y Derecho al Olvido

**Responsable:** Kleber Toapanta  

### Descripción
Todo usuario registrado puede solicitar, por auto-servicio y sin intervención de soporte, la eliminación de su cuenta e información personal desde su panel. La ejecución real respeta las obligaciones legales de conservación de registros contables/tributarios cuando el usuario ya tiene historial transaccional.

### Reglas de Negocio
1. **Auto-servicio, sin ticket de soporte:** la opción "Eliminar mi cuenta" vive en el panel del usuario (`/panel/cuenta`), accesible en cualquier momento, con un paso de confirmación explícito (no un solo clic) por ser una acción irreversible.
2. **Aislamiento por Negocio y Decisión según Historial Transaccional (`seg_fn_eliminar_cuenta_negocio`):**
   - **Baja aislada por negocio cuando existen otros negocios activos:** si el usuario posee membresías activas en otros negocios del ecosistema, solicitar la baja en el negocio actual elimina únicamente su membresía (`seg_membresia`), su perfil local (`registros_negocio[negocio]`), sus consentimientos e historial de accesos de ese negocio, preservando intactas sus cuentas independientes en los demás negocios.
   - **Sin compras ni transacciones registradas (único negocio):** cuando no conserva membresías en ningún otro negocio ni historial transaccional, la cuenta y todos sus datos personales se eliminan de forma **permanente e inmediata** (hard delete) — incluye `auth.users`, `seg_usuario` y `seg_membresia` en cascada.
   - **Con compras o transacciones registradas (único negocio):** el hard delete **no procede**. El sistema debe **anonimizar** los datos personales identificables (nombre, correo, WhatsApp) y conservar únicamente lo exigido por la normativa contable/tributaria del SRI, desvinculado de la identidad real del usuario.
3. **Fallar cerrado, no silenciosamente mal:** el sistema consulta el historial transaccional real del usuario en `comun_comercio` (`com_transaccion_pago` aprobada o `com_suscripcion` activa) y, si existe, **anonimiza en vez de borrar**, conservando el vínculo contable exigido por el SRI. Nunca ejecuta un hard delete "optimista" que asuma que no hay historial, ni deja que el borrado se lleve por delante la billetera del usuario. Ver nota de diseño en la implementación técnica.
4. **Sin retención oculta más allá de lo legal:** ninguna otra tabla o proceso puede quedarse con datos personales identificables de un usuario dado de baja fuera de lo que esta regla permite conservar.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Baja de cuenta sin historial de compras
  * **Dado que** un usuario registrado en Tranqi nunca ha realizado un pago.
  * **Cuando** confirma "Eliminar mi cuenta" desde su panel.
  * **Entonces** su cuenta y todos sus datos personales se eliminan de forma permanente y pierde el acceso de inmediato.
* **Escenario:** Baja de cuenta con historial de compras
  * **Dado que** un usuario ya realizó al menos un pago registrado.
  * **Cuando** solicita eliminar su cuenta.
  * **Entonces** el sistema anonimiza sus datos personales y conserva el registro transaccional exigido por el SRI, sin vincularlo a su identidad real.

**Implementación técnica:** ver [`especificacion-tecnica.md`](especificacion-tecnica.md) §1.3.

---

## PLT-013 — Centro Transversal de Notificaciones y Alertas (In-App, Push, Email y WhatsApp)

**Responsable:** Kleber Toapanta  

### Descripción
Motor unificado de comunicación multicanal y alertas en tiempo real para todos los productos del ecosistema. Proporciona infraestructura automatizada para eventos del sistema y una consola administrativa de emisión masiva y dirigida de notificaciones por empresa.

### Reglas de Negocio
1. **Componente In-App de Notificaciones (Receptor):**
   - Barra superior de todas las aplicaciones con icono de campana e indicador numérico interactivo de notificaciones no leídas.
   - Drawer táctil / modal adaptativo con historial cronológico, filtro por leídas/no leídas y enlaces de acción directa (*deep linking*) hacia la sección del evento.
2. **Infraestructura Multicanal Integrada & Soporte PWA (Instalación, Modo Offline y Web Push en Segundo Plano):**
   - **In-App:** Notificación persistida en base de datos (`comun_notificacion.not_registro`).
   - **PWA Instalable (`app/manifest.ts` + `GestorPwaCliente.tsx`):** Manifiesto Web App con modo `display: "standalone"`, íconos `192x192` y `512x512` (`any` y `maskable`), captura de `beforeinstallprompt` en Android/Escritorio y guía asistida de 1 paso para Safari en iOS (`Agregar a pantalla de inicio`).
   - **Modo Offline con Service Worker (`public/sw.js` + `public/offline.html`):** Estrategia *Stale-While-Revalidate* para activos estáticos y *Network-First* con respaldo en caché local para rutas del panel (`/panel`), endpoints de lectura y pantalla dedicada de modo sin conexión.
   - **Web & Mobile Push con Navegador Cerrado (RFC 8291 `aes128gcm` + RFC 8292 VAPID `ES256`):** Alertas push inmediatas enviadas a navegadores y PWAs instaladas mediante cifrado nativo ECDH P-256 (`lib/web-push-vapid.ts` y `/api/pwa/suscripcion`), almacenando las suscripciones por dispositivo en `comun_seguridad.seg_usuario.usu_detalle_usuario.push_subscriptions` y despertando al Service Worker (`push` + `notificationclick`) incluso cuando el navegador o la aplicación están cerrados.
   - **Correo Transaccional (Email):** Envíos por correo electrónico estructurado (HTML responsive / Markdown) para notificaciones formales y comunicados corporativos.
   - **Propuesta / Idea Futura (WhatsApp Business API):** Mensajes operativos de alto valor (estado de entregas, asignación de técnicos/abogados). Se mantiene documentado exclusivamente como propuesta/idea futura; de momento no se realizará ninguna integración operativa con WhatsApp API.
3. **Widget Administrativo de Emisión de Notificaciones (`emision_notificaciones`):**
   - Módulo común registrado en la consola de administración (`PLT-011`) que permite a los Administradores y SuperAdmins redactar y enviar comunicaciones masivas o segmentadas dentro de su negocio activo.
   - **Segmentación Dinámica de Audiencia (Dentro del Negocio):**
     - `TODOS`: Envío a la totalidad de miembros registrados con membresía activa en la empresa.
     - `POR_ROL`: Selección de 1 o más perfiles/roles específicos del negocio (ej. enviar únicamente a usuarios con perfil `TECNICO`, `ABOGADO` o `CLIENTE`).
     - `POR_USUARIOS`: Buscador multi-selección de usuarios específicos pertenecientes al negocio.
   - **Selección Flexible de Canales de Envío:**
     - Selección de 1 o múltiples canales simultáneos: `IN_APP`, `EMAIL`, `PUSH`.
   - **Editor WYSIWYG de Texto Enriquecido (HTML) y Conmutador Markdown (`.md`):**
     - **Modo Editor Visual (WYSIWYG Rich Text Editor):** Incorpora una barra de herramientas completa con controles interactivos para redacción visual enriquecida:
       - *Formato de texto:* Negrita (**B**), Cursiva (*I*), Subrayado (_U_), Tachado (~S~), Familia tipográfica, Tamaño de fuente, Color de fuente y Resaltador de texto.
       - *Párrafo y estructura:* Alineación (Izquierda, Centro, Derecha, Justificado), Encabezados H1-H6, Listas con viñetas y numeradas, Sangría (Aumentar/Disminuir) e Interlineado.
       - *Elementos enriquecidos:* Inserción de tablas con control de filas/columnas, Hipervínculos, Imágenes (carga local/URL), Citas en bloque, Código formateado y Limpiador de formato (*Clear Formatting*).
       - *Asistente y Variables Dinámicas:* Botón selector de variables dinámicas interpolables (`{{nombre_usuario}}`, `{{negocio}}`, `{{perfil}}`, `{{fecha}}`).
     - **Modo Código / Markdown (`.md`):** Pestaña de visualización y edición directa en código **Markdown (`.md`)** o código HTML estructurado, permitiendo insumo o exportación transparente entre ambos formatos.
     - **Modo Vista Previa Live (*Live Preview*):** Renderizado simulado en tiempo real que refleja exactamente cómo visualizará el usuario el contenido en la campana In-App, en pantalla de dispositivo móvil (Push) y en cliente de correo electrónico (Email responsive).
   - **Historial y Métricas de Despacho (Con Medición de Leídas / Ignoradas):**
     - Registro auditado de cada campaña emitida (`not_campana`) almacenando fecha, emisor, audiencia seleccionada, canales activados, total de envíos exitosos y fallidos.
     - **Validación y Métricas de Tasa de Apertura:** El sistema ejecuta el rastreo de notificaciones leídas vs. ignoradas/sin abrir, calculando y actualizando dinámicamente las métricas de porcentaje de apertura (`% leídas`, `% ignoradas`, `% entregadas exitosas` y `% fallidas`).
4. **Despacho Automático de Notificaciones del Sistema:**
   - Además de la emisión manual desde la consola, el motor ejecuta envíos automáticos ante eventos clave:
     - **Notificaciones de Seguridad por Inicio de Sesión (`PLT-018`):** Envío automático por Correo Electrónico (Email) ante cualquier inicio de sesión exitoso o intento fallido de autenticación para todos los usuarios con roles/perfiles distintos a `CLIENTE` (ej. `ABOGADO`, `ADMINISTRADOR`, `TECNICO`). Si el usuario únicamente posee el perfil `CLIENTE`, no recibe correo por logins rutinarios. Adicionalmente, si cualquier usuario posee una sesión activa en algún dispositivo y se registra un inicio de sesión exitoso o intento fallido desde otro dispositivo/IP, el sistema despacha inmediatamente una **alerta de seguridad multicanal (Email + Push / In-App)** advirtiendo del acceso.
     - **Asignación / Revocación de Perfiles (`PLT-003`):** Envío automático por Email y Push al modificar la jerarquía o roles de un usuario.
     - **Lanzamiento de Funcionalidades:** Comunicados masivos de nuevas herramientas en la app.
     - **Alertas Operativas y al Comprador en Proformas y Ventas (`notificarClienteCompraConfirmada`, `notificarStaffNuevaProforma`, `notificarStaffNuevoPedido`):**
       - *Proforma de Evento:* Cuando un cliente registrado en el negocio y/o que proporcionó su número de WhatsApp genera una proforma de evento, se notifica (`IN_APP`, `PUSH`, `EMAIL`) a todos los **vendedores (`VENDEDOR` / `VENTAS` / `ASESOR`), operadores (`OPERADOR`) y administradores (`ADMINISTRADOR` / `SUPERADMIN`)** del negocio activo indicando qué usuario generó la proforma.
       - *Venta / Compra Realizada (Staff + Comprador):* Cuando un cliente concreta una compra o confirma un pedido pagado/transferido (checkout de tienda incluso en compras rápidas `< $50`, confirmación de orden de proforma, pago PLUX o pago Payphone):
         1. Se envía al **cliente comprador** su comprobante y confirmación de compra por **Correo Electrónico** (con número de Factura Electrónica SRI, clave de acceso y autorización cuando aplica, o aviso de verificación bancaria en transferencia) más alerta **In-App / Toast / Push** si está autenticado (`notificarClienteCompraConfirmada`).
         2. Se notifica (`IN_APP`, `PUSH`, `EMAIL`) a todos los **operadores (`OPERADOR`) y administradores (`ADMINISTRADOR` / `SUPERADMIN`)** del negocio activo indicando que se realizó una venta (`notificarStaffNuevoPedido`), operando sin requerir `service_role` en cliente/SSR mediante RPCs `SECURITY DEFINER` (`seg_fn_obtener_staff_negocio`, `seg_fn_emitir_notificaciones_internas`, `seg_fn_listar_mis_notificaciones`, `seg_fn_accion_mi_notificacion`) y bandeja transversal `@eco/notificaciones/api-usuario` + `CampanaNotificaciones` (con banner toast emergente en tiempo real).
     - **Promociones y Noticias:** Difusión de cupones y boletines informativos del negocio.
5. **Acciones Interactivas en Notificaciones, ID Visible y Gestión de Ciclo de Vida:**
   - **ID Único de Notificación Visible (`not_id`):** Toda tarjeta de notificación en el drawer de la campana (`CampanaNotificaciones.tsx`), el widget de panel (`WidgetNotificacionesCliente.tsx`), el toast flotante y el monitor administrativo (`MonitoreoNotificacionesUsuariosWidget.tsx`) muestra de forma visible su identificador único (`ID: <not_id>`) con botón de copiado rápido al portapapeles, permitiendo distinguir entre nuevas notificaciones y actualizaciones sobre la misma notificación.
   - **Aceptar (Confirmar Lectura):** Marca la notificación como leída con marca de tiempo precisa (`not_leido_en`), trasladándola inmediatamente a la pestaña de *Historial*.
   - **Posponer Alerta:** Permite al usuario posponer una notificación por lapsos predefinidos (3h, 6h, 12h, 24h) o personalizado en horas. La alerta permanece oculta y se reactiva automáticamente al vencer el tiempo límite (`not_pospuesta_hasta`).
   - **Eliminación Lógica y Pestaña de Eliminadas:** La eliminación de notificaciones (individual o masiva con `Limpiar`) es **estrictamente lógica** y se persiste tanto en `comun_seguridad.seg_usuario.usu_detalle_usuario` (`notificaciones_bandeja` y `propuestas_cambio_rol`) como en `comun_notificacion.not_registro` (incluyendo notificaciones sintéticas de citas `cita-asignada-abg-*` y propuestas de rol `prop-rol-*`), evitando que reaparezcan en `Todas` o `Sin leer` tras el refresco periódico. La sección de notificaciones y la campana disponen de una pestaña/filtro dedicado **"🗑️ Eliminadas"** donde el usuario puede consultar sus notificaciones descartadas y **Restaurarlas** cuando lo requiera.
6. **Widget de Monitoreo de Notificaciones por Usuario para Operadores y Administradores (`monitoreo_notificaciones_usuarios`):**
   - Módulo común y protegido en la consola de administración (`/panel/administrar?widget=monitoreo_notificaciones_usuarios` y en la Consola SuperAdmin) que permite a los Operadores y Administradores auditar las notificaciones recibidas por cualquier usuario del negocio.
   - **Identificación Clara de Remitente (Quién Envía) y Destinatario (Quién Recibe):**
     - **Remitente / Quién Envía:** Identifica con precisión si la notificación proviene de un usuario específico (ej. Postulante Abogado cargando contrato, Administrador emitiendo campaña) o del Sistema automatizado, mostrando su nombre, correo y etiqueta de tipo (`POSTULANTE`, `ADMINISTRADOR`, `SISTEMA`, `CLIENTE`).
     - **Destinatario / Quién Recibe:** Muestra el usuario objetivo, su nombre completo, correo electrónico e identificador único (`usuario_id`).
   - **Métricas y DataGrid Auditado:**
     - KPIs en tiempo real: Total, Pendientes, Confirmadas (Leídas), Pospuestas activas y Eliminadas lógicas.
     - Detalle exhaustivo por notificación: Remitente (Nombre, Correo, Tipo), Destinatario (Nombre, Correo, ID), Asunto, Canal, **Fecha exacta de confirmación/lectura**, **Tiempo y fecha límite de pospuesto**, **Estado de eliminación lógica con fecha** y botón de **Restaurar para el Usuario**.
     - Modal de detalle con comparación visual de fichas de Remitente y Destinatario, renderizado del HTML original y auditoría del ciclo de vida.
     - Filtros multicriterio por usuario específico (filtrando tanto como emisor o receptor), estado, canal y búsqueda libre en tiempo real.
7. **Aislamiento Estricto y Prohibición de Alertas de Staff a Clientes:**
   - Todo usuario con perfil activo de `CLIENTE` recibe **únicamente** sus propias notificaciones o comunicaciones públicas masivas. Bajo ninguna circunstancia un usuario con rol de cliente puede recibir alertas operativas de postulaciones de socios abogados, subidas de contratos ni eventos de staff.
   - Queda estrictamente prohibido asignar permisos de staff o superadmin mediante listas de correos hardcodeadas en código o bases de datos; la autorización se rige exclusivamente por `usu_superadmin_plataforma = true` y roles activos en `seg_membresia`.
8. **Preferencias del Usuario y Silenciado Temporal:**
   - El usuario puede ajustar en su panel (`/panel/notificaciones`) sus preferencias de recepción por canal (excepto para notificaciones críticas de seguridad o reseteo de clave).
   - **Silenciado por Tiempo (Mute Temporal):** El sistema permite al usuario silenciar las notificaciones por periodos configurables: *Hoy*, *Esta Semana*, *Este Mes* o *Rango Personalizado de Fechas*, reactivando los despachos automáticamente al vencer la vigencia.
9. **Matriz Estricta de Control de Acceso por Perfil:**
   - **SuperAdmin y Administrador de Negocio (`SUPERADMIN`, `ADMINISTRADOR`):** Tienen acceso total a la Consola Transversal de Emisión de Notificaciones (`/panel/emision-notificaciones`), al Widget de Monitoreo de Notificaciones por Usuario (`monitoreo_notificaciones_usuarios`) con visualización de quién envía y quién recibe, y a la Bitácora de Despacho.
   - **Operadores (`OPERADOR`, `AUXILIAR`):** Poseen acceso al Monitoreo de Notificaciones por Usuario para brindar soporte y verificar confirmaciones/pospuestos.
   - **Clientes y Roles Operativos (`CLIENTE`, `ABOGADO`, `TECNICO`, etc.):** **No poseen acceso a la consola de emisión ni a herramientas de auditoría global**. Únicamente tienen acceso a su vista propia de notificaciones recibidas, historial, eliminadas y configuración de preferencias (`/panel/notificaciones`).

### Criterios de Aceptación (Gherkin)
* **Escenario:** Usuario pospone una notificación y luego consulta eliminadas
  * **Dado que** un usuario recibe una notificación en su panel o toast en vivo.
  * **Cuando** presiona "Posponer 3h".
  * **Entonces** la notificación se oculta inmediatamente de los pendientes y se programa para volver a mostrarse trascurrido el tiempo.
  * **Y cuando** elimina lógicamente una notificación leída, esta se traslada a la pestaña "Eliminadas", permitiéndole restaurarla en cualquier momento.
* **Escenario:** Operador audita notificaciones de un usuario específico
  * **Dado que** un operador o administrador ingresa a `/panel/administrar?widget=monitoreo_notificaciones_usuarios`.
  * **Cuando** selecciona a un usuario en el filtro desplegable.
  * **Entonces** el sistema lista todas las notificaciones recibidas por dicho usuario con la fecha exacta de confirmación, tiempo de pospuesto y estado de eliminación lógica, permitiendo restaurarla si fue borrada por error.
* **Escenario:** Usuario con rol únicamente de Cliente intenta acceder a la consola de emisión
  * **Dado que** el usuario `kleber.toapanta@satcomla.com` está autenticado únicamente con el perfil `CLIENTE`.
  * **Cuando** ingresa a `/panel` o intenta navegar directamente a `/panel/emision-notificaciones`.
  * **Entonces** el sistema no muestra ningún botón de emisión en su panel y al ingresar a la URL despliega una pantalla de "Acceso Restringido", ofreciéndole un botón directo para consultar sus notificaciones recibidas (`/panel/notificaciones`).
* **Escenario:** Emisión de notificación segmentada por rol usando Editor WYSIWYG HTML
  * **Dado que** el `ADMINISTRADOR` de Tranqi accede al widget `emision_notificaciones`.
  * **Cuando** selecciona la audiencia `POR_ROL` (Perfil `ABOGADO`), redacta el mensaje utilizando la barra de herramientas del Editor WYSIWYG (aplicando negritas, listas e imágenes) y presiona "Enviar Notificación".
  * **Entonces** el sistema convierte y sanitiza el contenido, procesa el envío masivo únicamente a los usuarios con membresía `ABOGADO` en Tranqi y registra la campaña en la bitácora de despacho.
* **Escenario:** Conmutación entre Editor WYSIWYG HTML y Formato Markdown
  * **Dado que** un administrador redacta una notificación en el modo WYSIWYG visual.
  * **Cuando** hace clic en la pestaña "Formato Markdown (.md)".
  * **Entonces** el sistema convierte instantáneamente el contenido HTML formateado a su equivalente exacto en sintaxis Markdown (`.md`) para inspección o edición directa.
* **Escenario:** Vista previa interactiva de notificación Markdown/HTML
  * **Dado que** un administrador redacta una nueva notificación con el editor e inyecta la variable `{{nombre_usuario}}`.
  * **Cuando** conmuta a la pestaña "Vista Previa Live".
  * **Entonces** el sistema renderiza en tiempo real el diseño HTML simétrico al formato que recibirá el usuario en su correo y pantalla.
* **Escenario:** Despacho automático de notificación push y email al modificar perfil
  * **Dado que** un gestor asigna el perfil `TECNICO` a un usuario en FastFix.
  * **Cuando** se completa la transacción en `seg_fn_asignar_rol`.
  * **Entonces** el sistema envía automáticamente una notificación Push al dispositivo del usuario y un Correo informando de su nuevo perfil.

---

## PLT-014 — Motor de Cupones, Descuentos y Promociones

**Responsable:** **Jesus Navarrete**  

### Descripción
Motor centralizado de incentivos comerciales y códigos promocionales para todos los productos del ecosistema que comercialicen bienes o servicios (`PLT-009`).

### Reglas de Negocio
1. **Modalidades de Descuento:**
   - **Monto Fijo ($):** Descuento directo en la moneda local sobre el total.
   - **Porcentaje (%):** Descuento porcentual aplicable al total del carrito o a ítems específicos.
2. **Reglas de Aplicación y Restricciones:**
   - **Vigencia:** Fecha y hora exacta de inicio y fin.
   - **Monto Mínimo:** Restricción opcional de valor mínimo de compra para activar el cupón.
   - **Límites de Uso:** Límite máximo de canjes globales y límite máximo de canjes por usuario (`seg_usuario`).
3. **Aislamiento Multitenant:**
   - Cada cupón pertenece a un negocio específico (`com_negocio`); un código de Tinkay es inválido en FastFix o Tranqi.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Canje exitoso de cupón de descuento por monto mínimo
  * **Dado que** un cliente ingresa un cupón de 10% de descuento en el checkout de Tinkay.
  * **Cuando** el total de su carrito supera el monto mínimo configurado.
  * **Entonces** el sistema aplica el descuento, recalcula el total y registra el uso del cupón.

---

## PLT-015 — Sistema Transversal de Calificaciones, Reseñas y Reputación

**Responsable:** **Jesus Navarrete**  

### Descripción
Módulo unificado para capturar valoraciones (1 a 5 estrellas) y comentarios sobre servicios prestados (FastFix, Tranqi) o productos entregados (Tinkay, Margaritas).

### Reglas de Negocio
1. **Garantía de Cliente / Comprador Verificado (*Verified Purchase*):**
   - Únicamente los usuarios que hayan completado una transacción o servicio real verificado en el sistema pueden emitir una valoración y reseña.
2. **Estructura de la Reseña:**
   - Calificación cuantitativa (1 a 5 estrellas), comentario de texto libre y etiquetas rápidas de calidad (ej. *Puntualidad*, *Excelente acabado*, *Atención amable*).
3. **Moderación y Respuesta Oficial:**
   - Publicación transparente. El Administrador del negocio posee la facultad de emitir una respuesta oficial pública visible debajo de la reseña y reportar contenido ofensivo.
4. **Cálculo de Reputación:**
   - El sistema calcula y actualiza automáticamente el promedio ponderado de calificación y total de reseñas para mostrarlos en las vitrinas públicas del negocio.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Emisión de reseña por comprador verificado
  * **Dado que** un usuario completó un servicio de reparación en FastFix.
  * **Cuando** accede al detalle de su servicio finalizado y envía una calificación de 5 estrellas con comentario.
  * **Entonces** el sistema valida la transacción real, publica la reseña y recalcula la calificación promedio del técnico.

---

## PLT-016 — Gestión de Archivos, Evidencias y Supabase Storage Standard

**Responsable:** Kleber Toapanta  

### Descripción
Estándar centralizado de almacenamiento de objetos, documentos, evidencias y medios digitales en Supabase Storage, estructurado para garantizar organización multitenant, seguridad RLS y persistencia de larga duración.

### Reglas de Negocio
1. **Estructura Jerárquica Obligatoria de Directorios (Storage Hierarchy):**
   Todo archivo u objeto almacenado en Supabase Storage debe estructurarse estrictamente bajo el siguiente patrón de rutas:
   `[bucket]/[codigo_negocio]/[categoria_uso]/[yyyy-mm]/[uuid_archivo].[ext]`
   - `bucket`: Bucket de almacenamiento (`comun-publico` o `comun-privado`).
   - `codigo_negocio`: Identificador del negocio (`TRANQ`, `FFH`, `TNK`, `MRG`, `PLT`).
   - `categoria_uso`: Subcarpeta por propósito (`documentos-legales`, `evidencias-tecnicas`, `catalogo-productos`, `fotos-entrega`, `avatares-perfil`).
   - `yyyy-mm`: Año y mes de carga para optimización de particionamiento y navegación de larga duración.
   - `uuid_archivo`: Nombre único e inmutable (UUID v4) para evitar colisiones y sobrescrituras accidentales.

   *Ejemplo Privado:* `comun-privado/TRANQ/documentos-legales/2026-07/9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d.pdf`  
   *Ejemplo Público:* `comun-publico/TNK/catalogo-productos/2026-07/a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg`

2. **Tipos de Buckets y Políticas de Seguridad RLS:**
   - **Bucket Público (`comun-publico`):** Diseñado para contenido de vitrina (catálogo `PLT-009`, imágenes de locales `PLT-008`, avatares públicos). Lectura anónima global; escritura restringida a roles autorizados (`ADMINISTRADOR`, `OPERADOR`).
   - **Bucket Privado Cifrado (`comun-privado`):** Diseñado para información sensible o privada (documentos legales de Tranqi, fotografías de inspección técnica de FastFix, comprobantes SRI de `PLT-006`). Lectura y escritura estrictamente protegidas por políticas RLS sobre `storage.objects`. Acceso exclusivo mediante **URLs firmadas de vida corta (máximo 15 minutos)** emitidas tras verificar la propiedad o rol del usuario.
3. **Persistencia de Larga Duración y Ciclo de Vida (Retention & Lifecycle):**
   - **Retención Inalterable:** Archivos con valor legal o tributario (comprobantes SRI, evidencias de causas legales, contratos) se marcan con bandera de retención inalterable para garantizar su disponibilidad por el tiempo exigido por la ley.
   - **Optimización Previa a la Subida:** Toda imagen subida se procesa en cliente/servidor para conversión automática a formato **WebP** y compresión optimizada, reduciendo el consumo de ancho de banda y almacenamiento sin degradar la calidad visual.
   - **Validación Estricta de Formatos y Pesos:** Validación en servidor del tipo MIME y límite de tamaño máximo según la categoría de uso (ej. máx. 5MB para imágenes, 20MB para documentos PDF).

### Criterios de Aceptación (Gherkin)
* **Escenario:** Carga de documento privado en estructura jerárquica
  * **Dado que** un usuario adjunta un PDF de identidad en el portal de Tranqi.
  * **Cuando** se completa la subida a Storage.
  * **Entonces** el archivo se guarda en el bucket `comun-privado/TRANQ/documentos-legales/2026-07/{uuid}.pdf` y solo es accesible mediante URL firmada de vida corta.

---

## PLT-017 — Gestión de Sesiones Activas y Revocación Remota de Dispositivos

**Responsable:** Kleber Toapanta  

### Descripción
Módulo de auditoría de seguridad y control de accesos en el panel del usuario (`/panel/seguridad`) para gestionar dispositivos conectados a su cuenta única (`PLT-001`).

### Reglas de Negocio
1. **Listado de Sesiones Activas:**
   - Visualización clara de todos los dispositivos y navegadores con sesión activa en el ecosistema, incluyendo: navegador, sistema operativo, tipo de dispositivo (móvil / escritorio), dirección IP aproximada y fecha/hora de última actividad.
   - Indicador explícito de "Sesión Actual".
2. **Cierre de Sesión Remoto (Revocación de Tokens):**
   - Opción "Cerrar sesión en otros dispositivos" que revoca de inmediato los refresh tokens en Supabase Auth de las demás sesiones activas, forzando la reautenticación remota sin cerrar la sesión en el dispositivo actual.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Revocación remota de sesiones
  * **Dado que** un usuario nota una sesión activa en un navegador desconocido desde su panel de seguridad.
  * **Cuando** hace clic en "Cerrar sesión en otros dispositivos".
  * **Entonces** el sistema invalida los tokens de los demás dispositivos y solo mantiene activa su sesión actual.

**Estado:** regla 2 (revocación remota de refresh tokens) pendiente. Regla 1 (listado de accesos) tiene un primer building block ya implementado y verificado — ver `PLT-018`, que registra IP/User-Agent en cada login pero todavía no distingue "sesión activa" de "acceso histórico" ni puede revocar tokens.

---

## PLT-018 — Historial de Accesos y Saludo Personalizado

**Responsable:** Kleber Toapanta  

### Descripción
Todo usuario registrado puede ver sus últimos accesos (dispositivo/navegador aproximado y fecha) desde su panel, y el sistema lo saluda de forma distinta según cuánto tiempo pasó desde su visita anterior. Es el primer building block de `PLT-017` — un registro histórico simple, no un listado de sesiones activas ni revocación de tokens (eso sigue pendiente en `PLT-017`).

### Reglas de Negocio
1. **Registro automático en cada inicio de sesión:** cualquier login exitoso (correo/contraseña, confirmación de registro con sesión inmediata, o Google OAuth) e **intentos fallidos de autenticación** (contraseña errónea, OTP vencido o cuenta bloqueada) registran automáticamente una fila con fecha/hora, IP, User-Agent, dispositivo y el estado/motivo del intento.
2. **Visibilidad y Controles del Administrador:** un usuario regular (`CLIENTE`) únicamente puede ver su propio historial de accesos. El `ADMINISTRADOR` de negocio posee una vista consolidada en la consola administrativa para supervisar el historial de **intentos fallidos, logins exitosos, sesiones activas y dispositivos vinculados** de los miembros del negocio para auditoría de seguridad.
3. **Saludo por antigüedad del acceso anterior:** el panel saluda distinto según el tiempo transcurrido desde el penúltimo acceso (mismo día, última semana, último mes, más de un mes) — el primer acceso de una cuenta nueva no dispara un saludo especial (lo cubre la pantalla de bienvenida, `PLT-001` regla 2).
4. **Aislado por negocio:** cada inicio de sesión registra el código canónico del negocio en `acc_detalle_acceso.negocio`, y tanto `/panel/cuenta` como el saludo personalizado consultan exclusivamente los accesos de ese negocio para no exponer actividad de otras empresas del ecosistema.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Saludo distinto en un reingreso el mismo día
  * **Dado que** un usuario inició sesión hace 2 horas y vuelve a entrar ahora.
  * **Cuando** llega a su panel.
  * **Entonces** ve un saludo tipo "Hola de nuevo, {nombre}", no el saludo genérico de primera vez.
* **Escenario:** Historial visible en Mi cuenta
  * **Dado que** un usuario ha iniciado sesión 3 veces desde 2 dispositivos distintos.
  * **Cuando** entra a "Mi cuenta".
  * **Entonces** ve una lista con los 3 accesos, cada uno con una etiqueta de dispositivo legible y su fecha/hora.

**✅ Implementado (2026-07-27)** y verificado de punta a punta contra el proyecto real, en las 4 apps. **Implementación técnica:** ver [`especificacion-tecnica.md`](especificacion-tecnica.md) §1.4.

---

## PLT-019 — Reclutamiento, Bolsa de Empleo y Presentación de Equipo ("Nuestro Equipo & Únete al Equipo")

**Responsable:** Kleber Toapanta  

**✅ Implementado (2026-08-05)** y verificado de punta a punta en el ecosistema (esquema `comun_reclutamiento`, migraciones, RLS, notificaciones multicanal y widgets administrativos).

### Descripción
Proporciona la infraestructura unificada para exhibir al equipo de trabajo verificado en la portada de cada negocio y capturar postulaciones continuas de talento (socios profesionales, contratistas, técnicos independientes, repartidores y personal operativo). Integra un motor dinámico de ofertas de empleo en formato Markdown/HTML y un flujo de postulación seguro protegido por autenticación obligatoria y consentimiento de protección de datos.

### Reglas de Negocio
1. **Widget Público "Nuestro Equipo":**
   - Presente en las landings/index de cada aplicación (`TRQ-002`, `FFH-002`, `TNK-002`, `MRG-002`), estilizado según `maqueta-equipo.html`.
   - Se alimenta únicamente de miembros aprobados y verificados (`VISIBLE_PUBLICO = true`) de las tablas del negocio (`trq_abogado`, `ffh_tecnico`, `tnk_personal`, `mrg_personal`).
   - Expone la foto o silueta/iniciales, cargo, provincia/zona de atención, años de experiencia e insignia de título o credencial verificada.
2. **Requisito Obligatorio de Autenticación (`PLT-001`):**
   - Para postular a cualquier vacante o enviar una solicitud de socio/técnico, el usuario **debe estar autenticado obligatoriamente como cliente/usuario base** (`comun_seguridad.seg_usuario`).
   - Si un visitante no autenticado hace clic en "Postular" o "Enviar Solicitud", el sistema despliega el modal de inicio de sesión / registro ultra-fluido (`PLT-001`) y retoma el flujo automáticamente tras autenticarse.
3. **Modalidad Dual de Postulación ("Súmate al Equipo"):**
   - **Ruta A — Solicitud de Socio / Profesional / Contratista:** Formulario estructurado para registro especializado (Abogados en Tranqi, Contratistas y Técnicos en FastFix).
   - **Ruta B — Bolsa de Empleo / Vacantes Dinámicas:** Convocatorias internas administrables (Secretarias, Asistentes Jurídicos, Mensajeros, Repartidores, Floristas, Soporte Operativo).
4. **Administración Dinámica de Vacantes (`gestion_vacantes`):**
   - El Administrador/SuperAdmin gestiona la oferta de empleo desde la consola administrativa.
   - **Campos de Vacante:** Título del cargo, tipo de contrato, estado (`PUBLICADA`, `PAUSADA`, `CERRADA`), fecha de expiración y descripción detallada en formato **Markdown (`.md`) o HTML** mediante editor WYSIWYG.
   - **Switches de Notificación por Vacante:** Cada vacante cuenta con opciones independientes de alerta:
     - `[x] Notificar por Correo Electrónico (Email)` al Administrador ante cada nueva postulación.
     - `[x] Notificar por Alerta Push (Web / Mobile)` al Administrador ante cada nueva postulación.
5. **Términos y Condiciones Legales de Talentos en Markdown (`.md`):**
   - La plataforma incluye un módulo de **Términos y Condiciones de Reclutamiento y Privacidad de Talentos (en Markdown `.md`)**, editable desde la consola (`PLT-008`).
   - El formulario de postulación despliega obligatoriamente la casilla de consentimiento conforme a la Ley Orgánica de Protección de Datos Personales (LOPDP Ecuador):
     - `[x] Autorizo el tratamiento de mis datos personales y almacenamiento de mi Hoja de Vida según los Términos de Talentos.`
6. **Formulario Ágil de Postulación y Subida de Archivos (`PLT-016`):**
   - Datos autocompletados desde el perfil del usuario (`PLT-001`): Nombres, Apellidos, Correo y WhatsApp.
   - **Carga Obligatoria de CV / Hoja de Vida:** Archivo en formato PDF o Word (máx. 10 MB).
   - **Carga Múltiple de Documentos Adjuntos (Límite Estricto):** Subida de certificados, títulos, licencias o fotos (PDF, PNG, JPG, DOCX). Se establece un **límite estricto de máximo 3 documentos adjuntos** por solicitud y un **tamaño máximo acumulado de 10 MB** por archivo.
   - Almacenamiento seguro en Supabase Storage Privado (`comun-privado/[NEGOCIO]/postulaciones/[YYYY-MM]/...`).
7. **Notificación de Confirmación Automática al Postulante y Alerta a Administradores (`PLT-013`):**
   - **Al Postulante:** Tras enviar la postulación, el sistema despacha inmediatamente un correo transaccional de confirmación al candidato vía SMTP propio del negocio (`PLT-008`), indicando que sus documentos fueron recibidos exitosamente.
   - **A los Administradores:** De forma automática e inmediata, el sistema genera y despacha una **notificación Push y un Correo Electrónico (Email)** a todos los usuarios administradores (`ADMINISTRADOR` / `SUPERADMIN`) del negocio notificando la llegada del nuevo postulante con enlace directo a su expediente.
8. **Protección Anti-Spam y Rate Limiting:**
   - Trampa silenciosa **Honeypot** + límite de seguridad de máximo 3 postulaciones por usuario/IP por hora.
9. **Consola Administrativa de Postulaciones (`gestion_postulaciones`):**
   - DataGrid interactivo de 2 capas (`PLT-011`) que lista todas las solicitudes recibidas.
   - Estados de postulación: `NUEVO` (badge destacado), `EN_REVISION`, `ENTREVISTADO`, `APROBADO`, `RECHAZADO`.
   - Visor de candidatos con previsualización/descarga de CV y documentos adjuntos mediante URLs firmadas de vida corta (`PLT-016`).
   - **Aprobación Directa:** Botón para otorgar el perfil o membresía correspondiente al candidato aceptado.

### Criterios de Aceptación (Gherkin)
* **Escenario:** Postulante no autenticado intenta aplicar a una vacante
  * **Dado que** un visitante no registrado examina la bolsa de empleo en la landing de Tranqi y hace clic en "Postular" para Asistente Jurídico.
  * **Cuando** intenta enviar el formulario.
  * **Entonces** el sistema interrumpe la acción solicitando inicio de sesión o registro rápido (`PLT-001`), y una vez autenticado le permite adjuntar su Hoja de Vida y enviar la solicitud.
* **Escenario:** Notificación al Administrador y al Postulante tras recibir una postulación
  * **Dado que** una vacante tiene activado el interruptor de notificación por Email.
  * **Cuando** un usuario autenticado completa su postulación aceptando los Términos en Markdown.
  * **Entonces** el sistema guarda los adjuntos en Supabase Storage, genera la notificación Push e Email al Administrador y despacha un correo de confirmación automática al postulante.
* **Escenario:** Gestión y aprobación de postulante desde la consola administrativa
  * **Dado que** el Administrador accede al widget `gestion_postulaciones` en FastFix.
  * **Cuando** revisa el expediente de un postulante a Técnico, descarga su CV y presiona "Aprobar Postulante".
  * **Entonces** el sistema actualiza el estado a `APROBADO`, habilita su perfil en la empresa (`PLT-003`) y notifica al usuario del resultado favorable.

---

## PLT-020 — Agenda, Disponibilidad, Citas y Consulta Telemática

**Responsable:** Kleber Toapanta  

### Descripción
Motor centralizado y transversal de disponibilidad horaria, franjas recurrentes, excepciones/bloqueos, anti-solape criptográfico/relacional (`btree_gist`), reserva de encuentros y videoconsultas seguras. Aplica a profesionales y técnicos de todos los negocios del ecosistema: Abogados en Tranqi (`TRQ-ABG-004`, `TRQ-CLI-001`), Técnicos e inspectores en FastFix Home (`FFH-TEC-004`) y consultores especializados.

### Reglas de Negocio

1. **Separación Arquitectónica de 2 Capas (Plataforma vs. Negocio):**
   - **Capa Transversal de Plataforma (`comun_agenda`):** Aloja la disponibilidad abstracta y el motor de huecos compartible entre abogados (`tranqi`), técnicos (`fastfix`) o consultores.
     - `age_profesional`: 1 fila por `(agp_usuario_id, agp_negocio)`. Almacena parámetros operativos: `agp_zona_horaria` (IANA string, default `'America/Guayaquil'`, previniendo descalces con Galápagos UTC-6), `agp_duracion_min` (15..240), `agp_holgura_min`, `agp_antelacion_minima_horas`, `agp_horizonte_dias`, `agp_modalidades` (`text[]`), `agp_acepta_derivacion` (boolean para pool de escalado), `agp_configurada_en` (timestamp de onboarding, si es null el profesional no figura disponible: falla cerrado).
     - `age_franja`: Horas operativas recurrentes por día de la semana (`fra_dia_semana` 0..6 donde 0 es Domingo). `fra_hora_inicio` y `fra_hora_fin` se almacenan en `time` local a propósito: "martes de 09:00 a 13:00" es una regla del despacho que sobrevive a husos horarios; la conversión a instantes `timestamptz` se realiza al proyectar los huecos.
     - `age_bloqueo`: Excepciones puntuales (`blq_inicio_en`, `blq_fin_en` en timestamptz, motivo, origen `'manual' | 'audiencia' | 'sincronizado'`).
     - `age_tipo_cita`: Catálogo de tipos de encuentro por negocio (`tci_codigo`, `tci_nombre`, `tci_duracion_min`, `tci_modalidad_permitida`, `tci_producto_id` vinculado a `comun_comercio`, `tci_activo`).
     - `age_reserva`: Ocupación abstracta de un profesional en un rango (`res_inicio_en`, `res_fin_en` NOT NULL, `res_estado` in `'propuesta', 'confirmada', 'cancelada', 'realizada', 'no_asistio'`).
   - **Aislamiento y Privacidad en RLS:** Ningún usuario `authenticated` puede hacer `SELECT` sobre `age_reserva` o `age_bloqueo` ajenos. La disponibilidad de un profesional solo se expone a través de la función RPC `age_fn_huecos_disponibles()`, la cual retorna únicamente franjas libres desprovistas de motivos, nombres de clientes o identificadores de casos.
   - **Capa Especializada de Negocio (`tranqui_legal.trq_cita`, `fastfix_mantenimiento.ffh_visita_tecnica`):** Aloja los datos de dominio específicos: motivo legal, materia, expediente/caso judicial, dictamen, informe de reparación y enlace a la sala de videoconsulta. El vínculo se realiza mediante clave foránea `cit_reserva_id -> age_reserva(res_id)`.

2. **Garantía Estricta de Anti-Solape en Base de Datos (`btree_gist`):**
   - Para prevenir colisiones por concurrencia y citas duplicadas, la tabla `comun_agenda.age_reserva` implementa una restricción de exclusión física inalterable:
     ```sql
     create extension if not exists btree_gist;
     alter table comun_agenda.age_reserva add constraint age_reserva_sin_solape
       exclude using gist (
         res_profesional_id with =,
         tstzrange(res_inicio_en, res_fin_en) with &&
       ) where (res_eliminado_en is null and res_estado in ('propuesta', 'confirmada'));
     ```
   - La base de datos es la única fuente de verdad; ninguna condición de carrera en el frontend o asistente puede provocar solapamiento de horarios. `res_fin_en` es `NOT NULL` obligatorio desde su origen.

3. **Funciones RPC Transaccionales del Motor de Agenda (`comun_agenda`):**
   - `age_fn_huecos_disponibles(profesional_id, desde, hasta, tipo_cita_id)`: Genera los slots disponibles proyectando franjas según `agp_zona_horaria`, restando reservas activas (`propuesta`/`confirmada`), bloqueos y holguras; descartando huecos fuera de la antelación mínima u horizonte máximo. Falla cerrado si `agp_configurada_en` es nulo.
   - `age_fn_configurar_agenda(config jsonb, franjas jsonb)`: Reemplaza atómicamente la configuración del profesional en sesión y sus franjas horarias.
   - `age_fn_bloquear(inicio, fin, motivo)`: Registra bloqueos puntuales en el calendario.

4. **Paquete Compartido de Dominio (`packages/agenda` — `@eco/agenda`):**
   - Concentra el motor de cálculo de huecos, esquemas Zod y validaciones de dominio.
   - Libre de dependencias de `next/*` y de estilos visuales específicos, garantizando portabilidad hacia web, backend y apps nativas Capacitor.

5. **Articulación Comercial Obligatoria con `comun_comercio` (PLT-009 / PLT-014):**
   - **Cita como Producto Facturable:** Toda cita formal es un producto de tipo `SERVICIO` en el catálogo unificado (`com_producto` / `com_variante`), con Base Imponible, tarifa de IVA (15%) y PVP expresado en **centavos enteros de USD** (`05-manejo-monetario-y-valores.md`).
   - **Exoneración por Plan Activo (Suscripción):** Si el cliente posee una suscripción activa (`com_suscripcion.sub_estado = 'ACTIVA'`) en el negocio que incluya consultas (ej. *Plan Jurídico Mensual Tranqi*), el costo es **$0.00** (`cit_modalidad_cobro = 'CUBIERTO_POR_PLAN'`) y la cita se confirma de forma inmediata sin solicitar tarjeta de crédito ni pasar por pasarela.
   - **Cupones de Descuento o Consulta Gratuita (`com_cupon` / `com_cupon_uso`):**
     * Si el usuario aplica un cupón del 100% de descuento (ej. `CONSULTA_GRATIS`, `PRIMERA_CITA`), el saldo es **$0.00** (`cit_modalidad_cobro = 'CUPON_GRATIS'`), consumiendo el cupón y confirmando la reserva.
     * Si el cupón es de descuento parcial (porcentual o monto fijo), se deduce en centavos de la Base Imponible y se cobra únicamente el saldo restante.
   - **Convenios y Billetera B2B2C (`com_convenio_empresa` / `com_billetera`):** Permite subsidios corporativos o copago mediante saldo de billetera virtual.
   - **Pasarela en Línea (Payphone / Paymentez):** Si el monto final liquidado es superior a $0.00, se abre la Cajita de Pagos de Payphone (`com_pasarela_configuracion`). La reserva se mantiene temporalmente como `'propuesta'` por 15 minutos; al validarse la confirmación server-to-server (`/api/confirm`), la Server Action registra el pago en `com_transaccion_pago` y conmuta la cita a `'confirmada'`.

6. **Consulta Rápida con ARIA y Escalado Asistido:**
   - ARIA atiende consultas preliminares y orientación general sin costo (`trq_consulta_rapida`).
   - **Límite Ético y Legal:** El prompt del agente estipula que ARIA orienta pero **no patrocina ni emite dictámenes vinculantes**.
   - **Escalado Asistido:** Cuando la consulta requiere análisis documental, plazos o patrocinio judicial, ARIA clasifica la materia, identifica profesionales habilitados y emite un bloque estructurado de opciones en el chat (`tranqi:opciones`) con tarjetas interactivas de horarios disponibles para agendamiento directo.

7. **Videoconsulta Telemática Segura (Google Meet):**
   - Para citas virtuales, la plataforma genera el enlace de **Google Meet** mediante la API de Google Calendar sobre el calendario del profesional, conforme a la decisión de negocio validada (`decisiones-validadas-negocio.md` §2.A.9). Las credenciales viven cifradas en Supabase Vault por profesional (`PLT-008`), nunca en tabla: un refresh token da acceso al calendario entero.
   - **La agenda no depende de un tercero para funcionar.** Si Google falla o el profesional aún no ha conectado su calendario, la cita se agenda igual y el enlace queda pendiente hasta que conecte o el operador lo pegue.
   - No se almacenan URLs públicas sin protección de RLS. El enlace se entrega exclusivamente a las partes de la cita (cliente y profesional asignado) dentro de la ventana de acceso: desde **10 minutos antes** de la hora de inicio hasta **30 minutos después** de la hora de fin.


8. **Despachador Universal de Alertas e Independencia de Infraestructura (Portabilidad Linux / Vercel):**
   - Los recordatorios automáticos de cita (notificaciones a **24 horas** y a **1 hora** previas al encuentro) se diseñan para operar de forma idéntica en cualquier entorno de despliegue, **garantizando portabilidad total si el ecosistema migra de Vercel a servidores Linux propios**:
     - **Idempotencia Transaccional en Base de Datos:** Cada cita posee los campos de control `cit_recordado_24h_en` y `cit_recordado_1h_en` (timestamptz). El despachador solo procesa citas con flag nulo en su respectiva ventana temporal y marca el timestamp en la misma transacción. Si el proceso se invoca varias veces seguidas, jamás duplica una alerta.
     - **Lógica de Despacho Desacoplada:** El núcleo del despachador reside en una función de servicio en `packages/notificaciones` y se expone a través de un endpoint HTTP seguro `POST /api/cron/despachador-alertas` protegido con cabecera `Authorization: Bearer CRON_SECRET` (o como script CLI `node scripts/despachar-alertas.mjs`).
     - **Mecanismos de Ejecución Soportados sin Modificar Código:**
       1. *En Vercel (PaaS actual):* Tarea programada en `vercel.json` que dispara una petición HTTP periódica (cada 15 minutos) hacia `/api/cron/despachador-alertas`.
       2. *En Servidor Linux Propio (VPS, Ubuntu/Debian, Docker, Kubernetes):* 
          - Tarea programada en `cron` de Linux (`/etc/cron.d/despachador-alertas`):
            `*/15 * * * * curl -s -X POST -H "Authorization: Bearer $CRON_SECRET" https://app.dominio.com/api/cron/despachador-alertas`
          - Proceso en segundo plano gestionado con `PM2` o contenedor Docker con temporizador interno (`node-cron`).
          - O temporizador nativo `systemd` (`despachador-alertas.timer`).
       3. *En Supabase Nativo:* Tarea periódica con extensión `pg_cron` invocando Edge Function o webhook HTTP vía `pg_net`.
     - **Cero Dependencia de Vendor:** Abandonar Vercel y desplegar en Linux propio requiere únicamente activar la línea de `curl` en el crontab del servidor Linux, sin alterar una sola línea de código fuente del ecosistema.

9. **Widget Universal en Panel Profesional (`citas_programadas`):**
   - Registrado en `seg_widget` bajo la categoría `PANEL_PROFESIONAL` (`PLT-011` regla 8) y sembrado para los roles profesionales de todos los negocios (`ABOGADO` en Tranqi, `TECNICO` en FastFix).

10. **Políticas de Cancelación, Reagendamiento y Reembolsos:**
    - Marco contractual formalizado en [`politica-cancelacion-reagendamiento-citas.md`](../../politicas/politica-cancelacion-reagendamiento-citas.md).
    - **Reagendamiento Parametrizable ($N$):** Cada negocio configura el límite de reprogramaciones por cita (por defecto **1**, controlado con `cit_reagendamientos_restantes`).
    - **Regla Estricta para Consultas Gratuitas o Cupones:** Las citas de cortesía o cubiertas al 100% por cupones promocionales (`CUPON_GRATIS`) **NO TIENEN DERECHO A REAGENDAMIENTO**. Si el cliente cancela o no asiste, el beneficio se considera consumido y el cupón expira.
    - **Antelación Mínima y Reembolsos Porcentuales ($X$ horas / $X\%$):**
      * Cancelación oportuna ($\ge X$ horas antes de la cita, por defecto 12h o 24h): Otorga derecho a reembolso de un **$X\%$ del valor pagado** (por defecto 80% o configurable en `cfg_negocio`), acreditable en saldo a favor en Billetera virtual o reversión de pasarela. El porcentaje retenido compensa gastos operativos y reserva del profesional.
      * Cancelación tardía (< $X$ horas) o inasistencia (*No-Show* tras 15 minutos de tolerancia): **0% de reembolso**.
    - **Consentimiento Obligatorio del Cliente:** Previo a la confirmación (web, pasarela o bot ARIA), el cliente debe aceptar explícitamente estas condiciones, registrando `cit_politica_aceptada_en` (timestamp) y `cit_politica_version` inmutablemente.

11. **Agendamiento y Modificación Manual por Operadores del Negocio:**
    - Se habilita la facultad de gestión manual asistida para roles `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN` en el widget de Citas:
      * **Agendamiento Manual:** Selector de Cliente/Usuario (`seg_usuario`) + Selector de Socio Profesional (`age_profesional`) + Selección de Horario/Modalidad, marcando `cit_origen = 'operador'`.
      * **Modificación Manual de Cita:** Permite reubicar fecha/hora, cambiar modalidad o reasignar profesional ante fuerza mayor, operando con independencia del límite $N$ del cliente y auditando la acción en `comun_auditoria.aud_registro`.


12. **Privacidad de la agenda ajena.** La disponibilidad de un profesional se expone únicamente como **huecos libres**, nunca como el detalle de lo ocupado. Ningún cliente puede leer las reservas de un profesional ni deducir con quién se reúne.

13. **Configuración asistida por ARIA (`PLT-004`).** El asistente del profesional detecta que no tiene agenda configurada y la levanta conversando: días, horario, duración, modalidad y antelación. Al terminar **repite el resumen y exige confirmación explícita** antes de escribir. Ninguna herramienta de IA escribe agenda ni reserva citas sin ese consentimiento en el hilo.

14. **Aislamiento multitenant.** Cada negocio opera sobre su propio subconjunto de `comun_agenda` identificado por negocio dueño. Una persona que sea profesional en dos negocios tiene una configuración por negocio, pero **una sola línea temporal de ocupación**: no puede duplicarse.

15. **Horarios de Atención por Defecto del Negocio (Telemático y Oficina), Fechas Exactas Diferenciadas, Cupo Máximo por Fecha/Hora y Triaje con ARIA (`comun_agenda.age_config_negocio` / `disponibilidad_abogados` / `horarios_atencion_agenda`):**
    - **Horario Laborable Normal Editable por Modalidad:** Los roles `OPERADOR`, `ADMINISTRADOR` y `SUPERADMIN` configuran en `comun_agenda.age_config_negocio` (widgets `disponibilidad_abogados` y `horarios_atencion_agenda` en `panel_agendamiento`) el horario laborable normal por defecto para **consultas telemáticas** (`cgn_franjas_virtual`) y un horario laborable independiente para **consultas en oficina / presenciales** (`cgn_franjas_presencial`), así como la especialidad por defecto (`materia_defecto_nombre`, p. ej. `Civil`).
    - **Horarios Diferenciados por Fechas Exactas (`cgn_fechas_especiales`):** Permite ingresar fechas exactas (`YYYY-MM-DD`, p. ej. Navidad `2026-12-25`, Nochebuena, Fin de Año o feriados) con un horario diferenciado que reemplaza al horario semanal por defecto en esa fecha específica (por ejemplo: en Navidad habilitar únicamente teleconsultas de `08:00` a `16:00` con oficina cerrada, o declarar cierre total del día).
    - **Parámetro de Cupo Máximo de Citas en la misma Fecha/Hora (`cgn_max_citas_simultaneas`):** Define el número máximo de citas simultáneas permitidas en el mismo bloque de fecha y hora dentro del horario configurado (por defecto **`1` sola cita**). El motor (`age_fn_huecos_negocio_defecto` y `trq_fn_reservar_cita`) descuenta las citas activas en esa fecha/hora y cierra automáticamente el turno cuando se alcanza el cupo configurado.
    - **Modos Evolutivos de Capacidad (`modo_capacidad`):** Soporta tres estrategias seleccionables por el operador: (1) *Horario y Cupo Base del Negocio* (`fijo_negocio`, activo por defecto mientras se incorporan horarios de socios abogados), (2) *Híbrido Inteligente* (`hibrido_abogados`, garantiza el cupo base del negocio y suma cupos adicionales cuando más socios abogados verificados abren turno en esa hora) y (3) *Exclusivo Socios Abogados* (`solo_abogados`).
    - **Clasificación Automática de Especialidad por ARIA y Pago Confirmado:** En `/panel/agendar`, **ARIA** analiza la necesidad del cliente en lenguaje natural y asigna la especialidad (`trq_materia`, o `Civil` por defecto). Si no hay socio abogado asignado en ese instante, la cita se confirma con el pago (`cit_cobertura = 'pagada'`, `cit_estado = 'confirmada'`, `cit_asignacion = 'contingencia'`) y pasa a la mesa de asignaciones conservando su cupo reservado.

16. **Visibilidad de Contacto del Cliente (WhatsApp/Celular), Tracking en Línea de Tiempo, Cambio de Hora hasta 1h antes y Sincronización Automática de Calendario por Correo (`.ics` RFC 5545 + Agenda Institucional):**
    - **Contacto Directo del Cliente (Celular / WhatsApp):** El profesional asignado y los operadores visualizan en la tarjeta de la cita el correo, cédula y celular/WhatsApp del cliente (`usu_whatsapp`), con botones directos a **WhatsApp** (`wa.me` con mensaje pre-llenado) y **Llamada** (`tel:`), además de edición en línea del número de celular si el cliente aún no lo había registrado.
    - **Cambio de Fecha/Hora Libre hasta 1 Hora Antes + Comentario Obligatorio:** El profesional y el cliente pueden modificar la fecha/hora de la cita libremente hasta **1 hora antes** de la hora de inicio pactada (`inicioMs - ahoraMs >= 3600000`), exigiendo obligatoriamente un **comentario/motivo** que queda registrado en el Tracking. El profesional dispone además de la acción combinada **"Cambiar Hora y Confirmar"** (`reagendar_y_aceptar`) para acordar un nuevo horario con el cliente por WhatsApp y dejar la cita confirmada en un solo paso.
    - **Tracking Unificado en Línea de Tiempo (Todos los Roles):** El historial de eventos de la cita se denomina **`Tracking`** y se presenta para los 3 roles (`CLIENTE`, `ABOGADO`, `OPERADOR`) como una **Línea de Tiempo vertical** cronológica con nodos cromáticos por tipo de evento, rol del actor, fecha/hora (`America/Guayaquil`), comentario obligatorio y formulario para añadir notas de seguimiento en tiempo real.
    - **Agendamiento y Actualización Automática de Agendas por Correo (`.ics` RFC 5545 / iTIP) + Agenda Institucional:**
      * Todo correo transaccional de cita (creación, asignación de profesional, confirmación, cambio de fecha/hora o cancelación) adjunta un archivo estándar `cita-tranqi-<id>.ics` (`text/calendar; charset=utf-8; method=REQUEST` o `method=CANCEL`) e incluye botones de 1 clic para **Google Calendar**, **Outlook / Office 365** y **Descargar `.ICS`** (`/api/agenda/ics`).
      * **Administración Automática de Cambios de Horario (`UID` invariante + `SEQUENCE` incremental):** Cada cita mantiene un identificador único universal `UID:cita-${cit_id}@tranqi24.com` y un contador `sequence_calendario` (`0` al crearse, `1, 2, 3...` en cada reagendamiento o reasignación). Al enviar una actualización con el mismo `UID` y mayor `SEQUENCE`, Gmail/Google Calendar, Outlook y Apple Calendar **mueven y actualizan automáticamente la cita existente** sin duplicarla. Cuando se cancela la cita o se reemplaza a un profesional previo, se despacha `METHOD:CANCEL` + `STATUS:CANCELLED` para retirarla de su calendario.
      * **Inclusión en la Agenda Institucional de Tranqi:** Cada despacho de calendario copia automáticamente a la cuenta de correo institucional del negocio (`cfg_negocio` SMTP / `cfg_correo_contacto` / `notificaciones@tranqi24.com`) como `ORGANIZER` y `ATTENDEE`, manteniendo sincronizada la agenda central de Tranqi con todas las citas activas, reprogramadas o canceladas.

### Criterios de Aceptación (Gherkin)

* **Escenario:** Cliente con Plan Activo agenda cita gratuita
  * **Dado que** un cliente autenticado posee una suscripción activa a un Plan en Tranqi.
  * **Cuando** selecciona un horario disponible con un abogado especialista.
  * **Entonces** el sistema liquida el valor en $0.00 (`CUBIERTO_POR_PLAN`), confirma la reserva inmediatamente en `comun_agenda`, crea la sala de videoconsulta y notifica al abogado sin solicitar pago con tarjeta.

* **Escenario:** Cliente sin plan aplica cupón del 100% de descuento
  * **Dado que** un cliente sin suscripción activa selecciona una consulta de $35.00 e ingresa el cupón `PRIMERA_CONSULTA`.
  * **Cuando** valida el cupón en el checkout.
  * **Entonces** el sistema descuenta los 3500 centavos, registra el uso del cupón en `com_cupon_uso`, aprueba la cita sin pasarela y genera la cita confirmada.

* **Escenario:** Cobro de cita mediante pasarela Payphone
  * **Dado que** un cliente sin plan ni cupón agenda una cita de $35.00 (3500 centavos).
  * **Cuando** se despliega la Cajita de Pagos de Payphone y completa la transacción.
  * **Entonces** el servidor ejecuta la confirmación `/api/confirm` en < 5 minutos, guarda el pago en `com_transaccion_pago`, conmuta la cita a `confirmada` y bloquea definitivamente la franja en `age_reserva`.

* **Escenario:** Prevención de colisión horaria por concurrencia
  * **Dado que** dos clientes intentan reservar exactamente la misma franja de un abogado simultáneamente.
  * **Cuando** ambas peticiones llegan a la base de datos.
  * **Entonces** la primera reserva es aceptada y la segunda es rechazada inmediatamente por la restricción física `age_reserva_sin_solape` (`btree_gist`), impidiendo solapamientos.

* **Escenario:** Ejecución del despachador de alertas en infraestructura Linux propia
  * **Dado que** el ecosistema está desplegado en un servidor Linux independiente sin servicios de Vercel.
  * **Cuando** el `cron` del sistema operativo Linux ejecuta `curl` contra el endpoint `/api/cron/despachador-alertas` con el `CRON_SECRET`.
  * **Entonces** el sistema procesa todas las citas entre 23h y 24h, despacha notificaciones Push/Email a ambas partes, actualiza `cit_recordatorio_24h_enviado = now()` y garantiza que una segunda ejecución no reenvíe las alertas.

* **Escenario:** El profesional asignado cancela la cita
  * **Dado que** una cita confirmada tiene asignado al Abogado 1.
  * **Cuando** el Abogado 1 la cancela.
  * **Entonces** la cita del cliente permanece viva en estado de contingencia, el operador recibe una
    alerta prioritaria y puede reasignarla al Abogado 2 conservando fecha, hora y enlace.

* **Escenario:** Profesional sin agenda configurada
  * **Dado que** un abogado recién activado no ha definido sus horas operativas.
  * **Cuando** un cliente busca disponibilidad en su materia.
  * **Entonces** ese abogado no aparece como disponible ni recibe turnos, y su asistente le propone
    configurar la agenda.

---

## PLT-021 — Despachador de Tareas Programadas

**Responsable:** **Jesus Navarrete**

### Descripción
Ejecutor periódico de todo lo que la plataforma promete que «ocurre solo». Hasta
el 2026-09-06 no existía: varias funciones daban por hecho un proceso que
nadie había escrito, y por eso guardaban fechas que no disparaban nada.

Lo que estaba prometido y no ocurría:

| Promesa | Dónde | Qué pasaba |
| :--- | :--- | :--- |
| Recordatorios de cita | `PLT-020` regla 9, `TRQ-ABG-004` | Nunca se enviaban |
| «Posponer alerta» | `PLT-013` regla 5 | Se guardaba `pospuesta_hasta` y la notificación no volvía jamás |
| Alertas de caducidad de documentos | `TRQ-COM-001` regla 4 | Las columnas de configuración existían desde agosto; el disparador, no |
| Caducidad de bonos de convenio | `PLT-009` regla 8 | El saldo caducado seguía visible como gastable |
| Campañas `PROGRAMADA` | `PLT-013` regla 3 | El estado se admite y nada lo despacha |

### Reglas de Negocio

1. **Lógica portable, disparo intercambiable (`PLT-020` regla 8).** El núcleo del
   despachador vive en `packages/notificaciones` y se expone en el endpoint
   `POST /api/cron/despachador-alertas`, protegido con la cabecera
   `Authorization: Bearer CRON_SECRET`. Quién lo dispara es intercambiable y no
   obliga a tocar una línea de código: tarea de `vercel.json` en Vercel,
   `crontab` o `systemd` en un Linux propio, o `pg_cron` invocándolo por
   `pg_net` en Supabase. Las funciones de `comun_tareas` siguen siendo la capa de
   datos, porque el trabajo transaccional pertenece a la base; lo que **no**
   puede quedar atado al proveedor es el despacho.

2. **Toda tarea es idempotente y recuperable.** No se pregunta «¿falta
   exactamente un día?», sino «¿queda menos de un día y todavía no avisé?». Una
   ventana estrecha convierte cualquier caída del cron en silencio permanente;
   así, al volver, se manda lo pendiente. Cada envío deja su marca, de modo que
   una segunda pasada no duplica nada.
3. **Cada ejecución deja rastro** en `comun_tareas.tar_ejecucion`, con filas
   afectadas y error. Un cron sin bitácora que falla es indistinguible de uno
   que no tenía trabajo. Los fallos se conservan siempre; el resto se poda a los
   30 días.
4. **Una tarea que falla no arrastra a las demás:** se ejecutan aisladas y el
   fallo queda registrado.
5. **Se respetan las preferencias del usuario** (`PLT-013` regla 7): canales
   elegidos y silencio temporal. Si el usuario tiene el silencio activo, la
   tarea **no marca el aviso como enviado**, para que vuelva a intentarlo cuando
   el silencio expire en vez de perderse.
6. **Frecuencia:** cada 15 minutos. El recordatorio de «una hora antes» puede
   llegar hasta 15 minutos pronto, lo que sigue sirviendo; afinar más
   multiplicaría las ejecuciones sin mejorar el resultado.

7. **Disparadores configurados hoy, y por qué son dos.** La cuenta de
   despliegue está en plan **Hobby**, donde Vercel solo ejecuta tareas
   programadas **una vez al día** —y una expresión más frecuente no se
   degrada, hace fallar el despliegue—. Un recordatorio de «una hora antes»
   evaluado una vez al día no sirve, así que **quien sostiene el servicio es
   `pg_cron`, cada 15 minutos**. La tarea diaria de `vercel.json` (09:20 UTC)
   queda como red y, sobre todo, **ejercita el camino portable** para que no se
   pudra sin que nadie lo note. Repetir una pasada no cuesta nada: las tareas
   son idempotentes y las notificaciones llevan clave única. La bitácora
   registra en `tar_detalle.origen` quién disparó cada una; si durante días
   solo aparece `pg_cron`, el camino portable está roto aunque el servicio
   funcione. Al pasar a Pro basta subir la cadencia en `vercel.json`; para un
   Linux propio existe `scripts/despachar-alertas.mjs`. Detalle operativo en
   `apps/tranqi-web/CRON.md`.

### Criterios de Aceptación (Gherkin)

* **Escenario:** Recordatorio de cita con el despachador caído
  * **Dado que** una cita confirmada empieza dentro de 20 horas y el despachador
    lleva 3 horas sin ejecutarse.
  * **Cuando** vuelve a ejecutarse.
  * **Entonces** envía el recordatorio pendiente en esa misma pasada, en lugar
    de darlo por perdido porque «ya no faltan 24 horas exactas».

* **Escenario:** El despachador se ejecuta dos veces seguidas
  * **Dado que** un recordatorio ya se envió y quedó marcado.
  * **Cuando** el despachador vuelve a pasar.
  * **Entonces** no se envía ninguna notificación duplicada.

* **Escenario:** Usuario con silencio temporal activo
  * **Dado que** un afiliado silenció sus notificaciones hasta mañana y tiene una
    cita dentro de 20 horas.
  * **Cuando** el despachador procesa los recordatorios.
  * **Entonces** no se le envía nada y el aviso **no** queda marcado como
    enviado, de forma que lo recibirá cuando levante el silencio si aún hay
    tiempo.

* **Escenario:** Disparo del despachador sin secreto
  * **Dado que** el endpoint `/api/cron/despachador-alertas` está publicado.
  * **Cuando** alguien lo invoca sin la cabecera `Authorization: Bearer
    CRON_SECRET`, o con un secreto equivocado.
  * **Entonces** responde `401` sin ejecutar ninguna tarea y sin revelar si el
    fallo fue por secreto incorrecto o por secreto no configurado.

---

## PLT-022 — Tokens de Acceso MCP e Integraciones Agénticas por Negocio

**Responsable:** Kleber Toapanta  
**Estado:** ✅ Implementado (100%)  

### Descripción
Permite a cada negocio (`tinkay`, `fastfix`, `tranqi`, `margaritas`) generar, gestionar, monitorear y revocar de forma autónoma sus propios **Tokens de Acceso MCP (API Keys)** para conectar herramientas agénticas (como el catálogo comercial de `comun_comercio`) con clientes externos (agentes de WhatsApp sobre YCloud, n8n, Claude Desktop, Cursor, etc.).

### Reglas de Negocio
1. **Seguridad Criptográfica (Hash SHA-256):**
   - El token se genera con 256 bits de entropía en formato `eco_live_<64_hex_chars>`.
   - La base de datos (`comun_seguridad.seg_token_mcp`) almacena únicamente el hash SHA-256 (`tkn_hash_secreto`), nunca la clave en texto plano.
   - El valor secreto se visualiza en la UI **una sola vez** tras su creación, exigiendo al administrador copiarlo de inmediato.
2. **Aislamiento Multinegocio y RLS:**
   - Cada token está estrictamente asociado a un `tkn_negocio_id`.
   - Las políticas RLS restringen la visualización y revocación exclusivamente a los administradores con membresía activa en dicho negocio (`seg_fn_es_admin_negocio`).
3. **Control de Alcances (*Scopes*) y Caducidad:**
   - Soporte para limitar los permisos concedidos al cliente de IA (`catalogo:leer`, `pedidos:crear`, etc.).
   - Configuración de vigencia opcional (permanente, 30, 90 o 365 días).
4. **Revocación Instantánea:**
   - La revocación marca `tkn_revocado_en` en milisegundos, cortando el acceso sin reiniciar servidores ni afectar a otros negocios.
5. **Autenticación Dual en Servidor MCP:**
   - Los endpoints HTTP `/api/mcp/catalogo` aceptan tanto la cápsula JWT de sesión de usuario como el encabezado `Authorization: Bearer eco_live_...`.
6. **Widget Preconfigurado (`tokens_mcp`):**
   - Pre-asignado a los roles `ADMINISTRADOR` y `SUPERADMIN` en `panel_configuracion` bajo el catálogo maestro de widgets (`@eco/configuracion-negocio`).

---

## PLT-023 — Convenios Corporativos B2B2C, Paquetes de Beneficios y Enlace de Afiliación

**Responsables:** Kleber Toapanta / Jesus Navarrete  
**Estado:** 🟡 Especificado (30%)  
**Esquema de Base de Datos:** `comun_comercio` · **Prefijo de tablas:** `cve_`, `bnf_`, `inv_`, `cbn_`

### 1. Contexto de Negocio y Dominio Multinegocio
* **Unidades de Negocio Impactadas:** Todos los negocios del ecosistema con modelos B2B/B2B2C (**Tranqi**, **FastFix Home**, **Tinkay**, **Margaritas Floristería**).
* **Propósito de Negocio:** Permitir a empresas y organizaciones cliente (personas jurídicas) contratar paquetes corporativos para trasladar beneficios a sus trabajadores o afiliados (consultas gratuitas, descuentos porcentuales de catálogo, saldo bono de bienvenida).
* **Prioridad:** P1 (Alto Valor Comercial / Expansión Institucional).

### 2. Jerarquía y Resolución en Cascada de Paquetes de Beneficios
El sistema implementa una resolución de herencia de beneficios en 3 niveles de prioridad descendente:

```
[ Nivel 1: Override Específico por Colaborador ] (bnf_beneficios_override en com_beneficiario_empresa)
                      ↓ (si es nulo o vacío)
[ Nivel 2: Paquete Personalizado por Empresa ] (cve_paquete_beneficios en com_convenio_empresa)
                      ↓ (si no define el parámetro)
[ Nivel 3: Paquete por Defecto del Negocio (Default) ] (com_convenio_config_default)
```

1. **Parámetros Estándar del Paquete (`jsonb`):**
   ```json
   {
     "consultas_gratis_total": 2,
     "consultas_gratis_periodo": "ANUAL",
     "descuento_catalogo_pct": 20.0,
     "saldo_bono_billetera": 50.00,
     "servicios_excluidos": [],
     "permite_reagendamiento_gratis": false
   }
   ```
2. **Regla de Inmutabilidad de Consumos Previos:** Si la empresa modifica su paquete a mitad de año, los consumos ya devengados por los colaboradores se respetan íntegramente.

### 3. Escenarios Funcionales y Criterios de Aceptación (Gherkin)

#### Escenario 1: Carga Masiva de Nómina e Invitaciones (Éxito)
* **Dado** que un Administrador de Empresa u Operador accede al widget `gestion_convenios_corporativos`.
* **Cuando** carga un archivo `.csv` / `.xlsx` conteniendo 50 trabajadores con Cédula, Nombres, Apellidos y Correo Corporativo.
* **Entonces** el sistema valida que las cédulas cumplan con el dígito verificador (Módulo 10 ecuatoriano), inserta los registros en `comun_comercio.com_beneficiario_empresa` con estado `PENDIENTE`, genera un token criptográfico único por cada trabajador en `com_convenio_invitacion` y encola las 50 invitaciones por correo en `comun_notificaciones.not_cola_correo` con un Magic Link que referencia la empresa padre.

#### Escenario 2: Onboarding de Colaborador Nuevo mediante Enlace de Invitación
* **Dado** que el colaborador recibe el correo con el enlace:
  `https://[app].[negocio].com/registro?inv_token=abc123xyz&empresa=BANCO_PICHINCHA`.
* **Cuando** hace clic y llega a la pantalla de registro.
* **Entonces** la UI muestra la insignia oficial de su empresa empleadora, lista los beneficios que recibirá al completar su cuenta, precarga su correo y cédula de identidad, y al finalizar la autenticación (Google OAuth o Contraseña):
  1. Vincula la membresía al convenio (`bnf_usuario_vinculado_id = usu_id`, `bnf_estado = 'VINCULADO'`).
  2. Inicializa o actualiza su billetera virtual (`com_billetera`) acreditando el saldo bono.
  3. Despacha una notificación in-app de bienvenida corporativa.

#### Escenario 3: Colaborador con Cuenta Existente en el Ecosistema
* **Dado** que un colaborador ya tenía una cuenta personal previa en Tranqi o en el ecosistema (creada con `@gmail.com`).
* **Cuando** abre el enlace de invitación o pulsa en su perfil *"¿Tu empresa tiene convenio? Reclamar beneficio"*.
* **Entonces** el sistema solicita confirmación de vinculación; tras verificar el token o validar un código OTP de 6 dígitos despachado a su correo de trabajo, vincula su cuenta existente sin alterar sus expedientes o historiales previos, activando inmediatamente el paquete de beneficios.

#### Escenario 4: Desvinculación Laboral / Baja de Colaborador
* **Dado** que un trabajador renuncia o es desvinculado de la empresa cliente.
* **Cuando** el Administrador cambia su estado a `INACTIVO` en el widget de nómina.
* **Entonces** el sistema inhabilita inmediatamente el consumo de nuevas consultas gratuitas corporativas y el descuento preferencial; el saldo de bono no consumido regresa a la bolsa del convenio o caduca según las cláusulas del contrato, y el usuario conserva su cuenta personal como cliente individual sin pérdida de datos.

#### Escenario 5: Auto-Afiliación Directa por Dominio Corporativo Verificado con Control de Cupo y Correo de Bienvenida (Zero Friction)
* **Dado** que la empresa cliente tiene configurados sus dominios autorizados en `cve_dominios_autorizados` (ej. `['@satcom.com.ec', '@pichincha.com']`), `cve_auto_afiliacion_por_dominio = true` y un **cupo máximo de colaboradores habilitados** en `cve_cupo_colaboradores` (ej. `50` colaboradores).
* **Cuando** un colaborador se registra con su correo corporativo (vía formulario de registro, Google OAuth o alta en el convenio) y el número de colaboradores activos registrados en `com_beneficiario_empresa` es menor a `cve_cupo_colaboradores`.
* **Entonces** el sistema:
  1. Verifica que exista cupo disponible (`registrados_activos < cve_cupo_colaboradores`); si el cupo está lleno, bloquea nuevas afiliaciones automáticas e informa al usuario y a Operaciones.
  2. Crea o vincula automáticamente el registro en `com_beneficiario_empresa` en estado `VINCULADO` para controlar a la persona registrada bajo el convenio.
  3. **Envía automáticamente un Correo de Bienvenida al Convenio Corporativo** detallando todos los beneficios activos de su convenio (consultas telemáticas gratuitas a $0.00 y frecuencia, porcentaje de descuento general en servicios legales, descuentos específicos por trámite/producto, bono de billetera y vigencia) además de una notificación In-App.

### 4. Modelo de Datos Técnico (`comun_comercio`)

```sql
-- 0. Extensión en comun_comercio.com_convenio_empresa (Logo y Dominios Corporativos)
ALTER TABLE comun_comercio.com_convenio_empresa 
  ADD COLUMN IF NOT EXISTS cve_empresa_logo_url TEXT,
  ADD COLUMN IF NOT EXISTS cve_dominios_autorizados TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cve_auto_afiliacion_por_dominio BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS cve_paquete_beneficios JSONB NOT NULL DEFAULT '{
    "consultas_gratis_total": 2,
    "consultas_gratis_periodo": "ANUAL",
    "descuento_catalogo_pct": 20.0,
    "saldo_bono_billetera": 50.00,
    "permite_reagendamiento_gratis": false
  }'::jsonb;

-- 1. Tokens de invitación y Magic Links Corporativos
CREATE TABLE IF NOT EXISTS comun_comercio.com_convenio_invitacion (
  inv_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inv_secuencial BIGINT GENERATED ALWAYS AS IDENTITY,
  inv_negocio TEXT NOT NULL,
  inv_convenio_id UUID NOT NULL REFERENCES comun_comercio.com_convenio_empresa(cve_id) ON DELETE CASCADE,
  inv_beneficiario_id UUID NOT NULL REFERENCES comun_comercio.com_beneficiario_empresa(bnf_id) ON DELETE CASCADE,
  inv_token TEXT NOT NULL UNIQUE,
  inv_correo_destino TEXT NOT NULL,
  inv_expira_en TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '30 days'),
  inv_estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (inv_estado IN ('PENDIENTE', 'ACEPTADO', 'EXPIRADO', 'REVOCADO')),
  inv_intentos_envio INT NOT NULL DEFAULT 1,
  inv_ultimo_envio_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  inv_detalle_invitacion JSONB NOT NULL DEFAULT '{}'::jsonb,
  inv_creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Trazabilidad y Consumo de Beneficios Corporativos (Consultas y Descuentos)
CREATE TABLE IF NOT EXISTS comun_comercio.com_beneficio_consumo (
  cbn_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cbn_secuencial BIGINT GENERATED ALWAYS AS IDENTITY,
  cbn_negocio TEXT NOT NULL,
  cbn_convenio_id UUID NOT NULL REFERENCES comun_comercio.com_convenio_empresa(cve_id),
  cbn_beneficiario_id UUID NOT NULL REFERENCES comun_comercio.com_beneficiario_empresa(bnf_id),
  cbn_usuario_id UUID NOT NULL REFERENCES comun_seguridad.seg_usuario(usu_id),
  cbn_tipo_beneficio TEXT NOT NULL CHECK (cbn_tipo_beneficio IN ('CONSULTA_GRATUITA', 'DESCUENTO_CATALOGO', 'SALDO_BONO')),
  cbn_referencia_id UUID,                 -- ID de cita judicial, orden de servicio o movimiento de billetera
  cbn_valor_original NUMERIC(12,4) NOT NULL DEFAULT 0.0000,
  cbn_valor_subsidio NUMERIC(12,4) NOT NULL DEFAULT 0.0000,
  cbn_detalle_consumo JSONB NOT NULL DEFAULT '{}'::jsonb,
  cbn_consumido_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS y Auditoría Transversal
ALTER TABLE comun_comercio.com_convenio_invitacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE comun_comercio.com_beneficio_consumo ENABLE ROW LEVEL SECURITY;
CREATE TRIGGER trg_aud_com_convenio_invitacion AFTER INSERT OR UPDATE OR DELETE ON comun_comercio.com_convenio_invitacion FOR EACH ROW EXECUTE FUNCTION comun_auditoria.aud_fn_auditar_tabla();
CREATE TRIGGER trg_aud_com_beneficio_consumo AFTER INSERT OR UPDATE OR DELETE ON comun_comercio.com_beneficio_consumo FOR EACH ROW EXECUTE FUNCTION comun_auditoria.aud_fn_auditar_tabla();
```

### 5. Contratos de API / RPC Transaccionales
1. `comun_comercio.com_rpc_cargar_nomina_masiva(p_convenio_id UUID, p_colaboradores JSONB, p_despachar_invitaciones BOOLEAN)`:
   - Procesa en una única transacción la lista de trabajadores.
   - Detecta duplicados por Cédula y actualiza datos si ya existían en estado pendiente.
   - Emite tokens de invitación y encola notificaciones de correo.
2. `comun_comercio.com_rpc_validar_token_invitacion(p_token TEXT)`:
   - Retorna la identidad de la empresa padre (`cve_empresa_nombre`, `cve_empresa_ruc`, `cve_empresa_logo_url`), el paquete de beneficios aplicable y los datos predefinidos del colaborador (Cédula, Nombres, Correo).
3. `comun_comercio.com_rpc_canjear_beneficio_colaborador(p_token TEXT, p_usuario_id UUID)`:
   - Valida vigencia del token y no-expiración.
   - Realiza la vinculación atómica en `com_beneficiario_empresa`.
   - Inicializa el saldo bono en `com_billetera` si el paquete lo contempla.
4. `comun_comercio.com_rpc_solicitar_afiliacion_dominio(p_correo_corporativo TEXT, p_usuario_id UUID)`:
   - Verifica si el dominio `@empresa.com` está registrado en `cve_dominios_autorizados` de algún convenio activo.
   - Genera y despacha un código OTP criptográfico a dicho correo corporativo.
5. `comun_comercio.com_rpc_verificar_afiliacion_dominio(p_correo_corporativo TEXT, p_otp TEXT, p_usuario_id UUID)`:
   - Valida el OTP, crea/actualiza el registro en `com_beneficiario_empresa` vinculando `p_usuario_id` y activa los beneficios.
6. `comun_comercio.com_rpc_consumir_consulta_corporativa(p_usuario_id UUID, p_cita_id UUID)`:
   - Valida que el colaborador tenga cupos disponibles de consultas gratuitas en su periodo vigente (`COUNT(cbn_id) < consultas_gratis_total`).
   - Inserta el registro en `com_beneficio_consumo`.
   - Bloquea cualquier intento de sobregiro transaccionalmente mediante bloqueo de fila (`FOR UPDATE`).

---

## PLT-024 — Campañas Informativas, Alertas Institucionales y Paquete de Beneficios & Convenios

**Responsable:** Kleber Toapanta  
**Módulos / Widgets:** `gestion_informativos`, `paquete_beneficios_abogados`, `muro_informativo_comunidad`, `BannerInformativoSuperior`  
**Esquema:** `comun_comercio` (`com_campana_informativa`)

### 1. Descripción
Módulo unificado y transversal para la gestión, publicación y visualización omnicanal de **campañas informativas, alertas de instituciones públicas (ANT, SRI, Municipios), novedades tributarias y paquetes de beneficios/convenios de capacitación** orientados a las distintas audiencias del ecosistema (`TODOS`, `CLIENTES`, `EMPRESAS`, `ABOGADOS` / `PROFESIONALES`).

### 2. Reglas de Negocio
1. **Exclusividad para Usuarios Registrados (Sesión Autenticada):**
   - Los anuncios, campañas informativas, alertas y convenios son **exclusivos para usuarios registrados** con sesión activa dentro del panel de la aplicación (`/panel`).
   - Nunca se muestran anuncios ni cintillos en páginas públicas sin iniciar sesión (`/`). La Server Action `obtenerCampanasInformativasAction` verifica obligatoriamente la sesión autenticada antes de devolver cualquier campaña.
2. **Segmentación de Audiencia:**
   - `TODOS`: Comunicados globales y alertas de impacto general para usuarios registrados (ej. cortes programados, feriados nacionales).
   - `CLIENTES`: Alertas para personas naturales registradas (ej. "ANT suspende matriculación vehicular del 10 al 15 de Octubre").
   - `EMPRESAS`: Novedades tributarias y beneficios corporativos (ej. "Descuento del 10% en Patente Municipal de Quito durante Noviembre").
   - `ABOGADOS` / `PROFESIONALES`: Paquete exclusivo de convenios de formación, maestrías, becas universitarias, herramientas de software y firma electrónica.
3. **Ubicaciones de Despliegue (*Placement* en Panel Autenticado):**
   - `PANEL_INICIO`: Aviso discreto o tarjeta destacada en el tablero de inicio (`/panel`).
   - `PANEL_BENEFICIOS`: Cartelera o muro exclusivo de beneficios y alertas (`/panel/red-profesional`, `/panel/clientes`).
4. **Vigencia Temporal & Control de Publicación:**
   - Cada campaña define `cmp_fecha_inicio` y `cmp_fecha_fin` (o permanente si `cmp_fecha_fin` es nulo).
   - Solo se despliegan aquellas con `cmp_activo = true` y cuya fecha actual esté comprendida dentro del intervalo de vigencia.
5. **Recursos Multimedia & Call-to-Action (CTA):**
   - Soporte para portada de imagen (URL directa o selector de galería), video explicativo (YouTube o MP4) y botón de acción directa (texto del CTA + URL externa o interna).
6. **Persistencia & Gobernanza de Base de Datos:**
   - Tabla `comun_comercio.com_campana_informativa` con RLS habilitado (escritura restringida a Operadores y Administradores de la empresa).
   - Trigger de auditoría `comun_auditoria.aud_fn_auditar_tabla()` en cada inserción, edición o borrado.

---

## PLT-025 — Marketing Digital, Meta Pixel + Conversions API (CAPI), Catálogo Facebook/WhatsApp y Atribución de Intención para ARIA

**Responsable:** Kleber Toapanta  
**Módulos / Widgets:** `configuracion_marketing_meta` (`/panel/marketing-meta` y pestaña en `ConsolaConfiguracionUnificada`), `@eco/configuracion-negocio`, `@eco/comercio`  
**Esquemas:** `comun_configuracion` (`cfg_marketing_meta` + Supabase Vault), `comun_comercio` (`com_producto`, `com_variante`, `com_proforma`, `com_transaccion_pago`)

### 1. Descripción
Infraestructura transversal multi-negocio (`tranqi`, `fastfix`, `tinkay`, `margaritas`) para sincronizar de forma híbrida eventos de comercio electrónico con Meta (Pixel de navegador + Conversions API servidor con deduplicación exacta), exponer feeds vivos de catálogo comercial hacia Meta Commerce Manager (Facebook Shop, Instagram Shopping y Catálogo de WhatsApp Business) e inyectar contexto de atribución publicitaria e intención del cliente hacia el agente conversacional ARIA (tanto en Chat Web como en anuncios Click-to-WhatsApp vía YCloud).

### 2. Reglas de Negocio
1. **Un Pixel y Configuración Aislada por Negocio (`cfg_marketing_meta` + Supabase Vault):**
   - Cada negocio gestiona en `/panel/configuracion` → **Marketing & Meta** (`/panel/marketing-meta`) su propio `Meta Pixel ID`, código `facebook-domain-verification`, `Test Event Code` opcional y estado de activación.
   - El token secreto de **Meta Conversions API (`CAPI Access Token`)** se almacena exclusivamente cifrado en `vault.secrets` (`meta_capi_token_{negocio}`) y se despacha desde el servidor (`pgsql-http` `SECURITY DEFINER` o entorno servidor), sin exponerse jamás en `NEXT_PUBLIC_*` ni en respuestas al navegador.
2. **Embudo Estándar y Deduplicación Exacta (`event_id`):**
   - Los eventos de producto (`ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase`, `Lead`) envían `content_ids` con el SKU exacto de variante (ej. `TIN-VAR-7`), `content_type: 'product'`, `value` y `currency: 'USD'`.
   - **`Purchase` solo tras confirmación real de pago:**
     - En pagos con tarjeta (`PLUX`), se dispara únicamente cuando la transacción queda `APROBADO` en servidor y cliente, compartiendo el mismo `event_id` para deduplicación 100% en Meta.
     - En pagos por **Transferencia Bancaria / QR DeUna**, el pedido nace pendiente de verificación sin disparar `Purchase`; cuando el equipo operativo aprueba el pedido (`ORDEN_CONFIRMADA` / `APROBADA` / `EN_PREPARACION`), el servidor envía automáticamente `Purchase` por Conversions API con *Advanced Matching* SHA-256 (`em`, `ph`, `fn`, `ln`, `country: 'ec'`) y cookies capturadas (`_fbc`, `_fbp`).
3. **Feed Dinámico de Catálogo para Facebook, Instagram y WhatsApp Business (`/api/catalogo/meta-feed.xml`):**
   - Cada aplicación expone `/api/catalogo/meta-feed.xml` en formato RSS 2.0 + Google/Meta Commerce (`<g:*>`), leyendo en vivo desde `comun_comercio`.
   - Incluye únicamente productos y variantes activos y vigentes en la fecha actual (`SIEMPRE`, `RANGO_FECHAS`, `ESTACIONAL_ANUAL`), agrupando variantes mediante `<g:item_group_id>` y asignando `<g:id>` idéntico al SKU enviado por el Pixel (`TIN-VAR-7`) con enlace profundo `?variante=SKU`.
4. **Captura de Atribución Publicitaria e Intención Comercial para ARIA (Web y WhatsApp):**
   - **Web (`utm_*`, `fbclid`, ruta de aterrizaje y vista actual):** El navegador persiste por 30 días la atribución de campaña, clasifica la intención inicial (`CONDOLENCIAS`, `EVENTOS`, `ROMANTICO`, `ENTREGA_INMEDIATA`, `PRODUCTO_PUNTUAL`, `SERVICIO_PROFESIONAL`, `GENERAL`), adapta el saludo/mensaje de WhatsApp y envía ese contexto a `/api/chat` para que ARIA ajuste su tono (ej. tono sereno y sin emojis festivos en Condolencias; enfoque de cotización/proforma en Eventos).
   - **WhatsApp Click-to-WhatsApp Ads (`inboundWa.referral` en YCloud):** El webhook omnicanal extrae `headline`, `body`, `source_url` y `ctwa_clid` del anuncio de Meta, lo persiste en la conversación para visibilidad de las asesoras humanas y se lo inyecta a ARIA desde el primer mensaje del cliente.
   - **Prioridad de la voz del cliente:** La atribución guía la apertura cuando el mensaje es general (*"Hola, precios"*), pero si el cliente expresa otra necesidad explícita, ARIA prioriza de inmediato lo solicitado por el cliente.

### 3. Estado de Implementación y Despliegue Operativo con Meta

| Ítem / Fase | Estado | Detalle |
| :--- | :---: | :--- |
| 1 · Motor en código (`@eco/comercio`, `@eco/configuracion-negocio` y 4 apps) | ✅ Implementado | Pixel + CAPI deduplicado, Feed XML `/api/catalogo/meta-feed.xml`, atribución web + `referral` YCloud para ARIA y widget `/panel/marketing-meta` |
| 2 · Ejecución de migración SQL en Supabase remoto (`ecosistema`) | ✅ Implementado | `20261119000008_cfg_marketing_meta_capi_catalogo_y_widget.sql` aplicada y verificada en `oaybbpdxhlxjbpwnoymy` |
| 3 · Conexión en vivo con Meta Business Suite (Tinkay — `www.tinkay.net`) | ✅ Implementado | Portafolio `Tinkay Quito` (`530109755033626`), dominio `tinkay.net` verificado, Pixel `4679318432213846` + Token CAPI en Vault verificados (`HTTP 200 · events_received: 1` y eventos `PageView` / `ViewContent` `TIN-VAR-7` procesados en vivo) |
| 4 · Sincronización del Catálogo Facebook / Instagram / WhatsApp Business | ✅ Implementado | Catálogo `1506168184709464` conectado a `https://www.tinkay.net/api/catalogo/meta-feed.xml` (41 productos sin errores, cada hora), enlazado al Pixel y a WABA `+593 99 643 8873` (`3151843331674615`) |
| 5 · Plantilla de atribución UTM para campañas nuevas | ✅ Implementado | Copiable en `/panel/marketing-meta`: `utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign={{campaign.name}}&utm_content={{ad.name}}` |

---

## Cómo Referenciar desde la Especificación de un Producto

En la especificación funcional de cualquier producto (`gobernanza/productos/{producto}/especificacion-funcional.md`), se referencian estos requerimientos por su código:

```markdown
## Identidad y Autenticación
Ver PLT-001, PLT-002 y PLT-003 en la Especificación de Plataforma. Registro sin fricción y acceso biométrico en app móvil.

## Configuración y Ubicación del Negocio
Ver PLT-008. Sucursal matriz en Quito, Redes Sociales (FB, IG, TikTok) y Términos en Markdown.

## Chat Conversacional
Ver PLT-004. Agente asignado en ARIA: "Asistente Legal Tranqi".

## Facturación y Pagos
Ver PLT-006. Emisión de factura SRI automática al aprobar la solicitud.
```
