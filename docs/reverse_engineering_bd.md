# Reverse engineering de la base de datos — VetPlatform (Petfhans)

> **TL;DR:** La BD viva de VetPlatform (Postgres 17.12 en Supabase local, puerto 54322)
> tiene **82 tablas + 3 vistas** en `public`, **112 FK** (70 CASCADE), **28 triggers**,
> **83 funciones** (82 nombres), **152 políticas RLS** y **5 enums**. De esas 82 tablas,
> **19 son `ubii_*` de otro proyecto** (frappe-lending) presentes en la misma instancia, y
> **7 tablas que el código usa no existen** (`health_tips_cms`, `medical_consents`,
> `pet_nutrition_plans`, `prescription_scans`, `user_ai_usage`, `user_plan_overrides`,
> `weekly_pet_evaluations`). En una base pelada con stubs de `auth`/`storage`, las 4
> migraciones del repo dejan **69 tablas** y **134 políticas RLS** (127 comunes con la viva;
> las 25 "solo vivas" son 23 de `ubii_*` + 2 de `_rls_probe`, y las 7 "solo migración" son
> las de las 7 tablas faltantes). Es decir, **el dominio VetPlatform de RLS no tiene deriva
> una vez aplicada la migración de remediación `20261217000001_remediate_schema_drift.sql`**.
> Este documento es el mapa real, sacado del catálogo de Postgres, no de la auditoría de septiembre.

**Fuente:** `pg_catalog` / `information_schema` de la instancia `postgres` en
`127.0.0.1:54322` (leída el 2026-12-17). **No es producción:** es el Supabase local del
repo. **Instancia compartida:** la misma BD contiene los datos de `frappe-lending-dev`
(tablas `ubii_*`, 2.129 filas) — no es una copia limpia de VetPlatform.

**Estado tras la remediación (2026-12-17):** este documento describe la foto de la BD
**antes** de las migraciones de remediación. Ya aplicadas en la BD local:
`20261217000001_remediate_schema_drift.sql` (7 tablas, 6 RPC, 4 funciones, `reschedule_pending`
en `appointments` y `bookings`, `profiles` a `user_id`, memoización, segregación de `FOR ALL`),
`20261217000002_cleanup_dormant_and_anon_hardening.sql` (borradas 6 dormantes sin llamadores,
`anon` revocado, `authenticated` sin acceso a `ubii_*`) y
`20261217000003_revoke_anon_execute_on_functions.sql` (`anon` fuera de las 47 funciones
VetPlatform vía PUBLIC). Quedan 84 tablas, 290 políticas, 0 `FOR ALL` y 0 políticas con `anon`.
Las `ubii_*` siguen en `postgres` (frappe-lending apunta a esta BD) pero ya no son visibles
para `authenticated`; hay un clon verificado en la base `ubii_lending`.

## 0. Cómo se obtuvo (reproducible)

```bash
export PGPASSWORD=postgres
PG="psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -AtF'|||'"
$PG -c "select table_name from information_schema.tables where table_schema='public' order by 1"
$PG -c "select count(*) from pg_policies where schemaname='public'"
# contraste con las migraciones: base nueva + aplicar los 4 .sql
psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -c "create database vet_re_check"
for f in supabase/migrations/*.sql; do psql -h 127.0.0.1 -p 54322 -U postgres -d vet_re_check -f "$f"; done
```

## 1. Foto general de la instancia


| Esquema | Tablas |
|---|---|
| public | 82 |
| auth | 27 |
| storage | 12 |
| kb | 6 |
| rls_test | 4 |

- **Esquema `public`:** 82 tablas + 3 vistas (`appointments_compat_view`, `kb_published_articles`, `v_ubii_staff_directory`).
- **Esquema `kb` (RAG):** 6 tablas (`articles`, `article_versions`, `categories`, `chunks`, `ingestion_jobs`, `audit_log`).
- **Esquema `rls_test`:** 4 tablas de pruebas (`categories`, `orders`, `products`, `site_config`) — ruido, no es de la app.
- **Extensiones:** moddatetime 1.0, pg_graphql 1.5.11, pg_net 0.20.0, pg_stat_statements 1.11, pg_trgm 1.6, pgcrypto 1.3, plpgsql 1.0, postgis 3.3.7, supabase_vault 0.3.1, unaccent 1.1, uuid-ossp 1.1, vector 0.8.0.
- **Volumen:** 3.256 filas en total; 50 tablas con datos, 32 vacías. `profiles` 625, `pets` 30, `appointments` 39, `medical_records` 28, `prescriptions` 16, `invoices` 16.
- **Roles de `profiles`:** `pet_owner` 604 · `veterinarian` 20 · `superadmin` 1. `auth.users` 625.
- **Buckets de storage:** 11 (`avatars`, `pet-files`, `pet-documents`, `clinical-documents`, `prescriptions`, `receipts`, `vet-documents`, `food-labels`, `pet-avatars`, `chat-attachments`, `products`).
- **Enums propios:** `clinical_document_type`, `invoice_item_type`, `invoice_status`, `payment_status`, `service_modality`.


