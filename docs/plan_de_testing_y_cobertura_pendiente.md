# Plan Maestro de Testing y Cobertura Pendiente — Petfhans Platform

**Documento Técnico de Aseguramiento de Calidad y Pruebas**  
**Estado:** Activo / Requisito Previo a Fase 2 de Desacoplamiento  
**Fecha:** 8 de Septiembre de 2026  
**Entorno de Validación:** Local Dev (`Supabase CLI 127.0.0.1:54322`, `Redis 6379`, `Mailpit 54324`)

---

## Tabla de Contenidos
1. [Resumen Ejecutivo y Estado Actual de la Suite](#1-resumen-ejecutivo-y-estado-actual-de-la-suite)
2. [Matriz de Trazabilidad y Análisis de Brechas (Gap Analysis)](#2-matriz-de-trazabilidad-y-análisis-de-brechas-gap-analysis)
3. [Pruebas Unitarias Pendientes (Unit Testing Scope)](#3-pruebas-unitarias-pendientes-unit-testing-scope)
4. [Pruebas de Integración Pendientes (BFF & Database Integration)](#4-pruebas-de-integración-pendientes-bff--database-integration)
5. [Pruebas End-to-End (E2E / Playwright Scenarios)](#5-pruebas-end-to-end-e2e--playwright-scenarios)
6. [Matriz de Pruebas Manuales y Checklist de QA](#6-matriz-de-pruebas-manuales-y-checklist-de-qa)
7. [Quality Gates y Criterios de Aceptación (Definition of Done)](#7-quality-gates-y-criterios-de-aceptación-definition-of-done)

---

## 1. Resumen Ejecutivo y Estado Actual de la Suite

El sistema cuenta actualmente con una suite sólida de pruebas unitarias y de infraestructura construida sobre **Vitest**:
- **903 tests ejecutándose satisfactoriamente** a través de 129 archivos de prueba (100% pasando).
- **Validaciones P0/P1 aprobadas:** Mitigación de CVE GHSA-23hp-3jrh-7fpw, bloqueo atómico por turnos en Redis mediante scripts Lua con rollback, mitigación de ataques de fuerza bruta en OTP, y ruteo Next-Action en Nginx.
- **Patrón Transaccional Outbox implementado:** Tabla `outbox_events`, encolado en `appointments.service.ts` (`appointment.created`, `appointment.cancelled`), cron `/api/cron/outbox` con procesamiento por lotes (`FOR UPDATE SKIP LOCKED`) y reintentos con backoff exponencial.

### ¿Por qué este documento?
Antes de iniciar la **Fase 2 de Desacoplamiento de la God Entity `appointments`** (según el [ADR 003](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/docs/adr_appointments_god_entity_refactoring.md)), es obligatorio contar con una red de contención de pruebas (Safety Net) que certifique que ninguna funcionalidad existente sufrirá regresiones al dividir la tabla y los servicios.

---

## 2. Matriz de Trazabilidad y Análisis de Brechas (Gap Analysis)

| Módulo / Flujo | Cobertura Actual | Brecha Identificada (GAP) | Nivel de Riesgo | Tipo de Test Requerido |
| :--- | :--- | :--- | :--- | :--- |
| **`appointments.service.ts` (Validación Zod)** | ✅ 100% en `appointmentSchema.safeParse` | No prueba lógica de negocio interna en `createAppointment`, fallos en outbox, ni fallos de DB | 🔴 Alto | Unitario (Mocks) |
| **`appointments.service.ts` (Cancelación y Reembolsos)** | ⚠️ Parcial en eventos outbox | No prueba política de cancelación <2h vs >24h ni deducción de penalización reputacional | 🔴 Alto | Unitario |
| **`appointments.service.ts` (Cierre de Cita)** | ❌ 0% | No prueba la invocación ni manejo de errores de la RPC `close_appointment_transaction` | 🔴 Alto | Integración / RPC |
| **API `/api/appointments` (POST)** | ❌ 0% | Contrato de entrada HTTP, autenticación vía cookies, Anti-BOLA de mascota no propia | 🔴 Alto | Integración HTTP |
| **API `/api/appointments/[id]/status` (PATCH)** | ❌ 0% | Verificación de que tutores no puedan cambiar status a `completed` directamente | 🔴 Alto | Integración HTTP (BFF) |
| **API `/api/appointments/[id]/video-presence`** | ❌ 0% | Verificación Anti-BOLA: usuarios terceros deben recibir 403 Forbidden | 🟡 Medio | Integración HTTP |
| **Cron `/api/cron/outbox`** | ✅ Procesamiento básico probado | Faltan tests de carga masiva, timeout de lock y rotación de estado a `failed` tras 5 intentos | 🟡 Medio | Integración |
| **Flujo Completo de Agendamiento** | ❌ Manual | No existe test E2E automatizado de Tutor agendando -> Notificación Outbox -> Vet aceptando | 🔴 Alto | E2E (Playwright) |
| **Videollamada y Telepresencia** | ❌ Manual | No existe test E2E automatizado de entrada a sala Daily/LiveKit -> presencia -> cierre | 🟡 Medio | E2E (Playwright) |

---

## 3. Pruebas Unitarias Pendientes (Unit Testing Scope)

### 3.1 `src/services/appointments.service.ts`
Ubicación del archivo a expandir: [`src/services/__tests__/appointments.service.domain.test.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/services/__tests__/appointments.service.domain.test.ts)

#### Casos de Prueba Críticos:
1. **`createAppointment` — Manejo de Errores y Rollback:**
   - **UT-APP-01:** Si la inserción en `appointments` falla (ej. error de clave foránea o timeout), `queueOutboxEvent` **no** debe ejecutarse y el lock de Redis debe ser liberado inmediatamente.
   - **UT-APP-02:** Si la mascota (`petId`) pertenece a otro tutor diferente al autenticado, el servicio debe retornar `{ success: false, error: 'Sin acceso a esta mascota' }` antes de interactuar con la base de datos o adquirir locks.
   - **UT-APP-03:** Citas en el pasado relativo a la zona horaria del servidor (`Europe/Madrid`) deben ser rechazadas con `{ success: false, error: 'No se pueden programar citas en el pasado' }`.
   - **UT-APP-04:** Manejo de fallo no bloqueante en el Outbox: Si `queueOutboxEvent` lanza una excepción pero la cita ya fue confirmada en BD, documentar y verificar la política de resiliencia (alerta crítica en logs sin abortar la respuesta al usuario si la transacción de BD fue confirmada).

2. **`cancelAppointment` — Políticas Horarias y Reembolsos:**
   - **UT-APP-05:** Cancelación por parte del tutor con **más de 24 horas** de anticipación: Estado pasa a `'cancelled'`, motivo registrado, reembolso 100% elegible y evento `appointment.cancelled` encolado con `refundEligible: true`.
   - **UT-APP-06:** Cancelación por parte del tutor con **menos de 2 horas** de anticipación: Estado pasa a `'cancelled'`, reembolso no elegible (`refundEligible: false`), evento outbox emitido indicando retención de tarifa.
   - **UT-APP-07:** Cancelación iniciada por el veterinario: Siempre genera reembolso íntegro al tutor (`refundEligible: true`), independientemente del tiempo previo, y actualiza la reputación del veterinario.
   - **UT-APP-08:** Idempotencia de cancelación: Si la cita ya está cancelada o completada, una segunda llamada debe retornar un error controlado sin disparar eventos duplicados en el Outbox.

3. **`closeAppointment` — Cierre y Facturación:**
   - **UT-APP-09:** Cuando el veterinario asignado cierra la cita, llama a la RPC `close_appointment_transaction` con los IDs correctos y vincula la conversación de chat existente.
   - **UT-APP-10:** Anti-IDOR: Si un veterinario distinto al asignado intenta cerrar la cita, el servicio rechaza la petición con `42501 (Sin permisos)`.

### 3.2 `src/services/outbox/outbox.service.ts`
Ubicación del archivo: [`src/services/outbox/__tests__/outbox.service.test.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/services/outbox/__tests__/outbox.service.test.ts)

#### Casos de Prueba Críticos:
- **UT-OUT-01 (Dead-Letter Transition):** Un evento que falla por 5ª vez consecutiva debe actualizar su estado a `'failed'`, registrar el último `error_message` y no volver a ser seleccionado por el cron de procesamiento estándar.
- **UT-OUT-02 (Payload Sanitization):** Encolar un evento con carácteres especiales o JSON anidado complejo debe persistirse e hidratarse de forma idéntica sin corrupción de tipos.
- **UT-OUT-03 (Worker Concurrency Isolation):** Simular dos workers concurrentes ejecutando `processOutboxEvents`: gracias a `FOR UPDATE SKIP LOCKED`, ningún evento debe ser procesado dos veces.

---

## 4. Pruebas de Integración Pendientes (BFF & Database Integration)

### 4.1 Endpoints de API BFF (Next.js App Router)
Ubicación propuesta: `src/app/api/appointments/__tests__/`

#### 1. `POST /api/appointments`
- **IT-API-01 (Unauthenticated):** Petición sin cookies de sesión Supabase retorna `401 Unauthorized`.
- **IT-API-02 (Rate Limit Trigger):** Si un cliente envía más de 10 solicitudes de creación por minuto, Redis Rate Limiter retorna `429 Too Many Requests`.
- **IT-API-03 (Zod Schema Validation):** Payload con campos faltantes (`reason` vacío o `modality` inválida) retorna `400 Bad Request` con detalles de validación.
- **IT-API-04 (Successful Creation Flow):** Payload válido crea la fila en Supabase, encola el evento en `outbox_events` y retorna `201 Created` con el ID de la cita.

#### 2. `PATCH /api/appointments/[id]/status`
- **IT-API-05 (Privilege Escalation Block):** Tutor autenticado intenta enviar `{ status: 'completed' }` -> Falla con `403 Forbidden` (solo el veterinario asignado puede completar una cita).
- **IT-API-06 (Valid Transition):** Veterinario asignado transiciona de `pending` a `confirmed` -> Se actualiza el registro y se dispara evento outbox de confirmación.

#### 3. `POST /api/appointments/[id]/video-presence`
- **IT-API-07 (Anti-BOLA):** Usuario C (ajeno a la cita) intenta marcar presencia en una cita entre Usuario A y Veterinario B -> `403 Forbidden`.
- **IT-API-08 (Telemetry Update):** Veterinario B marca presencia -> Se actualiza `vet_joined = true` y no afecta otros campos de la cita.

#### 4. `POST /api/cron/outbox`
- **IT-API-09 (Cron Security Header):** Petición sin encabezado `Authorization: Bearer <CRON_SECRET>` retorna `401 Unauthorized`.
- **IT-API-10 (Batch Execution):** Procesa hasta 50 eventos pendientes en un solo ciclo, despachando correos simulados vía mock y actualizando el estado de cada evento a `completed`.

### 4.2 Pruebas de Base de Datos y Restricciones PostgreSQL
- **IT-DB-01 (Race Condition en Slot Único):** Intentar insertar dos citas simultáneas para el mismo `(vet_id, appointment_date, appointment_time)` con estado `pending` o `confirmed`: El índice `uq_appointments_vet_active_slot` debe forzar error `23505 (unique_violation)` en la segunda transacción.
- **IT-DB-02 (Aislamiento RLS en Consultas):** 
  - Al ejecutar `SELECT * FROM appointments` con el cliente anonimizado de Tutor A, solo se devuelven citas con `owner_id = Tutor A`.
  - Tutor B nunca ve registros de Tutor A.

---

## 5. Pruebas End-to-End (E2E / Playwright Scenarios)

Las pruebas E2E validarán la experiencia del usuario de punta a punta en el navegador, asegurando que las integraciones entre UI, Server Actions, API, Supabase y Redis funcionen armónicamente.

```mermaid
sequenceDiagram
    autonumber
    actor Tutor as Tutor (Juan)
    participant UI as Petfhans Web UI
    participant BFF as Next.js BFF
    participant DB as Supabase DB
    participant Redis as Redis Cache
    actor Vet as Veterinario (Dra. Sanchez)

    Tutor->>UI: Selecciona fecha y turno en agenda
    UI->>BFF: POST /api/appointments/slots
    BFF->>DB: Verifica disponibilidad
    BFF-->>UI: Retorna slots disponibles
    Tutor->>UI: Confirma reserva con motivo y mascota
    UI->>BFF: POST /api/appointments
    BFF->>Redis: Adquiere lock atómico (appointment:lock)
    BFF->>DB: INSERT appointments + INSERT outbox_events
    BFF->>Redis: Libera lock
    BFF-->>UI: 201 Cita Creada
    Note over DB,Vet: Cron Outbox despacha email y notificación
    Vet->>UI: Abre panel de citas pendientes
    UI->>BFF: GET /api/vet/appointments/pending
    Vet->>UI: Clic en "Aceptar Cita"
    UI->>BFF: POST /api/vet/appointments/[id]/accept
    BFF->>DB: UPDATE appointments SET status = 'confirmed'
    BFF-->>UI: Cita confirmada
```

### Escenarios E2E Automatizados:

#### Escenario E2E 1: Flujo Dorado de Agendamiento Programado
1. **Paso 1:** Iniciar sesión como Tutor (`owner@petfhans.com`).
2. **Paso 2:** Navegar a `/directorio` y seleccionar el perfil del veterinario de prueba.
3. **Paso 3:** Seleccionar mascota "Firulais", seleccionar modalidad "Presencial", fecha mañana a las 10:00 y motivo "Chequeo preventivo".
4. **Paso 4:** Enviar formulario y verificar redirección a `/owner/appointments` con toast de confirmación.
5. **Paso 5:** Verificar en base de datos: Cita en estado `pending`, evento en `outbox_events` con tipo `appointment.created`.
6. **Paso 6:** Iniciar sesión en navegador secundario como Veterinario (`vet@petfhans.com`).
7. **Paso 7:** Ingresar a `/vet/appointments/pending`, localizar la cita y pulsar "Aceptar".
8. **Paso 8:** Verificar que el estado pase a `confirmed` y el tutor reciba el aviso en tiempo real.

#### Escenario E2E 2: Consulta Virtual Inmediata y Cierre Clínico
1. **Paso 1:** Tutor solicita videoconsulta inmediata desde `/owner/appointments/book?type=inmediata`.
2. **Paso 2:** Veterinario de guardia acepta la consulta.
3. **Paso 3:** Ambos usuarios entran a `/vet/consultation/[id]` y `/owner/appointments/[id]`.
4. **Paso 4:** Se valida que se registren los eventos de presencia (`vet_joined: true`, `owner_joined: true`).
5. **Paso 5:** El veterinario completa el informe clínico, añade diagnóstico y pulsa "Finalizar Consulta".
6. **Paso 6:** Se verifica la generación del borrador de factura en `invoices` y el cierre de la sesión de llamada en `call_sessions`.

#### Escenario E2E 3: Cancelación y Liberación Inmediata de Turno
1. **Paso 1:** Tutor cancela una cita programada para dentro de 3 días desde el panel.
2. **Paso 2:** El sistema actualiza el estado a `cancelled`.
3. **Paso 3:** El evento `appointment.cancelled` es encolado en `outbox_events`.
4. **Paso 4:** Inmediatamente, otro usuario consulta los turnos de ese día: el horario de las 10:00 debe figurar como disponible nuevamente (`available: true`).

---

## 6. Matriz de Pruebas Manuales y Checklist de QA

Para ejecutar durante la sesión interactiva antes de autorizar la migración a la nube o el refactor de desacoplamiento:

### 6.1 Checklist de Configuración Local
- [ ] Supabase local levantado: `supabase start` (Studio en `http://127.0.0.1:54323`).
- [ ] Redis local levantado: `docker start petfhans-redis` (puerto `6379`).
- [ ] Mailpit activo: `http://127.0.0.1:54324` para interceptar emails salientes.
- [ ] Next.js en ejecución: `npm run dev` en `http://localhost:3000`.

### 6.2 Casos de Prueba Manuales

#### Caso M-01: Verificación de Doble Reserva Concurrente (Race Condition Manual)
```bash
# Terminal 1: Intentar reservar slot simultáneo
curl -X POST http://localhost:3000/api/appointments \
  -H "Content-Type: application/json" \
  -H "Cookie: <SESSION_TUTOR_A>" \
  -d '{"vetId":"b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22","petId":"a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11","appointmentDate":"2026-09-15","appointmentTime":"11:00","duration":30,"reason":"Vacunación","appointmentType":"programada","modality":"presencial"}' &

# Terminal 2: Inmediatamente disparar la misma hora para Tutor B
curl -X POST http://localhost:3000/api/appointments \
  -H "Content-Type: application/json" \
  -H "Cookie: <SESSION_TUTOR_B>" \
  -d '{"vetId":"b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22","petId":"c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33","appointmentDate":"2026-09-15","appointmentTime":"11:00","duration":30,"reason":"Chequeo","appointmentType":"programada","modality":"presencial"}' &
wait
```
- **Resultado Esperado:** Una petición responde `201 Created` y la otra responde `409 Conflict` o `400 Bad Request` indicando "Horario no disponible". Nunca dos citas en el mismo horario.

#### Caso M-02: Procesamiento del Cron de Outbox
```bash
# Disparar el despachador de eventos Outbox
curl -X POST http://localhost:3000/api/cron/outbox \
  -H "Authorization: Bearer <CRON_SECRET_LOCAL>" \
  -w "\nHTTP Status: %{http_code}\n"
```
- **Resultado Esperado:** Retorna `200 OK` con `{ "processed": N, "failed": 0 }`.
- **Verificación:** En Mailpit (`http://localhost:54324`) aparece el email de notificación formateado, y en la tabla `outbox_events` de Supabase el evento pasa a `status = 'completed'`.

#### Caso M-03: Validación Anti-BOLA en Presencia de Video
```bash
# Como Tutor A, intentar enviar presencia para la cita de Tutor B
curl -X POST http://localhost:3000/api/appointments/<ID_CITA_TUTOR_B>/video-presence \
  -H "Content-Type: application/json" \
  -H "Cookie: <SESSION_TUTOR_A>" \
  -d '{"role":"owner"}' \
  -w "\nHTTP Status: %{http_code}\n"
```
- **Resultado Esperado:** Código `403 Forbidden` (`{"error": "Sin permisos para esta cita"}`).

---

## 7. Quality Gates y Criterios de Aceptación (Definition of Done)

Para considerar cerrado el perímetro de testing y dar luz verde a la refactorización arquitectónica de la tabla `appointments`, deben cumplirse obligatoriamente los siguientes criterios:

1. **Suite de Pruebas Automatizadas en Verde:**
   - `npm test -- --run` con 0 errores (cobertura >85% en `src/services/` y `src/services/outbox/`).
   - `npx vitest run src/services/__tests__/` pasando al 100%.
2. **Cero Errores de Tipado Estricto:**
   - `npx tsc --noEmit` completado limpiamente con 0 errores.
3. **Cero Fugas Transaccionales:**
   - Cada inserción de cita genera exactamente un evento en `outbox_events` con el payload canónico tipado.
4. **Aprobación de la Auditoría Técnica de `appointments`:**
   - Haber revisado y remediado las discrepancias de `clinic_id` en las funciones PL/pgSQL documentadas en la auditoría de la tabla.
5. **Autorización Humana Explícita:**
   - Ninguna migración o cambio de esquema se despliega a la base de datos remota (`supabase db push`) sin previa verificación local y aprobación explícita del usuario.
