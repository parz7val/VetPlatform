# ADR 003: Descomposición y Refactorización de la God Entity `appointments`

- **Estado:** Aprobado y Ejecutado (Fases 1 a 5 Completadas)
- **Fecha:** 2026-09-09
- **Autores:** Equipo de Arquitectura & Core Platform
- **Impacto:** Alto (Afecta el modelo de datos central, RLS, servicios de dominio y flujos de reserva)

---

## 1. Contexto y Diagnóstico del Problema

En la fase inicial de Petfhans Platform, la tabla `appointments` fue diseñada como el punto focal para registrar cualquier interacción entre un tutor de mascota (`owner_id`) y un médico veterinario (`vet_id`). Conforme la plataforma incorporó capacidades de **telemedicina en tiempo real**, **facturación y pagos con Stripe**, **generación de informes médicos con IA**, **recetas electrónicas** y **políticas de cancelación con penalización reputacional**, la tabla `appointments` y su servicio orquestador (`src/services/appointments.service.ts`) mutaron en una clásica **God Entity (God Table / Anemic Domain Model)**.

### 1.1 Columnas y Responsabilidades Actuales de `appointments`

Actualmente, un único registro de `appointments` concentra más de 25 campos que pertenecen conceptual y operativamente a **5 Bounded Contexts** distintos:

```mermaid
graph TD
    subgraph GodEntity["Tabla appointments (God Entity)"]
        id[id: UUID]
        A1["appointment_date, appointment_time, duration, status"]
        A2["reason, notes, diagnosis, prescription_id, summary"]
        A3["is_virtual, modality, call_session_id, live_status, room_url"]
        A4["price, price_snapshot, invoice_id, payment_status, refund_reason"]
        A5["owner_id, vet_id, pet_id, created_at, updated_at"]
    end

    BC1["1. Scheduling & Availability Context"] --> A1
    BC2["2. Clinical & Medical Consultation Context"] --> A2
    BC3["3. Telemedicine / Real-Time Session Context"] --> A3
    BC4["4. Invoicing & Payment Transactions Context"] --> A4
    BC5["5. IAM & Relationship Boundary Context"] --> A5
```

### 1.2 Síntomas y Riesgos del Acoplamiento Excesivo

1. **Contención Transaccional de Base de Datos (Row-Level Lock Bottlenecks):**
   - Cuando un veterinario o tutor actualiza la telemetría de una videollamada (`live_status`, latencia, presencia), PostgreSQL adquiere un bloqueo exclusivo sobre la fila en `appointments`.
   - Si en paralelo un webhook de Stripe intenta reconciliar el pago o el cron de mantenimiento intenta evaluar el estado del turno, se generan bloqueos y `lock timeout exceptions`.
2. **Fat Services y Violación del Principio de Responsabilidad Única (SRP):**
   - `src/services/appointments.service.ts` superaba las 880 líneas de código, conteniendo lógica de políticas horarias, penalizaciones disciplinarias, reembolsos automáticos, generación de borradores de facturas y envío de emails.
3. **Escalado Operativo Imposible:**
   - La carga de videollamadas (escrituras frecuentes por latencia, reconexiones o WebRTC) compite por disco e I/O de base de datos contra el agendamiento y la lectura de historiales clínicos.
4. **Vulnerabilidad y Complejidad en Políticas de Seguridad (RLS Sprawl):**
   - Las políticas RLS de `appointments` deben verificar si el usuario es el tutor, el vet, un admin o un participante de video, exponiendo datos de facturación sensibles en consultas orientadas a telemedicina.

---

## 2. Decisión Arquitectónica: Deconstrucción mediante DDD

Se adopta una descomposición guiada por **Domain-Driven Design (DDD)**, dividiendo la God Entity en **4 entidades de dominio especializadas**, interconectadas de manera reactiva y desacoplada mediante el **Patrón Transaccional Outbox** (`outbox_events`).

### 2.1 Mapeo de Nuevos Bounded Contexts y Modelos de Datos

```mermaid
classDiagram
    class Booking {
        +UUID id
        +UUID slot_id
        +UUID pet_id
        +UUID owner_id
        +UUID vet_id
        +Date date
        +Time time
        +Int duration_minutes
        +BookingStatus status
        +create()
        +reschedule()
        +cancel()
    }

    class Consultation {
        +UUID id
        +UUID booking_id
        +Text chief_complaint
        +Text anamnesis
        +Text physical_exam
        +Text diagnosis
        +ConsultationStatus status
        +addClinicalNote()
        +issuePrescription()
        +closeRecord()
    }

    class TelehealthSession {
        +UUID id
        +UUID booking_id
        +String room_id
        +String room_token_vet
        +String room_token_owner
        +SessionState state
        +DateTime started_at
        +DateTime ended_at
        +startSession()
        +endSession()
    }

    class Invoice {
        +UUID id
        +UUID booking_id
        +Decimal total_amount
        +String currency
        +PaymentStatus status
        +markAsPaid()
        +issueRefund()
    }

    Booking "1" <-- "0..1" Consultation : generates
    Booking "1" <-- "0..1" TelehealthSession : initiates (if virtual)
    Booking "1" <-- "1" Invoice : bills
```

#### 1. Contexto de Agendamiento (`bookings` / `scheduling_slots`)
- **Propósito:** Resolver disponibilidad de tiempo, asignación de slots, bloqueos contra sobreventa (concurrencia atómica con Redis y PostgreSQL).
- **Modelo:**
  ```sql
  CREATE TABLE public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vet_id UUID NOT NULL REFERENCES public.profiles(id),
    owner_id UUID NOT NULL REFERENCES public.profiles(id),
    pet_id UUID NOT NULL REFERENCES public.pets(id),
    booking_date DATE NOT NULL,
    booking_time TIME NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 30,
    booking_type TEXT NOT NULL CHECK (booking_type IN ('inmediata', 'programada')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  ```