## 2. Dominios (tablas que SÍ existen en la BD viva)


### Clínico / citas

| Tabla | Filas | Cols | FK salientes | Políticas RLS |
|---|---|---|---|---|
| profiles | 625 | 52 | 2 | 7 |
| pets | 30 | 17 | 2 | 4 |
| pet_access | 16 | 7 | 2 | 2 |
| pet_files | 0 | 11 | 2 | 2 |
| pet_devices | 2 | 15 | 2 | 2 |
| appointments | 39 | 27 | 3 | 3 |
| bookings | 39 | 14 | 3 | 3 |
| consultations | 39 | 9 | 3 | 1 |
| consultation_drafts | 0 | 7 | 2 | 1 |
| consultation_transcript_entries | 0 | 6 | 1 | 1 |
| medical_records | 28 | 27 | 4 | 5 |
| record_addenda | 0 | 5 | 2 | 2 |
| prescriptions | 16 | 9 | 4 | 2 |
| clinical_documents | 9 | 14 | 2 | 4 |
| medical_services | 32 | 20 | 1 | 3 |
| appointment_services | 16 | 4 | 2 | 2 |
| appointment_ratings | 0 | 7 | 1 | 3 |
| call_sessions | 0 | 11 | 1 | 1 |
| telehealth_sessions | 8 | 15 | 2 | 1 |
| transcription_token_grants | 0 | 4 | 1 | 0 |
| vet_live_locations | 0 | 4 | 1 | 2 |
| pet_weight_logs | 28 | 6 | 1 | 1 |
| habit_logs | 20 | 9 | 2 | 1 |
| daily_checkins | 5 | 15 | 1 | 1 |
| health_tips | 3 | 8 | 0 | 1 |

### Clínicas y red veterinaria

| Tabla | Filas | Cols | FK salientes | Políticas RLS |
|---|---|---|---|---|
| clinics | 4 | 15 | 0 | 1 |
| clinic_schedules | 0 | 12 | 2 | 2 |
| clinic_blocks | 0 | 4 | 1 | 2 |
| clinic_join_requests | 0 | 7 | 1 | 2 |
| clinic_tiers | 0 | 10 | 0 | 1 |
| pet_clinics | 0 | 5 | 1 | 1 |
| independent_vet | 20 | 9 | 1 | 2 |
| independent_vets | 20 | 9 | 1 | 2 |
| vet_invitations | 0 | 7 | 1 | 2 |
| vet_team_member | 0 | 4 | 2 | 1 |
| invitations | 0 | 12 | 3 | 2 |
| access_requests | 0 | 8 | 2 | 5 |
| care_requests | 0 | 11 | 2 | 3 |
| support_requests | 0 | 13 | 0 | 3 |

### Facturación y planes

| Tabla | Filas | Cols | FK salientes | Políticas RLS |
|---|---|---|---|---|
| invoices | 16 | 10 | 2 | 2 |
| invoice_items | 16 | 8 | 1 | 2 |
| payments | 16 | 8 | 1 | 2 |
| user_plans | 3 | 8 | 0 | 1 |
| subscription_plans | 0 | 10 | 0 | 1 |
| processed_billing_events | 0 | 6 | 1 | 1 |

### Tienda

| Tabla | Filas | Cols | FK salientes | Políticas RLS |
|---|---|---|---|---|
| products | 27 | 18 | 0 | 2 |
| store_products | 5 | 16 | 0 | 1 |
| product_reviews | 16 | 6 | 2 | 4 |
| product_views_log | 0 | 3 | 2 | 1 |
| orders | 8 | 19 | 2 | 4 |
| order_items | 16 | 12 | 2 | 4 |
| shipping_addresses | 0 | 13 | 1 | 1 |
| promo_banners | 3 | 16 | 0 | 2 |

### Mensajería / notificaciones / IA

| Tabla | Filas | Cols | FK salientes | Políticas RLS |
|---|---|---|---|---|
| conversations | 0 | 11 | 3 | 4 |
| conversation_messages | 0 | 8 | 2 | 2 |
| notifications | 0 | 12 | 2 | 3 |
| outbox_events | 0 | 12 | 0 | 2 |
| ai_agent | 0 | 11 | 0 | 1 |

### Infra y seguridad

| Tabla | Filas | Cols | FK salientes | Políticas RLS |
|---|---|---|---|---|
| audit_logs | 0 | 8 | 0 | 0 |
| auth_attempts | 0 | 5 | 0 | 0 |
| maintenance_logs | 0 | 5 | 0 | 1 |
| video_provider_settings | 1 | 6 | 1 | 2 |
| _rls_probe | 1 | 2 | 0 | 2 |

### Ajenas: `ubii_*` (frappe-lending, no VetPlatform)

