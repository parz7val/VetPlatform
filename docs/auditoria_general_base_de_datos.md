# Auditoría Integral de Base de Datos y Matriz de Impacto (Blast Radius) — Petfhans Platform

**Manual Maestro de Dependencias, Integridad Referencial y Prevención de Rupturas**  
**Fecha de Emisión:** 8 de Septiembre de 2026  
**Sistema:** Petfhans Platform (Motor PostgreSQL en Supabase)  
**Alcance:** 47 Tablas de Producción (`public`), 6 Tablas de RAG/Vectores (`kb`), 67 Claves Foráneas, 39 Cascadas, 13 Triggers, 76 Políticas RLS, 33 Funciones Almacenadas.

---

## Tabla de Contenidos
1. [Objetivo y Diagnóstico General](#1-objetivo-y-diagnóstico-general)
2. [Matriz de Clasificación por Tiers y Radio de Explosión (Blast Radius)](#2-matriz-de-clasificación-por-tiers-y-radio-de-explosión-blast-radius)
3. [Grafo de Dependencias e Integridad Referencial (Inbound & Outbound FKs)](#3-grafo-de-dependencias-e-integridad-referencial-inbound--outbound-fks)
4. [🚨 Análisis Crítico de Cascadas Destructivas (ON DELETE CASCADE)](#4--análisis-crítico-de-cascadas-destructivas-on-delete-cascade)
5. [Auditoría de Triggers y Efectos Secundarios Ocultos](#5-auditoría-de-triggers-y-efectos-secundarios-ocultos)
6. [Auditoría de Procedimientos Almacenados (PL/pgSQL) y Rupturas Latentes](#6-auditoría-de-procedimientos-almacenados-plpgsql-y-rupturas-latentes)
7. [Auditoría de Políticas de Seguridad RLS (Row Level Security)](#7-auditoría-de-políticas-de-seguridad-rls-row-level-security)
8. [Inventario de Tablas Huérfanas y Deuda Técnica de Esquema](#8-inventario-de-tablas-huérfanas-y-deuda-técnica-de-esquema)
9. [Protocolo de Seguridad para Migraciones Futuras (Checklist Anti-Caídas)](#9-protocolo-de-seguridad-para-migraciones-futuras-checklist-anti-caídas)

---

## 1. Objetivo y Diagnóstico General

> **"Si hacemos cambios en una tabla sin saber qué va a caer, es un riesgo inaceptable."**

En una arquitectura relacional moderna conectada con Next.js BFF (*Backend for Frontend*), modificar o eliminar una columna o tabla puede desencadenar fallos en cascada en 5 capas distintas:
1. **Capa Relacional de Base de Datos:** `ON DELETE CASCADE` o `RESTRICT` destruyen o bloquean transacciones.
2. **Capa Procedural:** Procedimientos almacenados (`PL/pgSQL`), funciones RPC y triggers que hacen `SELECT`, `INSERT` o `UPDATE` sobre columnas alteradas arrojan errores fatales de SQL (`42703: column does not exist`).
3. **Capa de Seguridad (RLS):** Subconsultas en políticas de seguridad que dependen de tablas relacionadas quedan invalidadas, cerrando o abriendo el acceso de forma inadvertida.
4. **Capa de Aplicación (BFF / Services):** Consultas `admin.from('table').select(...)` fallan con excepciones de runtime.
5. **Capa de Interfaces de Usuario:** Componentes de React que esperan estructuras tipadas sufren caídas por `TypeError: undefined`.

Esta auditoría mapea el **Grafo Completo de Dependencias** de la base de datos de Petfhans para que cualquier cambio futuro cuente con un mapa de impacto exacto y predecible.

---

## 2. Matriz de Clasificación por Tiers y Radio de Explosión (Blast Radius)

El sistema clasifica las tablas en **4 Tiers de Criticidad** basados en su **Radio de Explosión** (número de claves foráneas entrantes, funciones PL/pgSQL asociadas, triggers y archivos en `src/` que las consultan):

```mermaid
graph TD
    subgraph T0["TIER 0 — Tablas Fundacionales (Catastrophic Blast Radius)"]
        direction LR
        P["profiles<br/>(39 In-FKs, 161 Archivos)"]
        PET["pets<br/>(9 In-FKs, 51 Archivos)"]
        APP["appointments<br/>(8 In-FKs, 58 Archivos)"]
    end

    subgraph T1["TIER 1 — Entidades Core de Dominio (High Impact)"]
        direction LR
        MED["medical_records"]
        INV["invoices"]
        PROD["products"]
        CONV["conversations"]
        NOTIF["notifications"]
        PRES["prescriptions"]
        SRV["medical_services"]
        CALL["call_sessions"]
    end

    subgraph T2["TIER 2 — Entidades Secundarias / Operativas"]
        direction LR
        ORD["orders"]
        PAY["payments"]
        OUT["outbox_events"]
        ACC["pet_access"]
        REQ["support_requests"]
    end

    subgraph T3["TIER 3 — Vestigios Legacy / Dormantes"]
        direction LR
        LEG1["independent_vet / independent_vets"]
        LEG2["clinic_blocks / clinic_join_requests"]
        LEG3["clinic_tiers / pet_clinics"]
    end

    T0 --> T1
    T1 --> T2
    T2 -.-> T3
```

### 2.1 Detalle de Tiers

| Tier | Criterio de Inclusión | Tablas Comprendidas | Impacto ante Modificación no Coordinada |
| :--- | :--- | :--- | :--- |
| **Tier 0: Catastrófico** | Inbound FKs $\ge 5$ o Archivos en `src/` $\ge 50$ | `profiles`, `pets`, `appointments` | **Caída Sistémica Total.** Paraliza autenticación, agendamiento, expedientes médicos y facturación. |
| **Tier 1: Alto Impacto** | Inbound FKs $\ge 2$ o Archivos en `src/` $\ge 5$ | `products`, `invoices`, `medical_records`, `conversations`, `medical_services`, `call_sessions`, `clinic_schedules`, `conversation_messages`, `invitations`, `notifications`, `pet_files`, `prescriptions`, `product_views_log`, `vet_team_member`, `ai_agent`, `appointment_ratings`, `appointment_services`, `consultation_drafts`, `access_requests` | **Falla Mayor de Módulo.** Rompe flujos específicos (ej. chat en tiempo real, emisión de recetas, tienda o telemedicina). |
| **Tier 2: Localizado** | Inbound FKs $\ge 1$ o Archivos en `src/` $\ge 1$ | `orders`, `user_plans`, `auth_attempts`, `care_requests`, `consultation_transcript_entries`, `invoice_items`, `order_items`, `outbox_events`, `payments`, `pet_access`, `product_reviews`, `record_addenda`, `support_requests`, `transcription_token_grants`, `vet_invitations`, `video_provider_settings` | **Impacto Aislado.** Afecta únicamente al endpoint o pantalla específica que consume la entidad. |
| **Tier 3: Dormante / Legacy** | Inbound FKs $= 0$ y Archivos en `src/` $= 0$ | `clinic_blocks`, `clinic_join_requests`, `clinic_tiers`, `habit_logs`, `independent_vet`, `independent_vets`, `maintenance_logs`, `pet_clinics`, `subscription_plans` | **Cero Impacto Inmediato.** Tablas heredadas de migraciones anteriores. Candidatas a deprecación planificada. |

---

## 3. Grafo de Dependencias e Integridad Referencial (Inbound & Outbound FKs)

### 3.1 Tier 0: Tablas Fundacionales (El Núcleo del Sistema)

#### 1. Tabla `profiles` (Master Identity Hub)
* **Columnas:** 23 columnas (`id`, `user_id`, `role`, `full_name`, `email`, `phone`, `avatar_url`, `is_available`, `location`, `gender`, `notifications_enabled`, etc.).
* **Claves Foráneas Salientes:** 2 (hacia `auth.users`, `user_plans`).
* **Claves Foráneas Entrantes (39 tablas dependen de `profiles`):**
  - Acceso & Permisos: `access_requests` (2 FKs: `requester_id`, `tutor_id`), `care_requests`, `pet_access`.
  - Agendamiento & Telemedicina: `appointments` (`owner_id`, `vet_id`), `call_sessions` (`started_by`, `ended_by`), `clinic_schedules`.
  - Expediente Clínico: `pets` (`owner_id`, `assigned_vet_id`), `medical_records` (`vet_id`), `prescriptions` (`vet_id`), `record_addenda` (`author_id`).
  - Facturación & Marketplace: `invoices` (`vet_id`), `orders` (`owner_id`), `products` (`vet_id`), `product_reviews`, `product_views_log`.
  - Mensajería & Red: `conversations` (`owner_id`, `vet_id`), `conversation_messages` (`sender_profile_id`), `notifications` (`recipient_id`), `vet_team_member` (`owner_vet_id`, `member_vet_id`), `vet_live_locations`.
* **Archivos que la consumen en `src/`:** **161 archivos**.
* **Funciones PL/pgSQL que la tocan:** 18 funciones.
* **Triggers:** 3 triggers activos (`handle_independent_vet_sync` INSERT/UPDATE, `set_profiles_updated_at`).
* **⚠️ Regla de Oro:** **NUNCA modificar tipos de columna, renombrar ni eliminar columnas de `profiles` sin una migración con vistas de compatibilidad y despliegue coordinado en dos fases.**

#### 2. Tabla `pets` (Subject Hub)
* **Columnas:** 17 columnas (`id`, `owner_id`, `name`, `species`, `breed`, `birth_date`, `weight`, `gender`, `microchip`, `photo_url`, `notes`, `is_deceased`, `assigned_vet_id`, etc.).
* **Claves Foráneas Entrantes (9 tablas dependen de `pets`):**
  `appointments`, `medical_records`, `prescriptions`, `pet_access`, `pet_clinics`, `pet_files`, `habit_logs`, `care_requests`, `access_requests`.
* **Archivos que la consumen en `src/`:** **51 archivos**.
* **Trigger:** `trg_guard_pets_owner_id` (impide reasignación fraudulenta del tutor).

#### 3. Tabla `appointments` (Transaction & Booking Hub)
* **Columnas:** 18 columnas (`id`, `pet_id`, `owner_id`, `vet_id`, `appointment_date`, `appointment_time`, `duration`, `reason`, `status`, `modality`, `is_virtual`, `vet_joined`, `owner_joined`, etc.).
* **Claves Foráneas Entrantes (8 tablas dependen de `appointments`):**
  `appointment_ratings`, `appointment_services`, `call_sessions`, `consultation_drafts`, `consultation_transcript_entries`, `transcription_token_grants`, `invoices`, `prescriptions`.
* **Archivos que la consumen en `src/`:** **58 archivos**.

---

## 4. Análisis Crítico de Cascadas Destructivas (ON DELETE CASCADE)

La base de datos contiene **39 relaciones configuradas con `ON DELETE CASCADE`**. Aunque agilizan el borrado en entornos de desarrollo, en un sistema de telemedicina veterinaria representan un **grave riesgo de cumplimiento legal, pérdida de auditoría y descalabro contable**:

### 4.1 Riesgos Críticos Detectados:

| Evento de Borrado | Tablas Arrastradas en Cascada | Riesgo Operativo y Legal | Recomendación Inmediata |
| :--- | :--- | :--- | :--- |
| `DELETE FROM profiles WHERE id = <VET_ID>` | `invoices.vet_id`<br/>`prescriptions.vet_id`<br/>`orders.owner_id`<br/>`conversation_messages`<br/>`clinic_schedules` | **Violación Tributaria y Sanitaria:** Se destruyen facturas emitidas y recetas farmacológicas previas, impidiendo la trazabilidad fiscal y auditorías veterinarias. | Cambiar a `ON DELETE RESTRICT` o implementar borrado lógico (*Soft-Delete* con `deleted_at`). |
| `DELETE FROM pets WHERE id = <PET_ID>` | `medical_records.pet_id`<br/>`prescriptions.pet_id`<br/>`pet_files.pet_id`<br/>`habit_logs.pet_id` | **Pérdida Irreversible de Historial Clínico:** La ley de protección y bienestar animal exige la conservación del expediente clínico histórico del animal aunque cambie de dueño o fallezca. | Cambiar a `ON DELETE RESTRICT`. El borrado de mascotas debe ser lógico (`is_active = false` o `is_deceased = true`). |
| `DELETE FROM appointments WHERE id = <APPT_ID>` | `call_sessions`<br/>`consultation_drafts`<br/>`consultation_transcript_entries`<br/>`transcription_token_grants`<br/>`appointment_services`<br/>`appointment_ratings` | **Destrucción de Evidencia de Teleconsulta:** Se borran las grabaciones y transcripciones generadas por la IA médica durante la consulta. | Desacoplar telemedicina mediante `telehealth_sessions` y cambiar las cascadas clínicas a `RESTRICT`. |
| `DELETE FROM conversations WHERE id = <ID>` | `conversation_messages.conversation_id` | Pérdida total del historial de chat entre tutor y veterinario. | Aceptable únicamente si el borrado de conversaciones es una acción explícita de privacidad solicitada por el usuario (GDPR). |
| `DELETE FROM invoices WHERE id = <ID>` | `invoice_items.invoice_id` | Se borran los conceptos individuales de la factura. | Aceptable para borradores (`status = 'draft'`), pero peligroso si la factura ya fue pagada. |

---

## 5. Auditoría de Triggers y Efectos Secundarios Ocultos

Actualmente existen **13 triggers activos** en PostgreSQL. Cualquier operación `INSERT`, `UPDATE` o `DELETE` sobre estas tablas dispara lógica procedural automática que debe considerarse en el código de TypeScript:

| Tabla | Momento / Evento | Función Ejecutada | Efecto Secundario en la Base de Datos |
| :--- | :--- | :--- | :--- |
| `profiles` | `BEFORE UPDATE` | `public.set_profiles_updated_at()` | Actualiza `updated_at = NOW()` en la fila del perfil. |
| `profiles` | `AFTER INSERT` | `public.handle_independent_vet_sync()` | Si `role IN ('veterinarian', 'vet_admin')`, hace **UPSERT automático** en `public.independent_vet`. |
| `profiles` | `AFTER UPDATE` | `public.handle_independent_vet_sync()` | Sincroniza cambios de nombre, avatar, email, teléfono y ubicación con `public.independent_vet`. Si el rol se degrada, lo **borra** de `independent_vet` y `vet_team_member`. |
| `pets` | `BEFORE INSERT OR UPDATE` | `public.guard_pets_owner_id()` | **Regla Anti-Fraude:** Impide que un tutor reasigne la propiedad de una mascota a otro tutor a menos que sea `superadmin`. |
| `conversation_messages` | `AFTER INSERT` | `public.bump_conversation_last_message()` | Actualiza `last_message_at = NOW()` y `updated_at = NOW()` en la tabla padre `conversations`. |
| `notifications` | `BEFORE INSERT` | `public.filter_disabled_notifications()` | Comprueba las preferencias de notificación del perfil; si el usuario tiene deshabilitado ese canal, suprime la inserción. |
| `notifications` | `BEFORE INSERT OR UPDATE` | `public.set_notification_recipient_user_id()` | Resuelve automáticamente el `user_id` de Auth a partir del `recipient_id` del perfil. |
| `access_requests` | `BEFORE INSERT OR UPDATE` | `public.set_access_request_tutor_user_id()` | Resuelve automáticamente el `tutor_user_id` a partir del perfil del tutor. |
| `call_sessions` | `BEFORE UPDATE` | `public.set_call_session_updated_at()` | Actualiza `updated_at = NOW()` en la llamada. |
| `pet_access` | `BEFORE UPDATE` | `public.set_updated_at()` | Actualiza `updated_at = NOW()`. |
| `orders` | `BEFORE UPDATE` | `extensions.moddatetime('updated_at')` | Actualiza `updated_at = NOW()`. |
| `record_addenda` | `BEFORE DELETE` | `public.record_addenda_prevent_mutation()` | **Inmutabilidad Médica:** Arroja una excepción impidiendo que cualquier adenda clínica sea eliminada. |
| `record_addenda` | `BEFORE UPDATE` | `public.record_addenda_prevent_mutation()` | **Inmutabilidad Médica:** Arroja una excepción impidiendo que cualquier adenda clínica sea modificada. |

### Anomalía Detectada en Triggers de Tiempo:
Las tablas `appointments`, `pets`, `medical_records`, `prescriptions` e `invoices` **NO tienen triggers de `set_updated_at`**. Si una mutación en TypeScript no incluye explícitamente `updated_at: new Date().toISOString()`, la columna queda desfasada con la fecha de la modificación real.

---

## 6. Auditoría de Procedimientos Almacenados (PL/pgSQL) y Rupturas Latentes

Se auditaron las **33 funciones almacenadas** en busca de referencias a columnas eliminadas o firmas rotas:

```mermaid
graph TD
    subgraph ErroresCriticos["🚨 DISCREPANCIAS DE ESQUEMA ENCONTRADAS"]
        E1["close_appointment_transaction<br/>Filtra por: appointments.clinic_id IS NULL<br/>💥 Error 42703 (columna no existe)"]
        E2["search_clinics_proximity<br/>Agrupa por: a.clinic_id FROM appointments a<br/>💥 Error 42703 (columna no existe)"]
        E3["sync_profile_to_profile_clinics<br/>Trigger huérfano que evalúa NEW.clinic_id en profiles<br/>⚠️ Código muerto"]
    end
```

### 6.1 Detalle de las Discrepancias Identificadas:

1. **`close_appointment_transaction(p_appointment_id uuid, p_vet_id uuid)`:**
   - **Ubicación en Baseline:** `0000_baseline.sql` líneas 348 y 374.
   - **Código defectuoso:**
     ```sql
     SELECT id, status, owner_id, vet_id FROM public.appointments
     WHERE id = p_appointment_id AND clinic_id IS NULL FOR UPDATE;
     ```
   - **Impacto:** Si un veterinario finaliza una consulta y el backend invoca este RPC (ej. desde [`src/app/api/appointments/[id]/call/route.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/api/appointments/[id]/call/route.ts) o [`appointments.service.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/services/appointments.service.ts)), la transacción abortará con el error `42703: column "clinic_id" does not exist`.
   - **Solución:** Crear una migración que redefina la función eliminando `AND clinic_id IS NULL`.

2. **`search_clinics_proximity(...)`:**
   - **Ubicación en Baseline:** `0000_baseline.sql` líneas 833-839.
   - **Código defectuoso:**
     ```sql
     LEFT JOIN (
       SELECT a.clinic_id, AVG(r.rating) AS avg_rating, COUNT(r.id) AS rating_count
       FROM public.appointments a
       JOIN public.appointment_ratings r ON r.appointment_id = a.id
       WHERE r.rated_by = 'owner'
       GROUP BY a.clinic_id
     ) avg_r ON avg_r.clinic_id = c.id
     ```
   - **Impacto:** Al ejecutar la búsqueda de clínicas cercanas con geolocalización, la consulta fallará. Dado que las citas ya no tienen `clinic_id`, la asociación de valoraciones debe realizarse a través de `profile_clinics` o el veterinario participante.

3. **`sync_profile_to_profile_clinics()`:**
   - **Ubicación en Baseline:** `0000_baseline.sql` líneas 1041-1055.
   - Evalúa `NEW.clinic_id` sobre `profiles`. No tiene un trigger activo asociado en la actualidad, por lo que no causa caídas, pero es código muerto residual de la migración 018.

---

## 7. Auditoría de Políticas de Seguridad RLS (Row Level Security)

Se auditaron las **76 políticas RLS** activas en la base de datos:

### 7.1 Hallazgos de Seguridad y Rendimiento:
1. **Políticas Indiscriminadas (`FOR ALL`):**
   - Tablas como `appointments`, `pets`, `care_requests` y `support_requests` definen políticas con `FOR ALL` en lugar de segregar permisos por operación (`FOR SELECT`, `FOR INSERT`, `FOR UPDATE`, `FOR DELETE`).
   - Esto debilita el principio de menor privilegio, permitiendo a usuarios autenticados mutar columnas restringidas si interactúan directamente mediante la API de Supabase sin pasar por el backend BFF.
2. **Sobrecarga de CPU por Subconsultas Repetitivas:**
   - Decenas de políticas contienen `WHERE owner_id = (SELECT profiles.id FROM profiles WHERE user_id = auth.uid())`.
   - Al no utilizar funciones memoizadas como `(SELECT auth.uid())`, PostgreSQL re-ejecuta la subconsulta por cada fila escaneada en consultas masivas, degradando la latencia en listas de citas y productos.
3. **Blindaje Correcto de Mínimo Privilegio (SEC-02):**
   - La migración `20260720000000` revocó correctamente todos los permisos sobre tablas sensibles (`ai_agent`, `video_provider_settings`, `payments`, `invoices`, `medical_records`, `call_sessions`, `appointments`) para el rol no autenticado `anon`.
4. **Ausencia de Política SELECT de Perfil Propio para Tutores en `profiles`:**
   - La tabla `profiles` cuenta con políticas de lectura pública para perfiles profesionales (`veterinarian`, `vet_admin`) y superadministradores, pero carece de una política `FOR SELECT USING (user_id = auth.uid())` para usuarios con rol `pet_owner`.
   - **Impacto en Servicios:** Las consultas realizadas con el cliente de sesión estándar (`createClient()`) para resolver el `profile.id` a partir del `user.id` retornan vacío (`null`).
   - **Regla de Implementación:** Todo servicio de backend (`src/services/`) que requiera resolver el ID de perfil de un tutor debe consultar mediante `createAdminClient()`. De lo contrario, los chequeos de pertenencia (Anti-BOLA) fallarán con falsos negativos al comparar contra el `user.id`.

---

## 8. Inventario de Tablas Huérfanas y Deuda Técnica de Esquema

El análisis del código fuente identificó **9 tablas dormantes (Tier 3)** que no reciben tráfico desde el BFF ni tienen dependencias activas:

| Tabla | Propósito Original | Diagnóstico Actual | Recomendación |
| :--- | :--- | :--- | :--- |
| `independent_vet` | Registro de veterinarios independientes | Recibe sincronización del trigger `handle_independent_vet_sync`, pero ningún servicio ni pantalla la consulta. | Evaluar unificación con `profiles`. |
| `independent_vets` (Plural) | Duplicado accidental | Tabla vacía sin triggers ni consultas en `src/`. | **Candidata a DROP TABLE.** |
| `clinic_blocks` | Bloqueo de tutores por clínica | 0 consultas en `src/`. | Deprecar si el modelo multi-clínica no se utiliza. |
| `clinic_join_requests` | Solicitud de unión de vets a clínicas | 0 consultas en `src/`. | Deprecar si las clínicas gestionan membresías directas. |
| `clinic_tiers` | Niveles de suscripción para clínicas | 0 consultas en `src/`. | Código muerto. |
| `habit_logs` | Seguimiento de hábitos de mascotas | 0 consultas en `src/`. Funcionalidad no desarrollada en UI. | Preservar como *dormant* para futuras versiones o deprecar. |
| `pet_clinics` | Relación N:M de mascotas con clínicas | 0 consultas en `src/`. | Deprecar si la mascota pertenece directamente al tutor y se atiende con vets individuales. |
| `subscription_plans` | Planes SaaS de suscripción | Superada por `user_plans`. | **Candidata a DROP TABLE.** |
| `maintenance_logs` | Logs del cron de purga | Solo escrita por el stored procedure de mantenimiento. | Mantener activa para auditoría interna. |

---

## 9. Protocolo de Seguridad para Migraciones Futuras (Checklist Anti-Caídas)

Para impedir caídas del sistema o regresiones en producción al modificar cualquier tabla, los desarrolladores y agentes deben seguir obligatoriamente este protocolo de 5 pasos antes de aplicar cambios:

```mermaid
graph TD
    S1["1. Consultar el Tier de la Tabla<br/>(Verificar Inbound FKs y Blast Radius)"]
    S2["2. Auditoría de Cascadas<br/>(¿Borrar en esta tabla destruye facturas o historias clínicas?)"]
    S3["3. Búsqueda en Procedimientos Almacenados<br/>(¿Hay funciones PL/pgSQL o triggers que toquen estas columnas?)"]
    S4["4. Verificación de Código BFF<br/>(Buscar from('tabla') en src/)"]
    S5["5. Validación Local Idempotente<br/>(Pruebas unitarias + tsc --noEmit + 0 regresiones)"]

    S1 --> S2 --> S3 --> S4 --> S5
```

### Checklist Obligatorio Pre-Migración:
- [ ] **1. Identificación de Dependencias:** Consultar la sección 2 y 3 de este documento. Si la tabla es Tier 0 o Tier 1, cualquier cambio requiere un diseño previo con ADR.
- [ ] **2. Regla de Oro de Columnas:** **NUNCA** hacer `DROP COLUMN` o `ALTER COLUMN TYPE` directamente sobre una tabla en producción. Aplicar la estrategia *Expand and Contract*:
  1. *Fase 1 (Expand):* Añadir la nueva columna como opcional (`NULLABLE`).
  2. *Fase 2 (Migrate):* Sincronizar datos y desplegar código de aplicación que lea y escriba en la nueva columna.
  3. *Fase 3 (Contract):* Deprecar y eliminar la columna antigua tras verificar 0 referencias en logs.
- [ ] **3. Protección de Cascadas:** Si la tabla posee claves foráneas `ON DELETE CASCADE`, verificar que no destruya datos financieros (`invoices`) ni médicos (`prescriptions`, `medical_records`). En caso de duda, forzar `RESTRICT` o *soft-deletes*.
- [ ] **4. Chequeo de Funciones PL/pgSQL:** Ejecutar un barrido textual sobre `0000_baseline.sql` y las migraciones activas para asegurar que ninguna función contiene referencias estáticas a las columnas modificadas.
- [ ] **5. Regla Local-First:** Toda migración debe ejecutarse y verificarse en el entorno Supabase local (`127.0.0.1:54322`). La sincronización a la nube (`supabase db push`) está terminantemente prohibida sin validación previa y confirmación humana explícita.
