# Changelog

Todas las modificaciones notables de este proyecto se documentan en este archivo.
El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.0.0/), y este proyecto se adhiere a [Semantic Versioning](https://semver.org/lang/es/).

---

## [0.5.0] - 2026-09-13

### Arquitectura de Base de Datos y Strangler Fig (ADR 003)
- **Desacoplamiento de la Entidad `appointments`:**
  - Creación de tablas de dominio delimitadas: `bookings` (agendamiento), `consultations` (expediente clínico), `telehealth_sessions` (sesiones WebRTC) y la vista de compatibilidad `appointments_compat_view` con `security_invoker = true`.
  - Triggers de replicación bidireccional con doble escudo anti-recursión (`pg_trigger_depth() > 1` y filtro `IS DISTINCT FROM`).
  - Paridad estricta 1:1 en claves primarias (`booking.id === appointment.id`) para garantizar interoperabilidad sin roturas.
  - Blindaje anti-cascadas (`ON DELETE RESTRICT`) en entidades críticas Tier 0 y Tier 1 (`profiles`, `pets`, `invoices`, `medical_records`, `consultations`, `bookings`).
- **Cola Transaccional Asíncrona (Transactional Outbox):**
  - Creación de `transactional_outbox` para desacoplar el envío de eventos, webhooks y notificaciones sin bloquear transacciones de base de datos.
- **Sincronización y Endurecimiento de Esquema:**
  - 22 migraciones sincronizadas en paridad total entre repositorio y base de datos sin desfase (*zero schema drift*).
  - Políticas RLS reforzadas al 100% en todas las tablas públicas.

### Pasarela de Pagos y Flujo de Agendamiento
- **Separación de Responsabilidades en el Checkout (Pasos 8 y 9):**
  - Creación de `Step8Confirm` (revisión de cita, desglose de servicios, entrada interactiva con dictado por voz y sugerencias) y `Step9Payment` (pasarela de pago).
  - Resurrección e integración de `PaymentOrderSummary` con avatar de mascota, badge de tutor, detalles del profesional, desglose de precios y políticas de cancelación transparentes.
  - Pre-creación de factura borrador (`invoices` e `invoice_items`) en estado `pending` para trazabilidad fiscal.
- **Seguridad y Aislamiento de Testers:**
  - Panel exclusivo de QA para perfiles con `is_tester: true` con simulación segura de pagos.
  - Bloqueo tajante en backend (`processCheckout`) con `403 Forbidden` y auditoría de seguridad automática ante cualquier intento de bypass por usuarios reales (`is_tester: false`).
- **Webhook de Pagos Idempotente:**
  - Conversión de claves de idempotencia a UUID determinista RFC 4122.
  - Despacho automático no bloqueante de notificaciones in-app al veterinario tras confirmación de pago.
  - Prevención de citas duplicadas y cargos concurrentes desincronizados.

### Nutrición y Recetas con IA (Home Nutrition)
- **Servicio de Dominio BFF (`nutrition.service.ts`):**
  - Desacoplamiento de la lógica de negocio de la ruta `/api/owner/pet-recipes`.
  - Capa de caché L2 en Redis con TTL de 7 días (`cache:pet_recipes:${petId}`), reduciendo la respuesta en visitas repetidas de ~15s a menos de 20ms.
  - Selección inteligente de modelos rápidos: enrutamiento automático a `gpt-4o-mini` y `gemini-1.5-flash` en lugar de modelos pesados de 30 t/s.
  - Compresión de tokens (-55%) con modo `{ jsonMode: true }` y validación estricta de estructura.
  - Timeout defensivo de 2.5s con `AbortSignal.timeout` en la API externa de Open Pet Food Facts.
  - Integración de `AbortController` en el frontend para evitar memory leaks y peticiones huérfanas.

### Videollamadas y Telemedicina
- **Auditoría de Seguridad y Cifrado:**
  - Cifrado extremo a extremo DTLS-SRTP en WebRTC nativo P2P.
  - Generación de credenciales efímeras TURN HMAC-SHA1 con TTL de 1 hora.
  - Tokens JWT firmados con RS256 para Jitsi Cloud y HS256 para Jitsi On-Premise.
  - Verificación estricta Anti-BOLA en `/api/video/token` y Anti-Spoofing en `/api/appointments/[id]/call` (solo el veterinario asignado puede moderar y aceptar).
  - Limpieza completa de hardware (`track.stop()`) al finalizar la llamada.

---

## [0.4.0] - 2026-08-24

### 🛡️ Seguridad y Blindaje Perimetral
- **Protección RLS en `public.ai_agent`:** Restricción estricta de lectura/escritura únicamente para `superadmin` y `service_role`, impidiendo la fuga de API Keys de OpenAI a usuarios autenticados normales.
- **Escudo Anti-Fuerza Bruta y Ataques de Temporización:**
  - Integración de `crypto.timingSafeEqual` en verificación de tokens y códigos OTP.
  - Rate limiting perimetral con Redis en `/api/auth/verify-otp`, `/api/auth/forgot-password`, `/api/auth/reset-password` y `/api/auth/saved-accounts`.
- **Prevención de XSS en Archivos (Storage):**
  - Validación de firmas MIME ráster (`image/jpeg`, `image/png`, `image/webp`) y rechazo explícito de `.svg` en avatares, fotos y portadas de mascotas.
- **Anti-BOLA / IDOR:**
  - Validación estricta de propiedad (`owner_id === profile.id`) en rutas de mascotas, telemetría de videollamadas (`video-presence`) y reservas de citas.
- **Aislamiento de Configuración de Video:**
  - Creación del endpoint público `/api/video/provider` para resolver el motor (`jitsi` / `webrtc`) sin requerir rol de superadmin ni exponer credenciales internas de infraestructura TURN.
  - Protección con rol `superadmin` en `/api/admin/video-settings`.

### ⚡ Rendimiento, Concurrencia y Redis
- **Rate Limiting Distribuido (Sliding & Fixed Window):**
  - Módulos protegidos: Checkout/Pagos, Subida de Archivos, Mensajería en Tiempo Real y Búsqueda en Directorio.
- **Cache Geoespacial en Redis:**
  - Cache en memoria con TTL de 60s y redondeo a 2 decimales para consultas de proximidad PostGIS en `/api/directorio/vets`.
- **Candado Distribuido Atómico (Anti-Double-Booking):**
  - Integración de `acquireAppointmentLock` (`SET NX EX 30`) y `releaseAppointmentLock` en `appointments.service.ts` para evitar colisiones de reserva concurrentes en milisegundos.
- **Wrapper de Redis Multiproposito:**
  - Soporte para argumentos posicionales en `zadd`, método `expireat` para LiveKit y compatibilidad total con IORedis y Upstash.

### 🩺 Inteligencia Artificial y Guardrails Clínicos
- **Guardrails Unificados:**
  - Detección y bloqueo automático de emergencias críticas, toxicología/dosificación de fármacos, diagnósticos no supervisados e inyección de instrucciones (*jailbreaks*).
  - Rate limit de IA aplicado en `/api/owner/ai-chat`, `/api/owner/pet-tips` y `/api/owner/pet-recipes`.

### 🧹 Refactorización y Limpieza de Código
- **Eliminación de Código Muerto:**
  - Eliminación de 7 componentes huérfanos que retornaban `null` (`AccountSync`, `VetAssignSelect`, `VetPetsFilter`, `VetTeamCard`, `NewConversationButton`, `NewConversationModal`, `VetConversationActions`).
- **Pruebas y Tipado:**
  - Expansión de la suite de pruebas a **83 archivos de test y 633 pruebas unitarias e integración (100% pasando)**.
  - Compilación TypeScript con **0 errores** (`npx tsc --noEmit`).

---

## [0.3.0] - 2026-08-15

### Agregado
- Integración de Mapas Interactivos con Leaflet y optimización para dispositivos móviles (Capacitor Android/iOS).
- Seguimiento GPS en tiempo real para veterinarios a domicilio (`LiveTrackingMap` y `useVetTracking`).
- Generación de borradores clínicos SOAP mediante OpenAI en telemedicina (`consultation_drafts`).
- Sistema de vacunas con seguimiento de lotes y fechas de vencimiento.

---

## [0.2.0] - 2026-08-01

### Agregado
- Sistema de Consentimiento Médico Informado con revocación en tiempo real (*fail-closed*).
- Pipeline de Transcripción de Audio con Deepgram STT en tiempo real para consultas por videollamada.
- Integración de pagos con Stripe Checkout y Webhooks con verificación de firma HMAC.
- Mensajería interna en tiempo real con Server-Sent Events (SSE).

---

## [0.1.0] - 2026-07-15

### Agregado
- Lanzamiento inicial de VetPlatform Platform (Next.js 16 + React 19 + Supabase).
- Autenticación con verificación OTP y onboarding diferenciado para tutores y veterinarios.
- Wizard de agendamiento de citas en 9 pasos (`BookingWizard`).
- Gestión de expedientes clínicos, recetas médicas e informes descargables en PDF.