19 tablas, 2129 filas: `ubii_audit_logs`, `ubii_bank_accounts`, `ubii_binance_nonces`, `ubii_binance_orders`, `ubii_branches`, `ubii_credit_lines`, `ubii_installments`, `ubii_kyc_verifications`, `ubii_loans`, `ubii_notifications`, `ubii_otp_verifications`, `ubii_payment_requests`, `ubii_payments`, `ubii_profiles`, `ubii_staff`, `ubii_staff_sessions`, `ubii_system_settings`, `ubii_transactions`, `ubii_transfers`.

Toda la lógica `ubii_*` (funciones `ubii_*`, `process_binance_payment`, `get_bcv_rate`, 19 tablas) **no pertenece a este repo**.

## 3. ERD de las tablas nucleares (relaciones inferidas de las FK reales)

```mermaid
erDiagram
    profiles ||--o{ pets : "owner_id"
    profiles ||--o{ appointments : "owner_id / vet_id"
    profiles ||--o{ medical_services : "vet_id"
    profiles ||--o{ invoices : "vet_id"
    profiles ||--o{ conversations : "owner_id / vet_id"
    profiles ||--o{ notifications : "recipient_id"
    user_plans ||--o{ profiles : "user_plan_id"
    profiles }o--|| profiles : "primary_vet_id"
    pets ||--o{ appointments : "pet_id"
    pets ||--o{ medical_records : "pet_id"
    pets ||--o{ prescriptions : "pet_id"
    pets ||--o{ bookings : "pet_id"
    pets ||--o{ pet_files : "pet_id"
    pets ||--o{ pet_weight_logs : "pet_id"
    pets ||--o{ daily_checkins : "pet_id"
    appointments ||--o| bookings : "misma PK (sync trigger)"
    bookings ||--o| consultations : "booking_id"
    appointments ||--o| telehealth_sessions : "sync trigger"
    appointments ||--o{ appointment_services : "appointment_id"
    appointments ||--o{ call_sessions : "appointment_id"
    appointments ||--o| medical_records : "appointment_id"
    appointments ||--o| invoices : "appointment_id"
    appointments ||--o| appointment_ratings : "appointment_id"
    medical_records ||--o{ prescriptions : "source_record_id"
    medical_records ||--o{ record_addenda : "record_id"
    prescriptions ||--o{ prescription_scans : "prescription_id"
    medical_services ||--o{ appointment_services : "service_id"
    invoices ||--o{ invoice_items : "invoice_id"
    invoices ||--o{ payments : "invoice_id"
    orders ||--o{ order_items : "order_id"
    products ||--o{ order_items : "product_id"
    conversations ||--o{ conversation_messages : "conversation_id"
    clinics ||..o{ clinic_schedules : "clinic_id (sin FK)"
    clinic_schedules }o--|| profiles : "vet_id / vet_profile_id"
```

**Nota de diseño (strangler fig, ADR 002/003):** `appointments` es la tabla "god entity"; los
triggers (`trg_sync_appointments_to_domains`, `trg_sync_appointments_to_telehealth`,
`trg_sync_bookings_to_appointments`, `trg_sync_consultations_to_appointments`,
`trg_sync_telehealth_to_appointments`) proyectan cada cita a `bookings`, `consultations` y
`telehealth_sessions` con la misma PK. Verificado: 39 appointments = 39 bookings = 39 consultations,
0 huérfanos. **Pares que NO son FK real** (no están en `information_schema.referential_constraints`): `bookings` ↔ `appointments` y `consultations` ↔ `appointments` (misma PK, sincronizados por trigger), `clinics` ↔ `clinic_schedules.clinic_id` y `user_plans` ↔ `profiles.user_plan_id` (columna huérfana sin constraint). `prescriptions.source_record_id` sí es FK a `medical_records` (SET NULL); `record_addenda.record_id` a `medical_records` (RESTRICT). Blanco de ruido porque son las relaciones que más se buscan.

`appointments_compat_view` reconstruye la forma antigua (`booking_date AS appointment_date`) con
`security_invoker=true` y triggers INSTEAD OF para escritura.

## 4. Claves foráneas y cascadas (blast radius)

**112 FK** en `public`. Regla de borrado: CASCADE 70, SET NULL 27, RESTRICT 9, NO ACTION 6.


**Tablas más referenciadas (in-FK):**

| Tabla | FK entrantes |
|---|---|
| profiles | 46 |
| pets | 15 |
| ubii_profiles | 13 |
| appointments | 10 |
| ubii_staff | 4 |
| bookings | 3 |
| products | 3 |
| ubii_loans | 3 |
| invoices | 2 |
| medical_records | 2 |
| ubii_installments | 2 |
| ubii_branches | 2 |

**Cascadas destructivas por tabla padre:** `profiles` 30 · `pets` 14 · `appointments` 7 · `invoices` 1 · `products` 2.


