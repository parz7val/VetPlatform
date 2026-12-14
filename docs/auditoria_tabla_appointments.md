# Auditoría Técnica y Arquitectónica Integral: Tabla `public.appointments`

**Documento de Diagnóstico y Plan de Desacoplamiento (God Entity Audit)**  
**Fecha:** 8 de Septiembre de 2026  
**Sistema:** Petfhans Platform (Core Database & Domain Engine)  
**Ambiente:** Supabase PostgreSQL (`0000_baseline.sql` + Migraciones Activas)  
**Referencia Arquitectónica:** [ADR 003: Descomposición de appointments](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/docs/adr_appointments_god_entity_refactoring.md)

---

> **Estado de Ejecución:** Este documento contiene el diagnóstico basal que motivó el refactor del God Entity `appointments`. Todas las etapas de remediación (Fases 1 a 5 del patrón Strangler Fig) **han sido 100% completadas**. Actualmente `public.appointments` es una **VISTA de compatibilidad** con triggers `INSTEAD OF` sobre las entidades canónicas `public.bookings` y `public.consultations`. Ver [auditoria_patron_strangler_fig.md](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/docs/auditoria_patron_strangler_fig.md).

## Tabla de Contenidos
1. [Resumen Ejecutivo y Diagnóstico de la God Entity](#1-resumen-ejecutivo-y-diagnóstico-de-la-god-entity)
2. [Análisis Estructural del Esquema (DDL y Columnas)](#2-análisis-estructural-del-esquema-ddl-y-columnas)
3. [Integridad Referencial y Mapeo de Relaciones (Foreign Keys)](#3-integridad-referencial-y-mapeo-de-relaciones-foreign-keys)
4. [Índices, Bloqueos y Rendimiento en Concurrencia](#4-índices-bloqueos-y-rendimiento-en-concurrencia)
5. [Auditoría de Seguridad RLS (Row Level Security & Anti-BOLA)](#5-auditoría-de-seguridad-rls-row-level-security--anti-bola)
6. [Auditoría de Funciones Almacenadas y RPCs (Discrepancias Críticas)](#6-auditoría-de-funciones-almacenadas-y-rpcs-discrepancias-críticas)
7. [Mapa de Acoplamiento en el Código Fuente (`src/`)](#7-mapa-de-acoplamiento-en-el-código-fuente-src)
8. [Matriz de Riesgo Arquitectónico y Operativo](#8-matriz-de-riesgo-arquitectónico-y-operativo)
9. [Hoja de Ruta de Remediación y Desacoplamiento (Strangler Fig)](#9-hoja-de-ruta-de-remediación-y-desacoplamiento-strangler-fig)

---

## 1. Resumen Ejecutivo y Diagnóstico de la God Entity

La tabla `public.appointments` constituye el núcleo transaccional más crítico y a la vez el mayor cuello de botella estructural de Petfhans Platform. Lo que comenzó como un modelo de reservas elemental ha evolucionado hacia una **God Entity** (Entidad Todopoderosa) que centraliza responsabilidades de **6 Bounded Contexts** disjuntos:

```mermaid
graph TD
    subgraph GodEntity["public.appointments (God Entity)"]
        direction TB
        c1["ID, Vet, Owner, Pet"]
        c2["Date, Time, Duration, Status"]
        c3["Reason, Notes, Cancellation"]
        c4["Modality, Is_Virtual, Vet_Joined, Owner_Joined"]
    end

    BC1["1. Agendamiento & Slots"] -->|Gestiona| c2
    BC2["2. Expediente Clínico"] -->|Almacena| c3
    BC3["3. Telemedicina & WebRTC"] -->|Persiste latencia y presencia| c4
    BC4["4. Facturación & Stripe"] -->|Subordina invoices| GodEntity
    BC5["5. IAM & Red Profesional"] -->|Determina vínculos| c1
    BC6["6. Mensajería & Notificaciones"] -->|Metadata en hilos| GodEntity

    style GodEntity fill:#f9f,stroke:#333,stroke-width:2px;
```

### Radiografía Cuantitativa del Acoplamiento:
- **17 columnas activas** que mezclan estados de reserva con banderas efímeras de videollamada WebRTC.
- **8 tablas con Foreign Keys entrantes** (`ON DELETE CASCADE` y `ON DELETE SET NULL`), generando riesgos de cascadas destructivas o bloqueos prolongados.
- **3 Foreign Keys salientes** sin índices compuestos optimizados para barridos multi-rol.
- **Más de 100 referencias directas en el código de aplicación (`src/`)**, repartidas entre páginas de UI, Server Actions, Servicios de dominio y Route Handlers.
- **Discrepancias en funciones RPC heredadas:** Referencias en `0000_baseline.sql` a columnas eliminadas (`clinic_id`) que pueden provocar fallos en tiempo de ejecución.

---

## 2. Análisis Estructural del Esquema (DDL y Columnas)

### 2.1 Definición DDL Vigente
```sql
CREATE TABLE IF NOT EXISTS public.appointments (
    id UUID DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    pet_id UUID NOT NULL REFERENCES public.pets(id),
    owner_id UUID NOT NULL REFERENCES public.profiles(id),
    vet_id UUID REFERENCES public.profiles(id),
    appointment_date DATE NOT NULL,
    appointment_time TIME WITHOUT TIME ZONE NOT NULL,
    duration INTEGER DEFAULT 30,
    reason TEXT NOT NULL,
    status TEXT DEFAULT 'pending'::TEXT,
    notes TEXT,
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    appointment_type TEXT DEFAULT 'programada'::TEXT NOT NULL,
    modality TEXT DEFAULT 'presencial'::TEXT NOT NULL,
    is_virtual BOOLEAN DEFAULT false NOT NULL,
    vet_joined BOOLEAN DEFAULT false NOT NULL,
    owner_joined BOOLEAN DEFAULT false NOT NULL,
    CONSTRAINT appointments_appointment_type_check CHECK (appointment_type = ANY (ARRAY['inmediata'::text, 'programada'::text])),
    CONSTRAINT appointments_modality_check CHECK (modality = ANY (ARRAY['presencial'::text, 'videollamada'::text])),
    CONSTRAINT appointments_status_check CHECK (status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'cancelled'::text, 'completed'::text, 'expired'::text]))
);
```

### 2.2 Auditoría Columna por Columna

| Columna | Tipo | Nulabilidad / Default | Bounded Context | Evaluación Crítica & Riesgos |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | `NOT NULL`, `uuid_generate_v4()` | IAM / Identidad | Correcto. Llave primaria inmutable. |
| `pet_id` | `UUID` | `NOT NULL`, FK `pets(id)` | Expediente Clínico | Correcto. No permite citas huérfanas de mascota. |
| `owner_id` | `UUID` | `NOT NULL`, FK `profiles(id)`| IAM / Tutor | Correcto. Identifica al cliente contratante. |
| `vet_id` | `UUID` | `NULLABLE`, FK `profiles(id)`| IAM / Veterinario | Nulable para admitir solicitudes inmediatas en cola de guardia antes de ser aceptadas. |
| `appointment_date` | `DATE` | `NOT NULL` | Agenda / Disponibilidad| Dependiente de la zona horaria. Representa la fecha local del veterinario. |
| `appointment_time` | `TIME` | `NOT NULL` | Agenda / Disponibilidad| Tipo `time without time zone`. Puede provocar desajustes al cambiar el huso horario si no se normaliza con `timezone('Europe/Madrid', ...)`. |
| `duration` | `INTEGER` | `DEFAULT 30` | Agenda / Disponibilidad| Duración en minutos. **Falta CHECK constraint:** No valida rangos válidos (ej. permite valores negativos o `0`). |
| `reason` | `TEXT` | `NOT NULL` | Clínico | Motivo de consulta. Adecuado. |
| `status` | `TEXT` | `DEFAULT 'pending'` | Ciclo de Vida | **CHECK Constraint:** Limita a `('pending', 'confirmed', 'cancelled', 'completed', 'expired')`. Históricamente el código intentó insertar `'pending_payment'`, lo cual rompe el constraint. |
| `notes` | `TEXT` | `NULLABLE` | Clínico / Observaciones| Mezcla notas del tutor con observaciones clínicas del veterinario. Violación de confidencialidad en RLS unificado. |
| `cancellation_reason`| `TEXT` | `NULLABLE` | Auditoría / Cancelación | Justificación del descarte o cancelación. |
| `created_at` | `TIMESTAMPTZ`| `DEFAULT now()` | Auditoría | Marca temporal de creación. |
| `updated_at` | `TIMESTAMPTZ`| `DEFAULT now()` | Auditoría | **Falla:** No existe un trigger de base de datos (`BEFORE UPDATE`) que actualice `updated_at = now()`. Depende exclusivamente de que el código de la aplicación lo envíe explícitamente. |
| `appointment_type` | `TEXT` | `DEFAULT 'programada'` | Agendamiento | CHECK `('inmediata', 'programada')`. |
| `modality` | `TEXT` | `DEFAULT 'presencial'` | Modalidad | CHECK `('presencial', 'videollamada')`. |
| `is_virtual` | `BOOLEAN`| `DEFAULT false` | Modalidad | **Redundancia Semántica Crítica:** `is_virtual = true` duplica exactamente a `modality = 'videollamada'`. Existe el riesgo de que una mutación actualice `modality` sin tocar `is_virtual`, dejando el registro en un estado inconsistente. |
| `vet_joined` | `BOOLEAN`| `DEFAULT false` | Telemedicina (WebRTC) | **Contención Transaccional:** Banderas de telepresencia efímera en una tabla financiera/clínica. Cada `join` a la llamada bloquea la fila completa mediante un `UPDATE`. |
| `owner_joined` | `BOOLEAN`| `DEFAULT false` | Telemedicina (WebRTC) | Idem a `vet_joined`. |

---

## 3. Integridad Referencial y Mapeo de Relaciones (Foreign Keys)

### 3.1 Claves Foráneas Salientes (Hacia Otras Tablas)
- `appointments_owner_id_fkey`: `owner_id` -> `profiles(id)` (Acción por defecto: `NO ACTION`).
- `appointments_pet_id_fkey`: `pet_id` -> `pets(id)` (Acción por defecto: `NO ACTION`).
- `appointments_vet_id_fkey`: `vet_id` -> `profiles(id)` (Acción por defecto: `NO ACTION`).
*Diagnóstico:* Al ser `NO ACTION`, si se intenta eliminar un perfil o una mascota que tiene citas asociadas, PostgreSQL abortará la transacción. Es adecuado para evitar el borrado accidental de registros históricos, pero obliga a soft-deletes en la capa de negocio.

### 3.2 Claves Foráneas Entrantes (Tablas Hijas Dependientes)
Actualmente existen **8 tablas secundarias** que dependen directamente de la clave primaria de `appointments`:

```mermaid
graph LR
    APP["public.appointments<br/>(PK: id)"]

    R1["appointment_ratings"] -->|ON DELETE CASCADE| APP
    R2["appointment_services"] -->|ON DELETE CASCADE| APP
    R3["call_sessions"] -->|ON DELETE CASCADE| APP
    R4["consultation_drafts"] -->|ON DELETE CASCADE| APP
    R5["consultation_transcript_entries"] -->|ON DELETE CASCADE| APP
    R6["transcription_token_grants"] -->|ON DELETE CASCADE| APP
    R7["invoices"] -->|ON DELETE SET NULL| APP
    R8["prescriptions"] -->|ON DELETE SET NULL| APP
```

#### Análisis de Impacto de Integridad:
1. **Borrado en Cascada (`CASCADE`):**
   - Eliminar una fila en `appointments` borrará instantáneamente las transcripciones de audio (`consultation_transcript_entries`), las sesiones de video (`call_sessions`), los borradores de IA (`consultation_drafts`) y las calificaciones (`appointment_ratings`).
   - En entornos médicos, esto supone una **violación de cumplimiento legal de conservación de expedientes clínicos**. Los expedientes médicos nunca deben destruirse en cascada tras la eliminación de una reserva.
2. **Desvinculación Nula (`SET NULL`):**
   - `invoices` y `prescriptions` mantienen `ON DELETE SET NULL`. Si se borra la cita, la factura queda huérfana (`appointment_id = NULL`), dificultando la conciliación contable con la pasarela de pagos.
3. **Enlaces Blandos (Sin FK a nivel BD):**
   - `conversations.metadata->>'appointment_id'`: Los hilos de mensajería están vinculados mediante JSONB sin clave foránea real.
   - `outbox_events.payload->>'appointmentId'`: Eventos asíncronos desacoplados.

---

## 4. Índices, Bloqueos y Rendimiento en Concurrencia

### 4.1 Índices Existentes
1. `appointments_pkey` (PRIMARY KEY, btree en `id`).
2. `idx_appointments_vet_id` (btree en `vet_id`).
3. `idx_appointments_owner_id` (btree en `owner_id`, añadido en `20260908100000`).
4. `idx_appointments_pet_id` (btree en `pet_id`, añadido en `20260908100000`).
5. `uq_appointments_vet_active_slot` (btree UNIQUE parcial en `(vet_id, appointment_date, appointment_time)` WHERE `status IN ('pending', 'confirmed')`, añadido en `20260902000000`).

### 4.2 Brechas de Indexación y Consultas Críticas
- **Falta de Índice para el Cron de Expiración:**
  La función `reconcile_expired_appointments` ejecuta periódicamente:
  ```sql
  UPDATE public.appointments
  SET status = 'expired'
  WHERE status IN ('pending', 'confirmed')
    AND timezone('Europe/Madrid', appointment_date + appointment_time + ...) < NOW();
  ```
  Al no existir un índice compuesto sobre `(status, appointment_date, appointment_time)`, esta consulta fuerza un **Sequential Scan** (barrido de tabla completa) sobre `appointments`, adquiriendo bloqueos que compiten con las reservas entrantes.
- **Falta de Índice para Filtros de Historial del Tutor:**
  El panel del cliente (`/owner/appointments`) filtra por `owner_id` ordenado por `appointment_date DESC`. Un índice compuesto `(owner_id, appointment_date DESC)` eliminará el costo de ordenamiento en memoria (*Sort operation*).

---

## 5. Auditoría de Seguridad RLS (Row Level Security & Anti-BOLA)

### 5.1 Estado Actual de las Políticas
La tabla tiene RLS activado (`ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;`), complementado por la migración `20260720000000` que ejecutó `REVOKE ALL ON TABLE public.appointments FROM anon;`.

Existen 3 políticas activas:
1. **`Owner gestiona sus citas`:**
   ```sql
   USING (owner_id = (SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid()))
   ```
2. **`vets_own_appointments`:**
   ```sql
   USING (
     vet_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())
     OR owner_id IN (SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid())
     OR public.get_user_role() = 'superadmin'
   )
   ```
3. **`superadmin_appointments`:**
   ```sql
   USING ((SELECT profiles.role FROM profiles WHERE profiles.user_id = auth.uid()) = 'superadmin')
   ```

### 5.2 Hallazgos y Vulnerabilidades en RLS
1. **Redundancia y Sobrecarga de CPU:**
   - La política `vets_own_appointments` ya incluye la verificación de `owner_id` y de `superadmin`, volviendo superfluas tanto a `Owner gestiona sus citas` como a `superadmin_appointments`.
   - Cada consulta evalúa subconsultas repetidas contra `profiles`. Al no estar envueltas en `(SELECT auth.uid())`, PostgreSQL puede no memoizar el resultado por fila evaluada.
2. **Ausencia de Restricción de Comandos (`FOR ALL` Indiscriminado):**
   - Las políticas no especifican `FOR SELECT`, `FOR UPDATE` o `FOR INSERT`. Operan sobre **todos los comandos**.
   - **Riesgo Anti-BOLA:** Dado que un tutor es dueño de su fila (`owner_id = profile.id`), si interactúa directamente con el cliente Supabase (sin pasar por el BFF), el motor RLS le permitiría ejecutar un `UPDATE appointments SET status = 'completed'` o `SET notes = '...'` sobre su propia cita, ya que la cláusula `USING` evalúa afirmativamente.
   - *Mitigación actual:* El BFF y las Server Actions operan con `createAdminClient` o validan roles manualmente en TypeScript, pero la defensa en profundidad en RLS está degradada.

---

## 6. Auditoría de Funciones Almacenadas y RPCs (Discrepancias Críticas)

### 6.1 Hallazgo Crítico 1: Incompatibilidad de Esquema en `close_appointment_transaction`
En `0000_baseline.sql` (líneas 348 y 374), la función de cierre de cita contiene:
```sql
SELECT id, status, owner_id, vet_id
INTO v_appt
FROM public.appointments
WHERE id = p_appointment_id
  AND clinic_id IS NULL       -- ⚠️ ERROR: clinic_id NO existe en appointments
FOR UPDATE;
```
*Diagnóstico:* En la migración `20260101000106_065_make_appointments_clinic_optional.sql` y subsecuentes, la columna `clinic_id` fue eliminada de `appointments` para adoptar el modelo single-tenant / profile-clinics. Sin embargo, la definición de la RPC en el archivo de baseline conservó el filtro `AND clinic_id IS NULL`. Si esta función es invocada directamente, **PostgreSQL arrojará el error `42703: column "clinic_id" does not exist`**, impidiendo que los veterinarios puedan finalizar consultas o generar facturas mediante este stored procedure.

### 6.2 Hallazgo Crítico 2: Incompatibilidad de Esquema en `search_clinics_proximity`
En `0000_baseline.sql` (líneas 833-839):
```sql
LEFT JOIN (
  SELECT
    a.clinic_id,             -- ⚠️ ERROR: clinic_id NO existe en appointments
    AVG(r.rating)::double precision AS avg_rating,
    COUNT(r.id)::bigint AS rating_count
  FROM public.appointments a
  JOIN public.appointment_ratings r ON r.appointment_id = a.id
  WHERE r.rated_by = 'owner'
  GROUP BY a.clinic_id
) avg_r ON avg_r.clinic_id = c.id
```
*Diagnóstico:* La búsqueda de clínicas por proximidad intenta agrupar valoraciones a través de `a.clinic_id`. La consulta fallará en tiempo de ejecución al invocar la función de búsqueda geolocalizada.

### 6.3 Función `create_appointment_with_services`
- **Estado:** Saludable.
- **Funcionamiento:** Bloquea la fila del veterinario en `profiles` con `FOR UPDATE` para serializar la concurrencia, valida que no esté en el pasado según `Europe/Madrid`, valida solapamiento de intervalos y realiza la inserción de la cabecera e ítems en `appointment_services` de forma atómica.

---

## 7. Mapa de Acoplamiento en el Código Fuente (`src/`)

Se identificaron más de 100 puntos de acoplamiento directo con `from('appointments')` en el backend y frontend:

```
src/
├── app/
│   ├── api/
│   │   ├── appointments/
│   │   │   ├── route.ts                        <-- Inserción y listado general
│   │   │   ├── immediate/route.ts              <-- Creación de cita inmediata
│   │   │   ├── slots/route.ts                  <-- Cálculo de huecos libres
│   │   │   ├── [id]/route.ts                   <-- Lectura y actualización de estado
│   │   │   ├── [id]/call/route.ts              <-- Control de videollamada y cierre
│   │   │   └── [id]/video-presence/route.ts    <-- Telemetría de presencia en video
│   │   ├── vet/appointments/
│   │   │   ├── new/route.ts                    <-- Cita creada manualmente por vet
│   │   │   ├── recent-unlinked/route.ts        <-- Citas para asociar a informes
│   │   │   ├── [id]/accept/route.ts            <-- Aceptación de cita programada
│   │   │   ├── [id]/accept-immediate/route.ts  <-- Aceptación de cita de guardia
│   │   │   └── [id]/reject/route.ts            <-- Rechazo de cita
│   │   ├── webhooks/payments/route.ts          <-- Reconciliación Stripe
│   │   └── conversations/route.ts              <-- Inyección de cita en chat
│   ├── owner/appointments/page.tsx             <-- Panel del tutor
│   ├── vet/(protected)/appointments/page.tsx   <-- Agenda del veterinario
│   └── vet/consultation/[id]/page.tsx          <-- Sala de consulta médica
├── services/
│   ├── appointments.service.ts                 <-- Orquestador monolítico (859 líneas)
│   ├── owner/appointments.ts                   <-- Consultas DTO para tutores
│   └── vet/agenda.ts                           <-- Consultas DTO para veterinarios
└── lib/
    ├── utils/appointments-reconciliation.ts    <-- Cron de expiración de citas
    ├── appointments/pending-queries.ts         <-- Consultas de estado
    └── informes/vet-owner-link.ts              <-- Verificación de vínculo clínico
```

---

## 8. Matriz de Riesgo Arquitectónico y Operativo

| Vector de Riesgo | Probabilidad | Impacto | Descripción del Escenario de Falla |
| :--- | :--- | :--- | :--- |
| **Contención por Telemetría WebRTC** | 🔴 Alta | 🔴 Crítico | Actualizaciones constantes de `vet_joined` y `owner_joined` provocan bloqueos a nivel de fila (`exclusive row locks`) que ralentizan la reconciliación de pagos con Stripe y la lectura de historias clínicas. |
| **Fallo en Cascada de RPC Legacy** | 🔴 Alta | 🔴 Crítico | Invocar `close_appointment_transaction` o `search_clinics_proximity` arroja error de base de datos debido a la columna inexistente `clinic_id`. |
| **Pérdida de Historial Clínico** | 🟡 Media | 🔴 Crítico | Un borrado accidental o administrativo de una cita arrastra en `CASCADE` informes médicos, consentimientos y transcripciones de IA. |
| **Sobreventa en Alta Concurrencia** | 🟢 Baja | 🟡 Medio | Mitigado recientemente por el script Lua en Redis y el índice único parcial `uq_appointments_vet_active_slot`. |
| **Escalamiento Indebido vía RLS** | 🟡 Media | 🟡 Medio | Un tutor podría mutar campos de notas u observaciones clínicas vía REST directo si no se aíslan las políticas por comando (`FOR UPDATE`). |

---

## 9. Hoja de Ruta de Remediación y Desacoplamiento (Strangler Fig)

Conforme al [ADR 003](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/docs/adr_appointments_god_entity_refactoring.md), la descomposición de la tabla se ejecutará siguiendo el patrón **Strangler Fig (Higuera Estranguladora)** en 5 etapas secuenciales, con validación en base de datos local y **0 regresiones**:

```mermaid
graph TD
    P0["Paso 0: Parche Inmediato de RPCs<br/>(Corregir clinic_id en close_appointment y search_clinics)"]
    P1["Paso 1: Extracción de Telemedicina<br/>(Crear telehealth_sessions y migrar presencia)"]
    P2["Paso 2: División de Dominio Core<br/>(Crear bookings y consultations)"]
    P3["Paso 3: Vistas de Compatibilidad<br/>(VIEW appointments con INSTEAD OF triggers)"]
    P4["Paso 4: Migración Progresiva de Servicios<br/>(Desacoplar appointments.service.ts)"]

    P0 --> P1 --> P2 --> P3 --> P4
```

### Acciones Inmediatas Recomendadas (Pre-Fase 2):
1. **Generar Migración de Corrección de RPCs:**
   Crear una migración local que redefina `close_appointment_transaction` y `search_clinics_proximity` eliminando cualquier referencia residual a `clinic_id` sobre la tabla `appointments`.
2. **Añadir Trigger para `updated_at`:**
   Garantizar la actualización automática de la marca de tiempo en modificaciones de fila.
3. **Completar Suite de Pruebas Unitarias de `appointments.service.ts`:**
   Implementar los casos de prueba definidos en el [Plan Maestro de Testing](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/docs/plan_de_testing_y_cobertura_pendiente.md) antes de iniciar la creación de las nuevas tablas.