#### 2. Contexto de Consulta Clínica (`consultations`)
- **Propósito:** Mantener el secreto médico veterinario, anamnesis, diagnósticos, borradores asistidos por IA y recetas emitidas.
- **Modelo:**
  ```sql
  CREATE TABLE public.consultations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID UNIQUE REFERENCES public.bookings(id) ON DELETE RESTRICT,
    reason TEXT NOT NULL,
    anamnesis TEXT,
    physical_exam TEXT,
    differential_diagnosis TEXT,
    definitive_diagnosis TEXT,
    treatment_plan TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'amended')),
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  ```

#### 3. Contexto de Telemedicina (`telehealth_sessions`)
- **Propósito:** Control del ciclo de vida de videollamadas, tokens Daily.co/LiveKit, estado de conexión y presencia en tiempo real.
- **Modelo:**
  ```sql
  CREATE TABLE public.telehealth_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,
    room_url TEXT NOT NULL,
    room_name TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'waiting_participants' CHECK (state IN ('waiting_participants', 'in_progress', 'ended', 'failed')),
    vet_joined_at TIMESTAMPTZ,
    owner_joined_at TIMESTAMPTZ,
    ended_at TIMESTAMPTZ,
    call_duration_seconds INT DEFAULT 0
  );
  ```

#### 4. Contexto de Facturación (`invoices` & `payments`)
- **Propósito:** Mantener la contabilidad y pasarela financiera desacoplada de la sesión clínica.
- Ya modelado en `invoices` y `payments`, pero liberado de la subordinación directa bidireccional a la tabla `appointments`.

---

## 3. Estrategia de Migración: Strangler Fig Pattern

Para garantizar **cero tiempo de inactividad (Zero Downtime)** y salvaguardar la compatibilidad con las aplicaciones móviles y clientes web existentes, se aplicará el patrón **Strangler Fig (Higuera Estranguladora)** en 5 fases controladas:

```mermaid
graph LR
    Fase1["Fase 1 (Completada)<br/>Outbox Pattern"] --> Fase2["Fase 2<br/>Extracción Telehealth"]
    Fase2 --> Fase3["Fase 3<br/>Separación Booking vs Consultation"]
    Fase3 --> Fase4["Fase 4<br/>Backwards Compatibility Views"]
    Fase4 --> Fase5["Fase 5<br/>Deprecación Gradual"]
```

### Fase 1: Desacoplamiento de Efectos Secundarios (Completada)
- Implementación de la tabla `outbox_events` y los servicios `queueOutboxEvent` y `processOutboxEvents`.
- Las notificaciones por correo y push ya no se ejecutan dentro del hilo de la mutación de la cita, permitiendo que la persistencia sea atómica y pura.

### Fase 2: Extracción del Contexto de Telemedicina
1. Crear la tabla `telehealth_sessions`.
2. Migrar registros de videollamadas activas mediante script idempotente de migración de datos.
3. Modificar los endpoints de `/api/video/*` para operar directamente contra `telehealth_sessions`.

### Fase 3: Separación entre Reserva de Slot y Expediente Clínico
1. Crear `bookings` y `consultations`.
2. Crear triggers de replicación bidireccional entre `appointments` y las nuevas tablas durante el periodo de coexistencia.
3. Actualizar `src/services/appointments.service.ts` dividiéndolo en `src/services/bookings.service.ts` y `src/services/consultations.service.ts`.

### Fase 4: Vista de Compatibilidad hacia Atrás (`appointments_compat_view`)
Para no romper componentes de UI existentes ni queries heredadas:
```sql
CREATE OR REPLACE VIEW public.appointments AS
SELECT 
  b.id,
  b.vet_id,
  b.owner_id,
  b.pet_id,
  b.booking_date AS appointment_date,
  b.booking_time AS appointment_time,
  b.duration_minutes AS duration,
  b.status,
  b.cancellation_reason,
  c.reason,
  ts.room_url,
  ts.state AS live_status,
  (ts.id IS NOT NULL) AS is_virtual,
  b.created_at,
  b.updated_at
FROM public.bookings b
LEFT JOIN public.consultations c ON c.booking_id = b.id
LEFT JOIN public.telehealth_sessions ts ON ts.booking_id = b.id;
```
Permitiendo operaciones `INSTEAD OF INSERT/UPDATE` en la vista si fuera necesario.

### Fase 5: Deprecación Final
- Reemplazo de los consumidores de la vista por los servicios especializados.
- Eliminación de la vista y almacenamiento residual de columnas obsoletas.

---

## 4. Consecuencias y Beneficios

### Positivas
- **Aislamiento de Fallas:** Un fallo en la pasarela de WebRTC o en el servicio de video no compromete la reserva de la cita ni la base de datos de facturación.
- **Rendimiento y Menor Contención:** Reducción drástica de contención en PostgreSQL al separar transacciones de alta frecuencia (telemetría) de transacciones ACID críticas (pagos y reservas).
- **Seguridad RLS Granular:** Políticas de seguridad mucho más simples y auditables por dominio (el expediente médico solo es accesible bajo roles de consulta clínica; la sala de video solo bajo participantes validados).
- **Código Mantenible:** Módulos independientes de menos de 250 líneas con responsabilidad única.

### Negativas / Desafíos
- **Complejidad de Migración:** Requiere coordinar triggers de sincronización durante la etapa de transición de la Higuera Estranguladora.
- **Consistencia Eventual:** La orquestación entre reservas, consultas y facturación dependerá de eventos procesados a través del Outbox en lugar de transacciones monoliticas de una sola fila.