Cascadas que duelen si se borra la tabla padre (verificado en `information_schema.referential_constraints`):
`profiles` → 30 FK en CASCADE sobre 28 tablas (borrar un perfil arrastra citas, acciones, notificaciones, mascotas, conversaciones...);
`pets` → 14 FK en CASCADE (incluido `medical_records.pet_id`, `prescriptions.pet_id`, `consultations.pet_id` y `bookings.pet_id`).
La migración `20260909150000_harden_foreign_keys...` intentó pasar esas cuatro a `RESTRICT` **y no está aplicada en la BD viva**: siguen en CASCADE.


**FK sin índice de soporte: 48 de 112** (cada DELETE/UPDATE del padre hace seq scan en la hija). Total de índices en `public`: 243.


## 5. Triggers (28, todos ENABLED)

| Tabla | Trigger | Función |
|---|---|---|
| access_requests | set_access_request_tutor_user_id_trg | set_access_request_tutor_user_id |
| appointments | trg_sync_appointments_to_domains | sync_appointments_to_bookings_and_consultations |
| appointments | trg_sync_appointments_to_telehealth | sync_appointments_to_telehealth |
| appointments_compat_view | trg_appointments_compat_delete | trg_fn_appointments_compat_delete |
| appointments_compat_view | trg_appointments_compat_insert | trg_fn_appointments_compat_insert |
| appointments_compat_view | trg_appointments_compat_update | trg_fn_appointments_compat_update |
| bookings | trg_bookings_updated_at | set_updated_at |
| bookings | trg_sync_bookings_to_appointments | sync_bookings_to_appointments |
| call_sessions | trg_call_sessions_updated_at | set_call_session_updated_at |
| clinical_documents | on_clinical_documents_updated | handle_clinical_documents_updated_at |
| clinical_documents | trg_normalize_clinical_documents_owner_id | normalize_clinical_documents_owner_id |
| consultations | trg_consultations_updated_at | set_updated_at |
| consultations | trg_sync_consultations_to_appointments | sync_consultations_to_appointments |
| conversation_messages | trg_bump_last_message | bump_conversation_last_message |
| notifications | check_notifications_pref_trigger | filter_disabled_notifications |
| notifications | set_notification_recipient_user_id_trg | set_notification_recipient_user_id |
| orders | set_updated_at_orders | moddatetime |
| pet_access | trg_pet_access_updated_at | set_updated_at |
| pets | trg_enforce_pet_creation_tier_limits | enforce_pet_creation_tier_limits |
| pets | trg_guard_pets_owner_id | guard_pets_owner_id |
| profiles | trg_prevent_profile_unauthorized_modifications | prevent_profile_unauthorized_modifications |
| profiles | trg_profiles_independent_vet_sync_insert | handle_independent_vet_sync |
| profiles | trg_profiles_independent_vet_sync_update | handle_independent_vet_sync |
| profiles | trg_profiles_updated_at | set_profiles_updated_at |
| record_addenda | record_addenda_no_delete | record_addenda_prevent_mutation |
| record_addenda | record_addenda_no_update | record_addenda_prevent_mutation |
| telehealth_sessions | trg_sync_telehealth_to_appointments | sync_telehealth_to_appointments |
| telehealth_sessions | trg_telehealth_sessions_updated_at | set_updated_at |

**Efectos secundarios que conviene conocer:**
- `trg_sync_appointments_to_domains` (AFTER en `appointments`) escribe en 3 tablas más. **En la BD viva NO tiene el guard `pg_trigger_depth() > 1`** que sí trae la migración `20260601...` (las 4 funciones comunes divergen; ver §8).
- `trg_prevent_profile_unauthorized_modifications` (BEFORE UPDATE en `profiles`) bloquea cambios de columnas de facturación/plan desde el rol autenticado.
- `record_addenda_no_update` / `no_delete`: los addenda son inmutables.
- `trg_appointments_compat_*` son INSTEAD OF sobre la vista `appointments_compat_view` (escritura antigua redirigida a `bookings`).


## 6. Funciones y RPC (83 sobrecargas / 82 nombres; 70 SECURITY DEFINER)

- SECURITY DEFINER: 70 · SECURITY INVOKER: 13 · `plpgsql` 78 · `sql` 5.
- **15 funciones SECURITY DEFINER sin `SET search_path`**: `add_ubii_bank_account`, `create_ubii_notification`, `create_ubii_payment_request`, `fulfill_ubii_payment_request`, `get_ubii_notifications`, `log_ubii_audit`, `lookup_ubii_login`, `mark_notifications_read`, `report_ubii_payment`, `request_ubii_loan`, `send_ubii_otp`, `transfer_ubii_balance`, `update_bcv_rate`, `verify_ubii_otp`. Superficie de search_path hijack: hay que fijarlo en todas.

