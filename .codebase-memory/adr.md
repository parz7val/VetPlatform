# Petfhans Platform — Architecture Decision Records (ADR)

Este documento es el registro de verdad arquitectónica del proyecto indexado por el Grafo de Conocimiento (`codebase-memory-mcp` y `graphify`). Los agentes deben respetar estos invariantes en cualquier generación o refactorización.

---

## ADR 001: Pivote hacia Veterinarios Independientes y Clínicas Híbridas
- **Estado:** Implementado.
- **Decisión:** Los veterinarios pueden operar de forma independiente con su propia marca, precios y disponibilidad, o agrupados en clínicas híbridas (`hybrid_clinics` y `clinic_members`).
- **Invariante:** Los recursos veterinarios deben estar asociados a `vet_id` / `profile_id` directamente, sin depender de un `clinic_id` obligatorio.

---

## ADR 002: Descomposición de la God Entity `appointments` (Strangler Fig)
- **Estado:** Implementado (Fases 1 a 5).
- **Decisión:** Separación guiada por DDD de la tabla monolítica `appointments` en 4 contextos independientes:
  1. `bookings`: Reserva y bloqueo de slots horarios.
  2. `consultations`: Expediente médico, diagnósticos y notas clínicas.
  3. `telehealth_sessions`: Salas WebRTC / LiveKit, presencia y telemetría en vivo.
  4. `invoices` & `payments`: Transacciones y recibos fiscales con Stripe.
- **Invariante:** `booking.id === appointment.id` garantizado por triggers de replicación y vista de compatibilidad (`appointments_compat_view`).

---

## ADR 003: Patrón Transaccional Outbox (`outbox_events`)
- **Estado:** Implementado.
- **Decisión:** Desacoplamiento de efectos secundarios (notificaciones push, emails con Resend, sincronización de inventario) mediante la tabla `outbox_events`.
- **Invariante:** Las mutaciones críticas de citas o pagos solo insertan un evento en `outbox_events` dentro de la misma transacción de PostgreSQL; el despachador asíncrono (`src/app/api/cron/outbox/route.ts`) se encarga del envío real.

---

## ADR 004: Sistema Unificado de Pagos y Bypass de Tester
- **Estado:** Implementado.
- **Decisión:** Flujo de checkout por pasos (`StoreAddressStep` ➔ `StorePaymentStep` ➔ `StoreOrderSuccess`). Integración oficial con Stripe Elements sin hardcodear tipos de pago.
- **Invariante:** Cuentas con flag `is_tester = true` o montos $0 ejecutan el flujo seguro de bypass en `src/services/owner/checkout.service.ts` sin llamar al gateway real de Stripe.

---

## ADR 005: Gobernanza Temporal y Zonas Horarias
- **Estado:** Implementado.
- **Decisión:** Almacenamiento en base de datos con timestamps UTC y campo `timezone` en el perfil del usuario. Comparaciones y formateo siempre a través del SSOT `src/lib/utils/date.ts` y `src/lib/utils/time.ts`.
- **Invariante:** Prohibido el uso de `.toISOString().split('T')[0]` en fechas de usuario o concatenar `+ 'T12:00'` de forma arbitraria.

---

## ADR 006: Gobernanza del Grafo de Conocimiento y Aislamiento de Agentes
- **Estado:** Implementado.
- **Decisión:** Mantener el Grafo de Conocimiento (`codebase-memory-mcp` y `graphify`) libre de ruido de terceros, stacks desacoplados (`services/jitsi-local/`), wrappers móviles (`android/`, `ios/`) y migraciones pre-baseline mediante sincronización estricta de `.cbmignore` y `.graphifyignore`.
- **Invariante:** Los agentes NUNCA deben realizar refactorizaciones no solicitadas en código de producción al auditar o consultar el grafo. La navegación del código debe priorizar MCP tools sobre búsquedas de texto plano masivas.