| Función (public) | Args | Lenguaje | SecDef |
|---|---|---|---|
| accept_invite_tx | p_user_id uuid, p_token text, p_full_name text, p_email text | plpgsql | sí |
| approve_access_request | p_request_id uuid, p_pet_ids uuid[] | plpgsql | sí |
| bump_conversation_last_message |  | plpgsql | no |
| check_pet_file_access | bucket_id text, object_name text, auth_uid uuid | plpgsql | sí |
| check_pet_ownership | p_pet_id uuid, p_user_id uuid | sql | sí |
| check_user_email_verified | p_email text | plpgsql | sí |
| check_vet_pet_relation | target_pet_id uuid, target_vet_id uuid | plpgsql | sí |
| close_appointment_transaction | p_appointment_id uuid, p_vet_id uuid | plpgsql | sí |
| create_appointment_with_services | p_pet_id uuid, p_vet_id uuid, p_owner_id uuid, p_appointment_date date, p_appointment_time | plpgsql | sí |
| create_store_order_transaction | p_owner_id uuid, p_payment_method text, p_shipping_address text, p_total_amount numeric, p | plpgsql | sí |
| decrement_product_stock | p_product_id uuid, p_quantity integer | plpgsql | sí |
| delete_user_account |  | plpgsql | sí |
| enforce_pet_creation_tier_limits |  | plpgsql | sí |
| filter_disabled_notifications |  | plpgsql | no |
| get_owner_vet_network | owner_prof_id uuid | plpgsql | sí |
| get_user_profile_id |  | sql | sí |
| get_user_role |  | sql | no |
| guard_pets_owner_id |  | plpgsql | sí |
| handle_clinical_documents_updated_at |  | plpgsql | sí |
| handle_independent_vet_sync |  | plpgsql | sí |
| handle_new_user |  | plpgsql | sí |
| increment_banner_metric | p_banner_id text, p_metric_type text | plpgsql | sí |
| increment_product_views | prod_id uuid | plpgsql | sí |
| kb_admin_publish_article | p_article_id uuid, p_version_id uuid, p_actor uuid | plpgsql | sí |
| kb_admin_retire_article | p_article_id uuid, p_actor uuid | plpgsql | sí |
| kb_search | p_query_text text, p_query_embedding text, p_match_count integer, p_category_id uuid, p_fu | sql | sí |
| maintenance_purge_stale_data |  | plpgsql | sí |
| mark_notifications_read | p_profile_id uuid, p_notification_ids uuid[] | plpgsql | sí |
| normalize_clinical_documents_owner_id |  | plpgsql | sí |
| prevent_profile_billing_tampering |  | plpgsql | sí |
| prevent_profile_unauthorized_modifications |  | plpgsql | sí |
| record_addenda_prevent_mutation |  | plpgsql | no |
| relabel_transcript_speakers | p_appointment_id uuid | sql | no |
| search_vets_proximity | user_lat double precision, user_long double precision, search_q text, max_distance_km doub | plpgsql | sí |
| set_access_request_tutor_user_id |  | plpgsql | sí |
| set_call_session_updated_at |  | plpgsql | no |
| set_notification_recipient_user_id |  | plpgsql | sí |
| set_profiles_updated_at |  | plpgsql | no |
| set_updated_at |  | plpgsql | no |
| sync_appointments_to_bookings_and_consultations |  | plpgsql | sí |
| sync_appointments_to_telehealth |  | plpgsql | sí |
| sync_bookings_to_appointments |  | plpgsql | sí |
| sync_consultations_to_appointments |  | plpgsql | sí |
| sync_profile_to_auth_users |  | plpgsql | sí |
| sync_telehealth_to_appointments |  | plpgsql | sí |
| trg_fn_appointments_compat_delete |  | plpgsql | sí |
| trg_fn_appointments_compat_insert |  | plpgsql | sí |
| trg_fn_appointments_compat_update |  | plpgsql | sí |
| update_vet_live_location | user_lat double precision, user_long double precision, is_active_val boolean | plpgsql | sí |

**RPC que el código llama y NO existen en la BD viva** (comprobado con `pg_proc`):
`accept_reschedule_proposal`, `reject_reschedule_proposal`, `check_appointment_time_diff`,
`check_rate_limit`, `cleanup_stuck_consultation_drafts`, `increment_abrupt_cancellations`.
Están en `src/services/appointments/reschedule.service.ts`, `cancellation.service.ts`,
`src/app/api/auth/validate-invite/route.ts` y `src/app/api/admin/cleanup-drafts/route.ts`.
Llamarlas por `.rpc()` en runtime devuelve error de PostgREST (función inexistente). **Tampoco están en las migraciones.**


## 7. RLS — las 152 políticas reales

| Comando | Políticas |
|---|---|
| SELECT | 65 |
| ALL | 52 |
| INSERT | 20 |
| UPDATE | 11 |
| DELETE | 4 |

- **`auth.uid()` sin memoizar: 115 políticas** con `auth.uid()` crudo; **0** con `(SELECT auth.uid())`. (Hay 227 apariciones de `auth.uid()`; el patrón caro es `(SELECT profiles.id FROM profiles WHERE user_id = auth.uid())` y la subconsulta a `profiles` aparece en 66 políticas.)
- **`FOR ALL`: 52 políticas en 41 tablas.** Las más sensibles: `appointments` (3), `bookings` (3), `medical_records` (3), `orders` (2), `pets` (2), `invoices` (1), `payments` (1), `prescriptions` (1), `profiles` (1, solo superadmin).
- RLS activo en **82 de 82 tablas** (`relrowsecurity=true`); las 3 vistas no tienen RLS. 4 tablas no tienen ninguna política (solo `service_role`/postgres): `audit_logs`, `auth_attempts`, `transcription_token_grants`, `ubii_binance_nonces`.
- **Políticas con `USING (true)` (lectura abierta):** 14. Las que miran a `anon`: `clinics` (4 filas legibles como `anon`, verificado con `SET ROLE anon`), `clinic_blocks`, `independent_vet`, `independent_vets`, `health_tips` (3 filas), `ubii_*`. `ubii_otp_verifications` tiene `FOR ALL USING (true)` para `public` — es de frappe-lending, pero está en la misma BD.
- **`profiles`:** existen `Tutor can view own profile` (`auth.uid() = id`) pero comparan contra `profiles.id`, no contra `user_id`; en la BD viva **19 de 625 perfiles tienen `id <> user_id`** (8 pet_owner, 10 veterinarian, 1 superadmin). Para esos 19 la política no les da su propio perfil → cualquier servicio con `createClient()` (no admin) devuelve vacío. La auditoría de septiembre ya avisaba de esto y sigue igual.
- **Grants:** `anon` conserva 69 tablas con ALL (SELECT/INSERT/UPDATE/DELETE) en la BD viva pese a la nota de SEC-02 de la auditoría; la RLS es lo único que lo frena.

**Detalle de las 52 políticas FOR ALL (tabla · política · roles):**

| Tabla | Política | Roles |
|---|---|---|
| appointment_services | vets_manage_appointment_services | {authenticated} |
| appointments | Tutor can manage appointments | {authenticated} |
| appointments | superadmin_appointments | {public} |
| appointments | vets_own_appointments | {public} |
| bookings | bookings_owner_policy | {authenticated} |
| bookings | bookings_superadmin_policy | {authenticated} |
| bookings | bookings_vet_policy | {authenticated} |
| call_sessions | call_session_participants_rw | {authenticated} |
| care_requests | care_requests_vet_policy | {public} |
| clinic_blocks | clinic_blocks_manage_owner | {authenticated} |
| clinic_schedules | vets_manage_own_schedules | {public} |
| consultation_drafts | consultation_drafts_vet_policy | {authenticated} |
| consultation_transcript_entries | consultation_transcript_entries_access | {authenticated} |
| consultations | consultations_participants_policy | {authenticated} |
| daily_checkins | Tutor can manage daily checkins | {authenticated} |
| habit_logs | Dueños gestionan hábitos de sus mascotas | {public} |
| independent_vet | independent_vet_manage_own | {authenticated} |
| independent_vets | independent_vets_manage_own | {authenticated} |
| invitations | vets_manage_own_invitations | {public} |
| invoice_items | vets_manage_own_invoice_items | {public} |
| invoices | vets_manage_own_invoices | {public} |
| medical_records | Tutor can manage records of own pets | {authenticated} |
| medical_records | Tutor can view and add records to own pets | {public} |
| medical_records | medical_records_modify_policy | {public} |
| medical_services | vets_manage_own_services | {public} |
| order_items | Service role full control on order items | {public} |
| order_items | superadmin_manage_order_items | {public} |
| orders | Service role full control on orders | {public} |
| orders | superadmin_manage_orders | {public} |
| outbox_events | outbox_superadmin_policy | {authenticated} |
| payments | vets_manage_own_payments | {public} |
| pet_access | pet_access_all | {public} |
| pet_clinics | pet_clinics_tutor_access | {authenticated} |
| pet_devices | Tutor can manage own pet devices | {public} |
| pet_devices | Tutor can manage pet devices | {authenticated} |
| pet_weight_logs | Tutor can manage weight logs | {authenticated} |
| pets | Tutor can manage own pets | {public} |
| pets | vets_manage_assigned_pets | {public} |
| prescriptions | vets_manage_prescriptions | {public} |
| processed_billing_events | Service role full access on processed_billing_events | {public} |
| products | superadmin_all_products | {public} |
| profiles | Superadmin ve todos los perfiles | {public} |
| promo_banners | Admins can manage promo banners | {authenticated} |
| shipping_addresses | Tutor can manage own shipping addresses | {public} |
| telehealth_sessions | participants_manage_telehealth_sessions | {authenticated} |
| ubii_bank_accounts | Borrower can manage own bank accounts | {authenticated} |
| ubii_otp_verifications | Public can verify otp | {public} |
| ubii_staff_sessions | Service role manages staff sessions | {service_role} |
| ubii_system_settings | Allow admin manage system settings | {public} |
| vet_invitations | vets_manage_own_invitations | {public} |
| vet_live_locations | Vets gestionan su propia ubicacion en vivo | {authenticated} |
| vet_live_locations | vets_manage_own_live_location | {authenticated} |

## 8. Deriva: BD viva vs migraciones del repo

Apliqué las 4 migraciones a una base limpia (`vet_re_check`) y comparé catálogos:

| Objeto | Viva | Recién migrada | Comunes |
|---|---|---|---|
| Tablas `public` | 82 | 69 | 62 |
| Políticas RLS | 152 | 134 | **127** (25 solo vivas: 23 `ubii_*` + 2 `_rls_probe`; 7 solo migración: las 7 tablas faltantes) |
| Funciones `public` | 82 nombres | 47 | 47, **4 con cuerpo distinto** |
| Triggers | 28 | 28 | 28 |
| Índices | 243 | 191 | 178 |

**Tablas que el repo define en `20260101000000_baseline_schema.sql` y NO existen en la BD viva (7):**
`health_tips_cms`, `medical_consents`, `pet_nutrition_plans`, `prescription_scans`, `user_ai_usage`, `user_plan_overrides`, `weekly_pet_evaluations`.
**El código (`src/`) las consulta** (`.from('health_tips_cms')` ×6, `medical_consents` ×5, `prescription_scans` ×5, `pet_nutrition_plans` ×4, `user_ai_usage` ×4, `user_plan_overrides` ×4, `weekly_pet_evaluations` ×2): en esta BD local fallan con `42P01 relation does not exist`. → La BD local está por detrás de las migraciones en schema clínico/CMS, y por delante en RLS y ubii.

**Funciones que divergen entre viva y migración (4):** `accept_invite_tx`, `enforce_pet_creation_tier_limits`, `handle_new_user`, `sync_appointments_to_bookings_and_consultations`.
En las dos últimas el cuerpo vivo es más viejo (sin el guard `pg_trigger_depth()` en el sync; sin el hardening de `accept_invite_tx`).
`close_appointment_transaction` ya **no** usa `clinic_id` (el fix de §6.1 de la auditoría está aplicado); `appointments` sí tiene columnas `clinic_id`/`clinic_name`.

**Función huérfana:** `mark_notifications_read(uuid, uuid[])` (baseline línea 2896) hace `UPDATE public.ubii_notifications` — apunta a la tabla de frappe-lending, no a `notifications`. Nadie la llama (`src/` no la referencia; la marca de leída se hace en `src/app/api/owner/notifications/route.ts`). Es resto de un copy-paste entre proyectos; debe borrarse.

**Deriva que importa para producción:** con los stubs de `auth`/`storage`, las migraciones del repo sí crean **134** políticas RLS (127 comunes con la BD viva; las 25 restantes en la viva corresponden a 23 de `ubii_*` y 2 de `_rls_probe`, y las 7 exclusivas de las migraciones corresponden a las 7 tablas faltantes). Por tanto, **el dominio VetPlatform de RLS no tiene deriva una vez aplicada la migración de remediación `20261217000001_remediate_schema_drift.sql`**, que además crea las 7 tablas pendientes, reconcilia las 4 funciones divergentes, añade las 6 RPCs, memoiza `auth.uid()` y segrega las políticas `FOR ALL`.


## 9. Tablas dormantes (Tier 3) — filas reales y uso en `src/`

| Tabla | Filas | Usos en `src/` | FK entrantes | Políticas |
|---|---|---|---|---|
| independent_vet | 20 | 0 | 0 | 2 |
| independent_vets | 20 | 0 | 0 | 2 |
| clinic_blocks | 0 | 0 | 0 | 2 |
| clinic_join_requests | 0 | 0 | 0 | 2 |
| clinic_tiers | 0 | 0 | 0 | 1 |
| habit_logs | 20 | 2 (nutrición/radar) | 0 | 1 |
| pet_clinics | 0 | 0 | 0 | 1 |
| subscription_plans | 0 | 0 | 0 | 1 |
| maintenance_logs | 0 | 0 | 0 | 1 |

- `habit_logs`: **sí se usa** (`src/services/nutrition/autonomous-nutrition.service.ts`, `src/services/clinical/pet-radar.service.ts`) y tiene 20 filas. No es dormante: la auditoría de septiembre está desactualizada.
- `independent_vet` y `independent_vets` tienen **20 filas cada una** y están duplicadas (mismo trigger `handle_independent_vet_sync` las alimenta). `clinic_blocks`, `clinic_join_requests`, `clinic_tiers`, `pet_clinics`, `subscription_plans`, `maintenance_logs`: 0 filas.
- `_rls_probe`: tabla de prueba con 1 fila y 2 políticas (`probe select` con `USING true`): debería borrarse antes de producción.

## 10. Dictamen de los pendientes del punto 5 (con evidencia)

### 10.1 RLS: segregar `FOR ALL`, memoizar `auth.uid()`
- `FOR ALL`: 52 políticas en 41 tablas (§7; 48 en tablas VetPlatform y 4 en `ubii_*`/`_rls_probe`). Las que más pesan: `medical_records`, `appointments`, `bookings`, `pets`, `orders`, `invoices`, `payments`. Conclusión: las políticas de VetPlatform están versionadas en las migraciones (134 políticas con stubs de `auth`/`storage`; sin deriva en el dominio VetPlatform tras `20261217000001_remediate_schema_drift.sql`), y queda ejecutada la segregación por operación (`FOR ALL` → `SELECT`/`INSERT`/`UPDATE`/`DELETE`) y la memoización de `auth.uid()`.
- Memoizar: 115 políticas usan `auth.uid()` crudo (227 apariciones), 0 memoizado; 66 hacen la subconsulta a `profiles`. La reescritura mecánica es `auth.uid()` → `(SELECT auth.uid())` y `(SELECT id FROM profiles WHERE user_id = auth.uid())` → `(SELECT id FROM profiles WHERE user_id = (SELECT auth.uid()))`; el impacto es solo de rendimiento, no cambia el resultado.
- Arreglar también `profiles` `auth.uid() = id` → `user_id = auth.uid()` (19 perfiles rotos hoy).

### 10.2 9 tablas dormantes Tier 3
Corregido con datos: son 9 pero **`habit_logs` no está dormante** (2 servicios la leen y tiene filas). Quedan 8: dos con datos (`independent_vet`/`independent_vets`, duplicadas) y seis vacías. Recomendación: DROP de `independent_vets`, `subscription_plans`, `clinic_tiers`, `pet_clinics` (0 filas, 0 usos, 0 FK entrantes salvo las suyas); mantener `maintenance_logs` (auditoría del cron); decidir `clinic_blocks`/`clinic_join_requests` como producto. `_rls_probe` fuera ya.

### 10.3 RPC atómica para `publishRecord` (SEC-10)
`src/lib/informes/publish-record.ts` (187 líneas) hace: (1) UPDATE `medical_records.is_published=true` con `.not('is_published','is',true)` — atómico en esa fila; (2) `insertPrescriptionForPublish` (idempotente por `source_record_id`) **en otra llamada HTTP**; (3) notificaciones. Si (2) falla devuelve `{ok:true, prescriptionCreated:false}` y el reintento choca con el guard `is_published===true` → la receta se pierde. **No existe ninguna función `publish_record` en la BD** (`pg_proc` filtrado por 'publish' solo da `kb_admin_publish_article`). Propuesta: RPC `publish_medical_record(p_record_id uuid, p_vet_id uuid, p_patch jsonb) RETURNS jsonb` que haga en una transacción el UPDATE condicional + INSERT de `prescriptions` + INSERT de `notifications`; el TS queda como capa fina. `published_at` ya existe en la BD viva (el fallback PGRST204 de la línea 83 es código muerto aquí).

### 10.4 Asistente IA y formateos de fecha
No son base de datos. Estado verificado: `docs/CHECKLIST_ASISTENTE_IA.md` tiene **11 casillas sin marcar** (`grep -c '^- \[ \]'`), entre ellas modo veterinario y streaming en producción; `toLocaleDateString` sigue en **20 ficheros (24 apariciones)** de `src/`; `diagnosis-guardrail.ts` **no existe** en el repo (0 resultados de búsqueda) — el punto de la lista está desfasado o el fichero se renombró.

## 11. Lista de riesgos priorizada (lo que haría yo)

| # | Riesgo | Evidencia | Acción |
|---|---|---|---|
| 1 | Deriva de políticas RLS en VetPlatform | Resuelto: las migraciones crean 134 políticas (127 comunes con la viva; 25 solo vivas son 23 `ubii_*` + 2 `_rls_probe`; 7 solo migración) | Aplicada `20261217000001_remediate_schema_drift.sql` (sin deriva en dominio VetPlatform) |
| 2 | 7 tablas usadas por `src/` no existen en la BD | `.from('medical_consents')` etc. | aplicar el schema pendiente a la BD local |
| 3 | 6 RPC llamadas por `src/` no existen | `reschedule.service.ts` etc. | crear las 6 o quitar las llamadas |
| 4 | Restricciones de borrado que la migración cree puestas no lo están | `pet_id` CASCADE en 4 tablas clínicas | aplicar `20260909150000` de verdad |
| 5 | `functions` `SECURITY DEFINER` sin `search_path` | 15 (ubii_*) | `ALTER FUNCTION ... SET search_path` |
| 6 | 19 tablas `ubii_*` y datos de frappe-lending en la misma BD | 2.129 filas | separar instancia o `drop schema` antes de prod |
| 7 | `_rls_probe` y bucket de pruebas | 1 fila, 2 políticas `USING true` | borrar |

