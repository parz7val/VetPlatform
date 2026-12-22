-- =============================================================================
-- VetPlatform Canonical Baseline Schema (Reconstructed & Verified)
-- =============================================================================

-- 1. Schemas & Extensions
CREATE SCHEMA IF NOT EXISTS kb;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS "moddatetime" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "postgis" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "unaccent" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "extensions";
SET search_path TO public, kb, extensions;

-- 1b. Pre-table helper functions required by generated columns
CREATE OR REPLACE FUNCTION kb.immutable_unaccent(input text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE STRICT
AS $function$
  select extensions.unaccent('extensions.unaccent'::regdictionary, input)
$function$;

-- 2. Custom ENUM Types
DO $$ BEGIN
  CREATE TYPE public.clinical_document_type AS ENUM ('consultation_report', 'prescription', 'lab_analytics', 'vaccine_card', 'imaging_report', 'other');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE public.invoice_item_type AS ENUM ('service', 'product');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE public.invoice_status AS ENUM ('pending', 'paid', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE public.payment_status AS ENUM ('completed', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  CREATE TYPE public.service_modality AS ENUM ('presencial', 'videollamada', 'ambas');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Sequences
CREATE SEQUENCE IF NOT EXISTS kb.audit_log_id_seq AS bigint INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 NO CYCLE;
CREATE SEQUENCE IF NOT EXISTS public.orders_order_number_seq AS integer INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 NO CYCLE;

-- 4. Tables
CREATE TABLE IF NOT EXISTS kb.article_versions (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "article_id" uuid NOT NULL,
  "version" integer NOT NULL,
  "status" text DEFAULT 'draft'::text NOT NULL,
  "title" text NOT NULL,
  "summary" text,
  "content" text NOT NULL,
  "source_url" text,
  "lang" text DEFAULT 'es'::text NOT NULL,
  "content_hash" text,
  "chunk_count" integer,
  "embedding_model" text,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "published_at" timestamp with time zone,
  CONSTRAINT "article_versions_article_id_version_key" UNIQUE (article_id, version),
  CONSTRAINT "article_versions_pkey" PRIMARY KEY (id),
  CONSTRAINT "article_versions_status_check" CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'retired'::text])),
  CONSTRAINT "article_versions_version_check" CHECK (version > 0)
);

CREATE TABLE IF NOT EXISTS kb.articles (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "category_id" uuid,
  "category" text DEFAULT 'general'::text NOT NULL,
  "slug" text NOT NULL,
  "title" text NOT NULL,
  "status" text DEFAULT 'draft'::text NOT NULL,
  "current_version_id" uuid,
  "published_at" timestamp with time zone,
  "deleted_at" timestamp with time zone,
  "created_by" uuid,
  "updated_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "articles_slug_key" UNIQUE (slug),
  CONSTRAINT "articles_pkey" PRIMARY KEY (id),
  CONSTRAINT "articles_published_needs_version" CHECK (status <> 'published'::text OR current_version_id IS NOT NULL),
  CONSTRAINT "articles_status_check" CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'retired'::text]))
);

CREATE TABLE IF NOT EXISTS kb.audit_log (
  "id" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  "occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
  "actor_id" uuid,
  "action" text NOT NULL,
  "entity_type" text NOT NULL,
  "entity_id" uuid,
  "old_data" jsonb,
  "new_data" jsonb,
  CONSTRAINT "audit_log_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS kb.categories (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "parent_id" uuid,
  "slug" text NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "position" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "categories_slug_key" UNIQUE (slug),
  CONSTRAINT "categories_pkey" PRIMARY KEY (id),
  CONSTRAINT "categories_no_self_parent" CHECK (parent_id IS NULL OR parent_id <> id)
);

CREATE TABLE IF NOT EXISTS kb.chunks (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "article_version_id" uuid NOT NULL,
  "article_id" uuid NOT NULL,
  "chunk_index" integer NOT NULL,
  "content" text NOT NULL,
  "content_hash" text NOT NULL,
  "token_count" integer,
  "embedding" vector(1536),
  "embedding_model" text NOT NULL,
  "tsv" tsvector GENERATED ALWAYS AS (to_tsvector('spanish'::regconfig, kb.immutable_unaccent(COALESCE(content, ''::text)))) STORED,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "chunks_article_version_id_chunk_index_key" UNIQUE (article_version_id, chunk_index),
  CONSTRAINT "chunks_article_version_id_content_hash_key" UNIQUE (article_version_id, content_hash),
  CONSTRAINT "chunks_pkey" PRIMARY KEY (id),
  CONSTRAINT "chunks_chunk_index_check" CHECK (chunk_index >= 0)
);

CREATE TABLE IF NOT EXISTS kb.ingestion_jobs (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "article_id" uuid,
  "article_version_id" uuid,
  "job_type" text DEFAULT 'embed'::text NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "error" text,
  "stats" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "started_at" timestamp with time zone,
  "finished_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "ingestion_jobs_pkey" PRIMARY KEY (id),
  CONSTRAINT "ingestion_jobs_job_type_check" CHECK (job_type = ANY (ARRAY['embed'::text, 'reindex'::text, 'import'::text])),
  CONSTRAINT "ingestion_jobs_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'running'::text, 'succeeded'::text, 'failed'::text, 'canceled'::text]))
);

CREATE TABLE IF NOT EXISTS public.access_requests (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "clinic_id" uuid,
  "requester_id" uuid NOT NULL,
  "tutor_id" uuid NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "tutor_user_id" uuid,
  CONSTRAINT "access_requests_requester_tutor_unique" UNIQUE (requester_id, tutor_id),
  CONSTRAINT "access_requests_pkey" PRIMARY KEY (id),
  CONSTRAINT "access_requests_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))
);

CREATE TABLE IF NOT EXISTS public.ai_agent (
  "id" text DEFAULT 'default'::text NOT NULL,
  "name" text DEFAULT 'Dr. Petfhans'::text,
  "openai_api_key" text,
  "model" text DEFAULT 'gpt-4o'::text,
  "system_prompt" text,
  "skills" jsonb DEFAULT '[]'::jsonb,
  "is_active" boolean DEFAULT false,
  "temperature" numeric(2,1) DEFAULT 0.7,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "db_permissions" jsonb DEFAULT '{}'::jsonb,
  CONSTRAINT "ai_agent_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.appointment_ratings (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL,
  "rated_by" text NOT NULL,
  "rating" smallint NOT NULL,
  "comment" text,
  "is_anonymous" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "appointment_ratings_appointment_id_rated_by_key" UNIQUE (appointment_id, rated_by),
  CONSTRAINT "appointment_ratings_pkey" PRIMARY KEY (id),
  CONSTRAINT "appointment_ratings_rated_by_check" CHECK (rated_by = ANY (ARRAY['owner'::text, 'vet'::text])),
  CONSTRAINT "appointment_ratings_rating_check" CHECK (rating >= 1 AND rating <= 5)
);

CREATE TABLE IF NOT EXISTS public.appointment_services (
  "appointment_id" uuid NOT NULL,
  "service_id" uuid NOT NULL,
  "price_snapshot" numeric(10,2) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "appointment_services_pkey" PRIMARY KEY (appointment_id, service_id),
  CONSTRAINT "appointment_services_price_snapshot_check" CHECK (price_snapshot >= 0::numeric)
);

CREATE TABLE IF NOT EXISTS public.appointments (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "pet_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "vet_id" uuid,
  "appointment_date" date,
  "appointment_time" time without time zone,
  "duration" integer DEFAULT 30,
  "reason" text,
  "status" text DEFAULT 'pending'::text,
  "notes" text,
  "cancellation_reason" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "appointment_type" text DEFAULT 'programada'::text,
  "modality" text DEFAULT 'presencial'::text,
  "is_virtual" boolean DEFAULT false,
  "vet_joined" boolean DEFAULT false NOT NULL,
  "owner_joined" boolean DEFAULT false NOT NULL,
  "proposed_appointment_time" timestamp with time zone,
  "previous_status" text,
  "reschedule_requested_by" text,
  "reschedule_reason" text,
  "clinic_name" text,
  "clinic_id" uuid,
  "title" text,
  "scheduled_at" timestamp with time zone,
  "type" text,
  CONSTRAINT "appointments_pkey" PRIMARY KEY (id),
  CONSTRAINT "appointments_appointment_type_check" CHECK (appointment_type = ANY (ARRAY['inmediata'::text, 'programada'::text])),
  CONSTRAINT "appointments_modality_check" CHECK (modality = ANY (ARRAY['presencial'::text, 'videollamada'::text])),
  CONSTRAINT "appointments_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'cancelled'::text, 'completed'::text, 'expired'::text, 'upcoming'::text]))
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "performed_by" uuid,
  "target_user_id" uuid NOT NULL,
  "action" text NOT NULL,
  "old_values" jsonb,
  "new_values" jsonb,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "audit_logs_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.auth_attempts (
  "attempt_id" uuid NOT NULL,
  "email" text NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "auth_attempts_pkey" PRIMARY KEY (attempt_id)
);

CREATE TABLE IF NOT EXISTS public.bookings (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL,
  "vet_id" uuid,
  "pet_id" uuid NOT NULL,
  "booking_date" date NOT NULL,
  "booking_time" time without time zone NOT NULL,
  "duration_minutes" integer DEFAULT 30 NOT NULL,
  "booking_type" text DEFAULT 'programada'::text NOT NULL,
  "modality" text DEFAULT 'presencial'::text NOT NULL,
  "is_virtual" boolean DEFAULT false NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "cancellation_reason" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "bookings_pkey" PRIMARY KEY (id),
  CONSTRAINT "bookings_booking_type_check" CHECK (booking_type = ANY (ARRAY['inmediata'::text, 'programada'::text])),
  CONSTRAINT "bookings_modality_check" CHECK (modality = ANY (ARRAY['presencial'::text, 'videollamada'::text])),
  CONSTRAINT "bookings_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'confirmed'::text, 'cancelled'::text, 'completed'::text, 'expired'::text, 'upcoming'::text]))
);

CREATE TABLE IF NOT EXISTS public.call_sessions (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL,
  "status" text DEFAULT 'ringing'::text NOT NULL,
  "started_by_role" text NOT NULL,
  "started_at" timestamp with time zone DEFAULT now() NOT NULL,
  "ended_at" timestamp with time zone,
  "ended_by_role" text,
  "rejection_reason" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "duration_seconds" integer,
  CONSTRAINT "call_sessions_pkey" PRIMARY KEY (id),
  CONSTRAINT "call_sessions_ended_by_role_check" CHECK (ended_by_role = ANY (ARRAY['vet'::text, 'owner'::text])),
  CONSTRAINT "call_sessions_started_by_role_check" CHECK (started_by_role = ANY (ARRAY['vet'::text, 'owner'::text])),
  CONSTRAINT "call_sessions_status_check" CHECK (status = ANY (ARRAY['ringing'::text, 'active'::text, 'ended'::text, 'rejected'::text]))
);

CREATE TABLE IF NOT EXISTS public.care_requests (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "requester_id" uuid NOT NULL,
  "pet_name" text,
  "pet_species" text,
  "reason" text,
  "preferred_vet_id" uuid,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "rejection_note" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "responded_at" timestamp with time zone,
  "retry_after" timestamp with time zone,
  CONSTRAINT "care_requests_pkey" PRIMARY KEY (id),
  CONSTRAINT "care_requests_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text, 'blocked'::text]))
);

CREATE TABLE IF NOT EXISTS public.clinic_blocks (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "clinic_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "clinic_blocks_clinic_id_owner_id_key" UNIQUE (clinic_id, owner_id),
  CONSTRAINT "clinic_blocks_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.clinic_join_requests (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "vet_id" uuid NOT NULL,
  "clinic_id" uuid NOT NULL,
  "message" text,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "responded_at" timestamp with time zone,
  CONSTRAINT "clinic_join_requests_vet_id_clinic_id_key" UNIQUE (vet_id, clinic_id),
  CONSTRAINT "clinic_join_requests_pkey" PRIMARY KEY (id),
  CONSTRAINT "clinic_join_requests_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text]))
);

CREATE TABLE IF NOT EXISTS public.clinic_schedules (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "clinic_id" uuid,
  "vet_id" uuid,
  "day_of_week" integer NOT NULL,
  "start_time" time without time zone NOT NULL,
  "end_time" time without time zone NOT NULL,
  "slot_duration" integer DEFAULT 30,
  "is_active" boolean DEFAULT true,
  "created_at" timestamp with time zone DEFAULT now(),
  "vet_profile_id" uuid,
  "allowed_service_ids" uuid[],
  "buffer_minutes" integer DEFAULT 0,
  CONSTRAINT "clinic_schedules_pkey" PRIMARY KEY (id),
  CONSTRAINT "clinic_schedules_day_of_week_check" CHECK (day_of_week >= 0 AND day_of_week <= 6)
);

CREATE TABLE IF NOT EXISTS public.clinic_tiers (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "name" text NOT NULL,
  "min_patients" integer NOT NULL,
  "max_patients" integer,
  "price_monthly" numeric(10,2) NOT NULL,
  "price_yearly" numeric(10,2),
  "description" text,
  "is_active" boolean DEFAULT true,
  "sort_order" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "clinic_tiers_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.clinical_documents (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pet_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "title" text NOT NULL,
  "document_type" clinical_document_type DEFAULT 'consultation_report'::clinical_document_type NOT NULL,
  "file_url" text NOT NULL,
  "file_size_bytes" bigint,
  "mime_type" text NOT NULL,
  "ocr_extracted_text" text,
  "structured_data" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "issued_at" date DEFAULT CURRENT_DATE,
  "clinic_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "clinical_documents_pkey" PRIMARY KEY (id),
  CONSTRAINT "clinical_documents_clinic_name_check" CHECK (char_length(clinic_name) <= 150),
  CONSTRAINT "clinical_documents_file_size_bytes_check" CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760),
  CONSTRAINT "clinical_documents_file_url_check" CHECK (char_length(file_url) <= 1000),
  CONSTRAINT "clinical_documents_mime_type_check" CHECK (mime_type = ANY (ARRAY['application/pdf'::text, 'image/jpeg'::text, 'image/png'::text, 'image/webp'::text])),
  CONSTRAINT "clinical_documents_title_check" CHECK (char_length(TRIM(BOTH FROM title)) >= 1 AND char_length(title) <= 150)
);

CREATE TABLE IF NOT EXISTS public.clinics (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "address" text NOT NULL,
  "city" text DEFAULT 'Madrid'::text NOT NULL,
  "latitude" numeric(10,7) NOT NULL,
  "longitude" numeric(10,7) NOT NULL,
  "phone" text,
  "website" text,
  "rating" numeric(3,2) DEFAULT 4.50,
  "review_count" integer DEFAULT 0,
  "specialties" text[] DEFAULT '{}'::text[],
  "photos" text[] DEFAULT '{}'::text[],
  "is_emergency_24h" boolean DEFAULT false,
  "schedule_notes" text,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "clinics_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.consultation_drafts (
  "appointment_id" uuid NOT NULL,
  "vet_id" uuid NOT NULL,
  "status" text DEFAULT 'generating'::text NOT NULL,
  "draft" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "generated_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "consultation_drafts_pkey" PRIMARY KEY (appointment_id),
  CONSTRAINT "consultation_drafts_status_check" CHECK (status = ANY (ARRAY['generating'::text, 'ready'::text, 'failed'::text, 'consumed'::text]))
);

CREATE TABLE IF NOT EXISTS public.consultation_transcript_entries (
  "id" uuid NOT NULL,
  "appointment_id" uuid NOT NULL,
  "speaker" text NOT NULL,
  "text" text NOT NULL,
  "spoken_at" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "consultation_transcript_entries_pkey" PRIMARY KEY (id),
  CONSTRAINT "consultation_transcript_entries_speaker_check" CHECK (speaker = ANY (ARRAY['vet'::text, 'owner'::text])),
  CONSTRAINT "consultation_transcript_entries_text_check" CHECK (btrim(text) <> ''::text)
);

CREATE TABLE IF NOT EXISTS public.consultations (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "booking_id" uuid NOT NULL,
  "pet_id" uuid NOT NULL,
  "vet_id" uuid,
  "reason" text NOT NULL,
  "notes" text,
  "status" text DEFAULT 'draft'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "consultations_booking_id_key" UNIQUE (booking_id),
  CONSTRAINT "consultations_pkey" PRIMARY KEY (id),
  CONSTRAINT "consultations_status_check" CHECK (status = ANY (ARRAY['draft'::text, 'in_progress'::text, 'completed'::text, 'cancelled'::text]))
);

CREATE TABLE IF NOT EXISTS public.conversation_messages (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "conversation_id" uuid NOT NULL,
  "sender_profile_id" uuid NOT NULL,
  "sender_role" text NOT NULL,
  "body" text NOT NULL,
  "attachment_path" text,
  "read_by_recipient" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "conversation_messages_pkey" PRIMARY KEY (id),
  CONSTRAINT "conversation_messages_body_check" CHECK (length(body) >= 1 AND length(body) <= 5000),
  CONSTRAINT "conversation_messages_sender_role_check" CHECK (sender_role = ANY (ARRAY['pet_owner'::text, 'veterinarian'::text, 'vet_admin'::text]))
);

CREATE TABLE IF NOT EXISTS public.conversations (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL,
  "clinic_id" uuid,
  "pet_id" uuid,
  "subject" text NOT NULL,
  "status" text DEFAULT 'open'::text NOT NULL,
  "last_message_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb,
  "vet_id" uuid,
  "chat_type" text DEFAULT 'consultation'::text,
  CONSTRAINT "conversations_pkey" PRIMARY KEY (id),
  CONSTRAINT "conversations_status_check" CHECK (status = ANY (ARRAY['open'::text, 'closed'::text, 'archived'::text])),
  CONSTRAINT "conversations_subject_check" CHECK (length(subject) >= 1 AND length(subject) <= 200)
);

CREATE TABLE IF NOT EXISTS public.daily_checkins (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pet_id" uuid NOT NULL,
  "date" date DEFAULT CURRENT_DATE NOT NULL,
  "food_status" text DEFAULT 'completed'::text NOT NULL,
  "activity_status" text DEFAULT 'completed'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "food_intake" text,
  "water_intake" text,
  "energy_level" text,
  "digestion_status" text,
  "medication_status" text,
  "walk_minutes" numeric,
  "food_grams" numeric,
  "notes" text,
  CONSTRAINT "daily_checkins_pet_id_date_key" UNIQUE (pet_id, date),
  CONSTRAINT "daily_checkins_pkey" PRIMARY KEY (id),
  CONSTRAINT "daily_checkins_activity_status_check" CHECK (activity_status = ANY (ARRAY['pending'::text, 'partial'::text, 'completed'::text])),
  CONSTRAINT "daily_checkins_food_status_check" CHECK (food_status = ANY (ARRAY['pending'::text, 'partial'::text, 'completed'::text]))
);

CREATE TABLE IF NOT EXISTS public.habit_logs (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "pet_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "log_date" date DEFAULT CURRENT_DATE NOT NULL,
  "category" text NOT NULL,
  "value" text NOT NULL,
  "numeric_value" numeric(8,2),
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "habit_logs_pkey" PRIMARY KEY (id),
  CONSTRAINT "habit_logs_category_check" CHECK (category = ANY (ARRAY['diet'::text, 'exercise'::text, 'medication'::text, 'behavior'::text, 'weight'::text, 'water'::text]))
);

CREATE TABLE IF NOT EXISTS public.health_tips (
  "id" text NOT NULL,
  "tag" text NOT NULL,
  "tag_color" text NOT NULL,
  "title" text NOT NULL,
  "image_url" text DEFAULT ''::text,
  "summary" text DEFAULT ''::text,
  "read_time" text DEFAULT '3 min de lectura'::text,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "health_tips_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.independent_vet (
  "id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "full_name" text NOT NULL,
  "avatar_url" text,
  "email" text NOT NULL,
  "phone" text,
  "location" geography(Point,4326),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "independent_vet_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.independent_vets (
  "id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "full_name" text NOT NULL,
  "avatar_url" text,
  "email" text NOT NULL,
  "phone" text,
  "location" geography(Point,4326),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "independent_vets_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.invitations (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "email" text NOT NULL,
  "role" text NOT NULL,
  "token" text DEFAULT encode(gen_random_bytes(32), 'hex'::text) NOT NULL,
  "pet_id" uuid,
  "expires_at" timestamp with time zone DEFAULT (now() + '7 days'::interval),
  "used_at" timestamp with time zone,
  "created_by" uuid,
  "created_at" timestamp with time zone DEFAULT now(),
  "pet_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
  "vet_id" uuid,
  "pin_code" text,
  CONSTRAINT "invitations_token_key" UNIQUE (token),
  CONSTRAINT "invitations_pkey" PRIMARY KEY (id),
  CONSTRAINT "invitations_role_check" CHECK (role = ANY (ARRAY['vet_admin'::text, 'veterinarian'::text, 'pet_owner'::text]))
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "invoice_id" uuid NOT NULL,
  "service_name" text NOT NULL,
  "unit_price" numeric(10,2) NOT NULL,
  "quantity" integer DEFAULT 1 NOT NULL,
  "total_price" numeric(10,2) NOT NULL,
  "item_type" invoice_item_type DEFAULT 'service'::invoice_item_type NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "invoice_items_pkey" PRIMARY KEY (id),
  CONSTRAINT "invoice_items_quantity_check" CHECK (quantity > 0),
  CONSTRAINT "invoice_items_total_price_check" CHECK (total_price >= 0::numeric),
  CONSTRAINT "invoice_items_unit_price_check" CHECK (unit_price >= 0::numeric)
);

CREATE TABLE IF NOT EXISTS public.invoices (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid,
  "vet_id" uuid NOT NULL,
  "invoice_number" integer,
  "status" invoice_status DEFAULT 'pending'::invoice_status NOT NULL,
  "subtotal" numeric(10,2) DEFAULT 0 NOT NULL,
  "tax_amount" numeric(10,2) DEFAULT 0 NOT NULL,
  "total" numeric(10,2) DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "invoices_appointment_id_key" UNIQUE (appointment_id),
  CONSTRAINT "invoices_pkey" PRIMARY KEY (id),
  CONSTRAINT "invoices_subtotal_check" CHECK (subtotal >= 0::numeric),
  CONSTRAINT "invoices_tax_amount_check" CHECK (tax_amount >= 0::numeric),
  CONSTRAINT "invoices_total_check" CHECK (total >= 0::numeric)
);

CREATE TABLE IF NOT EXISTS public.maintenance_logs (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "executed_at" timestamp with time zone DEFAULT now() NOT NULL,
  "duration_ms" integer DEFAULT 0 NOT NULL,
  "details" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" text DEFAULT 'success'::text NOT NULL,
  CONSTRAINT "maintenance_logs_pkey" PRIMARY KEY (id),
  CONSTRAINT "maintenance_logs_status_check" CHECK (status = ANY (ARRAY['success'::text, 'failed'::text, 'partial'::text]))
);

CREATE TABLE IF NOT EXISTS public.medical_records (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "pet_id" uuid NOT NULL,
  "vet_id" uuid,
  "visit_date" date DEFAULT CURRENT_DATE NOT NULL,
  "reason" text,
  "diagnosis" text,
  "treatment" text,
  "medications" jsonb DEFAULT '[]'::jsonb,
  "attachments" jsonb DEFAULT '[]'::jsonb,
  "notes" text,
  "next_visit" date,
  "ai_summary" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "visit_type" text DEFAULT 'consultation'::text,
  "physical_exam" jsonb DEFAULT '{}'::jsonb,
  "prognosis" text,
  "vaccines" jsonb DEFAULT '[]'::jsonb,
  "is_published" boolean DEFAULT false NOT NULL,
  "published_at" timestamp with time zone,
  "appointment_id" uuid,
  "booking_id" uuid,
  "type" text DEFAULT 'vaccine'::text,
  "title" text,
  "applied_date" date DEFAULT CURRENT_DATE,
  "next_due_date" date,
  "lot" text,
  CONSTRAINT "medical_records_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.medical_services (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "vet_id" uuid NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "price" numeric(10,2) NOT NULL,
  "duration_minutes" integer NOT NULL,
  "modality" service_modality NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "is_home_service" boolean DEFAULT false NOT NULL,
  "location_lat" double precision,
  "location_lng" double precision,
  "location_address" text,
  "is_bundleable" boolean DEFAULT true NOT NULL,
  "available_regions" text[] DEFAULT '{}'::text[] NOT NULL,
  "cancellation_policy" character varying(10) DEFAULT '2h'::character varying NOT NULL,
  "rest_minutes" integer DEFAULT 0,
  "is_emergency" boolean DEFAULT false,
  "clinical_category" text,
  CONSTRAINT "medical_services_pkey" PRIMARY KEY (id),
  CONSTRAINT "medical_services_duration_minutes_check" CHECK (duration_minutes >= 10),
  CONSTRAINT "medical_services_price_check" CHECK (price >= 0::numeric)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "recipient_id" uuid NOT NULL,
  "sender_id" uuid,
  "type" text NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "action_url" text,
  "is_read" boolean DEFAULT false NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "recipient_user_id" uuid,
  CONSTRAINT "notifications_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.order_items (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "order_id" uuid NOT NULL,
  "product_id" uuid NOT NULL,
  "quantity" integer NOT NULL,
  "unit_price" numeric(10,2) NOT NULL,
  "item_type" text DEFAULT 'product'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "unit_price_gross_cents" integer DEFAULT 0,
  "tax_rate" numeric(4,2) DEFAULT 0.21,
  "unit_net_cents" integer DEFAULT 0,
  "tax_amount_cents" integer DEFAULT 0,
  "total_gross_cents" integer DEFAULT 0,
  CONSTRAINT "order_items_pkey" PRIMARY KEY (id),
  CONSTRAINT "order_items_quantity_check" CHECK (quantity > 0),
  CONSTRAINT "order_items_unit_price_check" CHECK (unit_price >= 0::numeric)
);

CREATE TABLE IF NOT EXISTS public.orders (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "total_amount" numeric(10,2) NOT NULL,
  "payment_method" text,
  "shipping_address" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "order_number" integer DEFAULT nextval('orders_order_number_seq'::regclass) NOT NULL,
  "shipping_address_id" uuid,
  "subtotal_net_cents" integer DEFAULT 0,
  "tax_total_cents" integer DEFAULT 0,
  "shipping_cost_cents" integer DEFAULT 490,
  "total_gross_cents" integer DEFAULT 0,
  "currency" text DEFAULT 'EUR'::text,
  "stripe_payment_intent_id" text,
  "idempotency_key" text,
  "carrier" text,
  "tracking_number" text,
  CONSTRAINT "orders_pkey" PRIMARY KEY (id),
  CONSTRAINT "orders_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'paid'::text, 'shipped'::text, 'completed'::text, 'cancelled'::text])),
  CONSTRAINT "orders_total_amount_check" CHECK (total_amount >= 0::numeric)
);

CREATE TABLE IF NOT EXISTS public.outbox_events (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "event_type" text NOT NULL,
  "aggregate_type" text NOT NULL,
  "aggregate_id" uuid NOT NULL,
  "payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "retry_count" integer DEFAULT 0 NOT NULL,
  "max_retries" integer DEFAULT 5 NOT NULL,
  "last_error" text,
  "scheduled_for" timestamp with time zone DEFAULT now() NOT NULL,
  "processed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "outbox_events_pkey" PRIMARY KEY (id),
  CONSTRAINT "outbox_events_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text]))
);

CREATE TABLE IF NOT EXISTS public.payments (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "invoice_id" uuid NOT NULL,
  "amount" numeric(10,2) NOT NULL,
  "payment_method" text NOT NULL,
  "gateway_reference_id" text,
  "idempotency_key" uuid NOT NULL,
  "status" payment_status DEFAULT 'completed'::payment_status NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "payments_idempotency_key_key" UNIQUE (idempotency_key),
  CONSTRAINT "payments_pkey" PRIMARY KEY (id),
  CONSTRAINT "payments_amount_check" CHECK (amount > 0::numeric)
);

CREATE TABLE IF NOT EXISTS public.pet_access (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pet_id" uuid NOT NULL,
  "vet_id" uuid NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "permissions_level" text DEFAULT 'read'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "pet_access_pet_vet_unique" UNIQUE (pet_id, vet_id),
  CONSTRAINT "pet_access_pkey" PRIMARY KEY (id),
  CONSTRAINT "pet_access_permissions_level_check" CHECK (permissions_level = ANY (ARRAY['read'::text, 'write'::text, 'admin'::text]))
);

CREATE TABLE IF NOT EXISTS public.pet_clinics (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pet_id" uuid NOT NULL,
  "clinic_id" uuid NOT NULL,
  "is_primary" boolean DEFAULT false,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "pet_clinics_pet_id_clinic_id_key" UNIQUE (pet_id, clinic_id),
  CONSTRAINT "pet_clinics_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.pet_devices (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pet_id" uuid NOT NULL,
  "owner_id" uuid NOT NULL,
  "device_name" text NOT NULL,
  "mac_address" text NOT NULL,
  "device_type" text DEFAULT 'smart_tag_ble'::text NOT NULL,
  "battery_level" integer,
  "is_connected" boolean DEFAULT false,
  "calibrated_tx_power" integer DEFAULT '-59'::integer NOT NULL,
  "path_loss_exponent" numeric(3,2) DEFAULT 2.70 NOT NULL,
  "perimeter_threshold_meters" numeric(4,1) DEFAULT 15.0 NOT NULL,
  "last_rssi" integer,
  "last_seen_at" timestamp with time zone DEFAULT now(),
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "pet_devices_pkey" PRIMARY KEY (id),
  CONSTRAINT "pet_devices_battery_level_check" CHECK (battery_level >= 0 AND battery_level <= 100),
  CONSTRAINT "pet_devices_calibrated_tx_power_check" CHECK (calibrated_tx_power >= '-100'::integer AND calibrated_tx_power <= 0),
  CONSTRAINT "pet_devices_device_type_check" CHECK (device_type = ANY (ARRAY['smart_tag_ble'::text, 'virtual_leash'::text, 'collar_gps'::text])),
  CONSTRAINT "pet_devices_mac_address_check" CHECK (mac_address ~* '^(([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$'::text),
  CONSTRAINT "pet_devices_path_loss_exponent_check" CHECK (path_loss_exponent >= 1.50 AND path_loss_exponent <= 5.00),
  CONSTRAINT "pet_devices_perimeter_threshold_meters_check" CHECK (perimeter_threshold_meters >= 3.0 AND perimeter_threshold_meters <= 50.0)
);

CREATE TABLE IF NOT EXISTS public.pet_files (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "pet_id" uuid NOT NULL,
  "uploaded_by" uuid NOT NULL,
  "file_type" text DEFAULT 'other'::text NOT NULL,
  "file_name" text NOT NULL,
  "file_path" text NOT NULL,
  "file_size" bigint,
  "mime_type" text,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "category" text DEFAULT 'other'::text NOT NULL,
  CONSTRAINT "pet_files_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.pet_weight_logs (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pet_id" uuid NOT NULL,
  "weight" numeric(5,2) NOT NULL,
  "recorded_at" date DEFAULT CURRENT_DATE NOT NULL,
  "notes" text,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "pet_weight_logs_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.pets (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "owner_id" uuid NOT NULL,
  "name" text NOT NULL,
  "species" text NOT NULL,
  "breed" text,
  "birth_date" date,
  "weight" numeric(5,2),
  "gender" text,
  "neutered" boolean DEFAULT false,
  "microchip" text,
  "photo_url" text,
  "notes" text,
  "is_active" boolean DEFAULT true,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "assigned_vet_id" uuid,
  "cover_photo_url" text,
  CONSTRAINT "pets_pkey" PRIMARY KEY (id),
  CONSTRAINT "pets_gender_check" CHECK ((gender = ANY (ARRAY['male'::text, 'female'::text, 'unknown'::text])) OR gender IS NULL),
  CONSTRAINT "pets_species_check" CHECK (species = ANY (ARRAY['dog'::text, 'cat'::text, 'bird'::text, 'rabbit'::text, 'other'::text]))
);

CREATE TABLE IF NOT EXISTS public.prescriptions (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "pet_id" uuid NOT NULL,
  "vet_id" uuid NOT NULL,
  "appointment_id" uuid,
  "medications" jsonb NOT NULL,
  "diet_instructions" text,
  "general_notes" text,
  "created_at" timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  "source_record_id" uuid,
  CONSTRAINT "prescriptions_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.processed_billing_events (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "event_id" text NOT NULL,
  "event_type" text NOT NULL,
  "app_user_id" uuid,
  "payload" jsonb NOT NULL,
  "processed_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "processed_billing_events_event_id_key" UNIQUE (event_id),
  CONSTRAINT "processed_billing_events_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.product_reviews (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "product_id" uuid NOT NULL,
  "profile_id" uuid NOT NULL,
  "rating" integer NOT NULL,
  "comment" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "product_reviews_product_id_profile_id_key" UNIQUE (product_id, profile_id),
  CONSTRAINT "product_reviews_pkey" PRIMARY KEY (id),
  CONSTRAINT "product_reviews_rating_check" CHECK (rating >= 1 AND rating <= 5)
);

CREATE TABLE IF NOT EXISTS public.product_views_log (
  "product_id" uuid NOT NULL,
  "profile_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "product_views_log_pkey" PRIMARY KEY (product_id, profile_id)
);

CREATE TABLE IF NOT EXISTS public.products (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "price" numeric(10,2) NOT NULL,
  "image_url" text,
  "category" text NOT NULL,
  "species" text NOT NULL,
  "badge" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "images" text[] DEFAULT '{}'::text[],
  "views_count" integer DEFAULT 0 NOT NULL,
  "item_type" text DEFAULT 'product'::text NOT NULL,
  "duration_minutes" integer,
  "requires_scheduling" boolean DEFAULT false NOT NULL,
  "clinic_id" uuid,
  "stock_quantity" integer DEFAULT 0,
  CONSTRAINT "products_pkey" PRIMARY KEY (id),
  CONSTRAINT "products_item_type_check" CHECK (item_type = ANY (ARRAY['product'::text, 'service'::text])),
  CONSTRAINT "products_price_check" CHECK (price >= 0::numeric),
  CONSTRAINT "products_species_check" CHECK (species = ANY (ARRAY['dog'::text, 'cat'::text, 'bird'::text, 'rabbit'::text, 'other'::text]))
);

CREATE TABLE IF NOT EXISTS public.profiles (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "user_id" uuid,
  "role" text NOT NULL,
  "full_name" text NOT NULL,
  "email" text NOT NULL,
  "phone" text,
  "avatar_url" text,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  "user_plan_id" uuid,
  "country" text,
  "state" text,
  "city" text,
  "is_available" boolean DEFAULT false,
  "location" geography(Point,4326),
  "primary_vet_id" uuid,
  "notification_preferences" jsonb DEFAULT '{"email": true, "in_app": true}'::jsonb NOT NULL,
  "gender" text,
  "notifications_enabled" boolean DEFAULT true,
  "is_tester" boolean DEFAULT false NOT NULL,
  "is_available_for_calls" boolean DEFAULT true NOT NULL,
  "abrupt_cancellations" integer DEFAULT 0 NOT NULL,
  "specialty" text,
  "onboarding_step" smallint DEFAULT 1,
  "onboarding_completed" boolean DEFAULT false,
  "id_number" text,
  "license_number" text,
  "university" text,
  "experience_years" smallint,
  "bio" text,
  "signature_url" text,
  "identity_doc_url" text,
  "identity_doc_back_url" text,
  "selfie_url" text,
  "degree_url" text,
  "college_cert_url" text,
  "review_status" text DEFAULT 'draft'::text,
  "review_note" text,
  "timezone" text DEFAULT 'Europe/Madrid'::text,
  "subscription_tier" text DEFAULT 'free'::text NOT NULL,
  "subscription_valid_until" timestamp with time zone,
  "revenuecat_customer_id" text,
  "stripe_customer_id" text,
  "tax_id" text,
  "fiscal_street_address" text,
  "postal_code" text,
  "province" text,
  "country_code" text DEFAULT 'ES'::text,
  "kyc_status" text DEFAULT 'not_submitted'::text,
  "kyc_updated_at" timestamp with time zone,
  "fiscal_name" text,
  "fiscal_nif" text,
  CONSTRAINT "profiles_user_id_key" UNIQUE (user_id),
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id),
  CONSTRAINT "profiles_kyc_status_check" CHECK (kyc_status = ANY (ARRAY['not_submitted'::text, 'pending_review'::text, 'verified'::text, 'rejected'::text])),
  CONSTRAINT "profiles_role_check" CHECK (role = ANY (ARRAY['superadmin'::text, 'vet_admin'::text, 'veterinarian'::text, 'pet_owner'::text])),
  CONSTRAINT "profiles_subscription_tier_check" CHECK (subscription_tier = ANY (ARRAY['free'::text, 'premium'::text]))
);

CREATE TABLE IF NOT EXISTS public.promo_banners (
  "id" text NOT NULL,
  "title" text NOT NULL,
  "subtitle" text NOT NULL,
  "tag" text DEFAULT 'PROMO'::text NOT NULL,
  "cta_text" text DEFAULT 'Ver Más'::text NOT NULL,
  "cta_url" text DEFAULT '/marketplace'::text NOT NULL,
  "image_url" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "bg_gradient" text DEFAULT 'from-red-50/70 via-red-50/40 to-amber-50/30'::text,
  "icon_name" text DEFAULT 'Shield'::text,
  "placement_location" text DEFAULT 'dashboard_owner'::text NOT NULL,
  "order_index" integer DEFAULT 0 NOT NULL,
  "views_count" bigint DEFAULT 0 NOT NULL,
  "clicks_count" bigint DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  "updated_at" timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  CONSTRAINT "promo_banners_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.record_addenda (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "record_id" uuid NOT NULL,
  "author_id" uuid NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "record_addenda_pkey" PRIMARY KEY (id),
  CONSTRAINT "record_addenda_body_check" CHECK (btrim(body) <> ''::text)
);

CREATE TABLE IF NOT EXISTS public.shipping_addresses (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_id" uuid NOT NULL,
  "recipient_name" text NOT NULL,
  "phone" text NOT NULL,
  "street_address" text NOT NULL,
  "postal_code" text NOT NULL,
  "city" text NOT NULL,
  "province" text NOT NULL,
  "country_code" text DEFAULT 'ES'::text NOT NULL,
  "delivery_notes" text,
  "is_default" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "shipping_addresses_pkey" PRIMARY KEY (id),
  CONSTRAINT "shipping_addresses_country_code_check" CHECK (country_code = 'ES'::text),
  CONSTRAINT "shipping_addresses_postal_code_check" CHECK (postal_code ~ '^[0-9]{5}$'::text)
);

CREATE TABLE IF NOT EXISTS public.store_products (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "sku" text NOT NULL,
  "title" text NOT NULL,
  "subtitle" text,
  "category" text NOT NULL,
  "price_cents" integer NOT NULL,
  "tax_rate" numeric(4,2) NOT NULL,
  "weight_grams" integer DEFAULT 100 NOT NULL,
  "stock_quantity" integer DEFAULT 0 NOT NULL,
  "photo_url" text NOT NULL,
  "badge" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "stripe_product_id" text,
  "stripe_price_id" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "store_products_sku_key" UNIQUE (sku),
  CONSTRAINT "store_products_pkey" PRIMARY KEY (id),
  CONSTRAINT "store_products_category_check" CHECK (category = ANY (ARRAY['nutrition'::text, 'dental'::text, 'supplements'::text, 'accessories'::text, 'hygiene'::text])),
  CONSTRAINT "store_products_price_cents_check" CHECK (price_cents > 0),
  CONSTRAINT "store_products_stock_quantity_check" CHECK (stock_quantity >= 0),
  CONSTRAINT "store_products_tax_rate_check" CHECK (tax_rate = ANY (ARRAY[0.10, 0.21])),
  CONSTRAINT "store_products_weight_grams_check" CHECK (weight_grams > 0)
);

CREATE TABLE IF NOT EXISTS public.subscription_plans (
  "id" text NOT NULL,
  "name" text NOT NULL,
  "price_monthly" numeric(10,2) DEFAULT 0,
  "price_yearly" numeric(10,2) DEFAULT 0,
  "max_patients" integer DEFAULT 50,
  "max_users" integer DEFAULT 3,
  "features" jsonb DEFAULT '[]'::jsonb,
  "is_active" boolean DEFAULT true,
  "created_at" timestamp with time zone DEFAULT now(),
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "subscription_plans_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.support_requests (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "user_id" uuid NOT NULL,
  "type" text NOT NULL,
  "subject" text NOT NULL,
  "message" text NOT NULL,
  "clinic_name" text,
  "contact_phone" text,
  "contact_email" text NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "admin_notes" text,
  "reviewed_at" timestamp with time zone,
  "reviewed_by" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "support_requests_pkey" PRIMARY KEY (id),
  CONSTRAINT "support_requests_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'reviewing'::text, 'approved'::text, 'rejected'::text])),
  CONSTRAINT "support_requests_type_check" CHECK (type = ANY (ARRAY['clinic_creation'::text, 'general'::text]))
);

CREATE TABLE IF NOT EXISTS public.telehealth_sessions (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL,
  "room_name" text,
  "room_url" text,
  "modality" text DEFAULT 'videollamada'::text NOT NULL,
  "is_virtual" boolean DEFAULT true NOT NULL,
  "vet_joined" boolean DEFAULT false NOT NULL,
  "owner_joined" boolean DEFAULT false NOT NULL,
  "vet_joined_at" timestamp with time zone,
  "owner_joined_at" timestamp with time zone,
  "session_status" text DEFAULT 'waiting_participants'::text NOT NULL,
  "call_duration_seconds" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "booking_id" uuid,
  CONSTRAINT "telehealth_sessions_appointment_id_key" UNIQUE (appointment_id),
  CONSTRAINT "telehealth_sessions_pkey" PRIMARY KEY (id),
  CONSTRAINT "telehealth_sessions_modality_check" CHECK (modality = ANY (ARRAY['presencial'::text, 'videollamada'::text])),
  CONSTRAINT "telehealth_sessions_session_status_check" CHECK (session_status = ANY (ARRAY['waiting_participants'::text, 'in_progress'::text, 'ended'::text, 'failed'::text]))
);

CREATE TABLE IF NOT EXISTS public.transcription_token_grants (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "appointment_id" uuid NOT NULL,
  "profile_id" uuid NOT NULL,
  "minted_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "transcription_token_grants_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.user_plans (
  "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
  "name" text NOT NULL,
  "price_per_seat" numeric(10,2) DEFAULT 0,
  "features" jsonb DEFAULT '[]'::jsonb,
  "permissions" jsonb DEFAULT '{}'::jsonb,
  "is_active" boolean DEFAULT true,
  "sort_order" integer DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "user_plans_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.vet_invitations (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "inviter_id" uuid NOT NULL,
  "token" text NOT NULL,
  "status" text DEFAULT 'pending'::text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "invitee_email" text,
  "expires_at" timestamp with time zone DEFAULT (now() + '48:00:00'::interval),
  CONSTRAINT "vet_invitations_token_key" UNIQUE (token),
  CONSTRAINT "vet_invitations_pkey" PRIMARY KEY (id),
  CONSTRAINT "vet_invitations_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'accepted'::text]))
);

CREATE TABLE IF NOT EXISTS public.vet_live_locations (
  "vet_id" uuid NOT NULL,
  "live_location" geography(Point,4326) NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  CONSTRAINT "vet_live_locations_pkey" PRIMARY KEY (vet_id)
);

CREATE TABLE IF NOT EXISTS public.vet_team_member (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "owner_vet_id" uuid NOT NULL,
  "member_vet_id" uuid NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "vet_team_member_owner_vet_id_member_vet_id_key" UNIQUE (owner_vet_id, member_vet_id),
  CONSTRAINT "vet_team_member_pkey" PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.video_provider_settings (
  "id" uuid DEFAULT gen_random_uuid() NOT NULL,
  "provider" text DEFAULT 'webrtc'::text NOT NULL,
  "jitsi_server_url" text,
  "turn_server_url" text,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_by" uuid,
  CONSTRAINT "video_provider_settings_pkey" PRIMARY KEY (id),
  CONSTRAINT "video_provider_settings_provider_check" CHECK (provider = ANY (ARRAY['webrtc'::text, 'jitsi'::text]))
);

-- 4b. Reconstructed Tables Referenced in Application Code
CREATE TABLE IF NOT EXISTS public.medical_consents (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  owner_id uuid NOT NULL,
  vet_id uuid NOT NULL,
  pet_id uuid,
  can_prescribe boolean DEFAULT true NOT NULL,
  can_view_history boolean DEFAULT true NOT NULL,
  status character varying(20) DEFAULT 'active'::character varying NOT NULL,
  expires_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT medical_consents_pkey PRIMARY KEY (id),
  CONSTRAINT medical_consents_status_check CHECK (status IN ('active', 'revoked', 'expired')),
  CONSTRAINT medical_consents_owner_vet_pet_key UNIQUE (owner_id, vet_id, pet_id)
);

CREATE TABLE IF NOT EXISTS public.health_tips_cms (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  title text NOT NULL,
  content text NOT NULL,
  category text DEFAULT 'prevencion'::text NOT NULL,
  target_species text DEFAULT 'all'::text NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  tags text[] DEFAULT '{}'::text[] NOT NULL,
  is_ai_generated boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  published_at timestamp with time zone,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT health_tips_cms_pkey PRIMARY KEY (id),
  CONSTRAINT health_tips_cms_status_check CHECK (status IN ('draft', 'published', 'archived'))
);

CREATE TABLE IF NOT EXISTS public.pet_nutrition_plans (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  pet_id uuid NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  daily_calories_target integer NOT NULL,
  macros jsonb DEFAULT '{}'::jsonb NOT NULL,
  recipes jsonb DEFAULT '[]'::jsonb NOT NULL,
  ai_analysis text,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT pet_nutrition_plans_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.weekly_pet_evaluations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  pet_id uuid NOT NULL,
  week_number integer NOT NULL,
  year integer NOT NULL,
  health_score integer NOT NULL,
  risk_level text NOT NULL,
  summary text,
  alerts jsonb DEFAULT '[]'::jsonb NOT NULL,
  recommended_action text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT weekly_pet_evaluations_pkey PRIMARY KEY (id),
  CONSTRAINT weekly_pet_evaluations_risk_check CHECK (risk_level IN ('optimal', 'monitor', 'warning', 'critical')),
  CONSTRAINT weekly_pet_evaluations_pet_week_year_key UNIQUE (pet_id, week_number, year)
);

CREATE TABLE IF NOT EXISTS public.prescription_scans (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  prescription_id uuid NOT NULL,
  ip_address text,
  user_agent text,
  dispensed boolean DEFAULT false NOT NULL,
  dispensed_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT prescription_scans_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.user_ai_usage (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  feature text NOT NULL,
  tokens_prompt integer DEFAULT 0 NOT NULL,
  tokens_completion integer DEFAULT 0 NOT NULL,
  tokens_total integer GENERATED ALWAYS AS (tokens_prompt + tokens_completion) STORED,
  model text NOT NULL,
  cost_usd numeric(12,6) DEFAULT 0 NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT user_ai_usage_pkey PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS public.user_plan_overrides (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  user_plan_id uuid,
  trial_ends_at timestamp with time zone,
  monthly_token_quota integer DEFAULT 100000 NOT NULL,
  monthly_ocr_quota integer DEFAULT 15 NOT NULL,
  is_unlimited_ai boolean DEFAULT false NOT NULL,
  override_reason text,
  custom_permissions jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT user_plan_overrides_pkey PRIMARY KEY (id),
  CONSTRAINT user_plan_overrides_user_id_key UNIQUE (user_id)
);

-- 5. Foreign Key Constraints
ALTER TABLE kb.article_versions ADD CONSTRAINT "article_versions_article_id_fkey" FOREIGN KEY (article_id) REFERENCES kb.articles(id) ON DELETE CASCADE;
ALTER TABLE kb.article_versions ADD CONSTRAINT "article_versions_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE kb.articles ADD CONSTRAINT "articles_category_id_fkey" FOREIGN KEY (category_id) REFERENCES kb.categories(id) ON DELETE SET NULL;
ALTER TABLE kb.articles ADD CONSTRAINT "articles_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE kb.articles ADD CONSTRAINT "articles_current_version_fk" FOREIGN KEY (current_version_id) REFERENCES kb.article_versions(id) ON DELETE SET NULL;
ALTER TABLE kb.articles ADD CONSTRAINT "articles_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE kb.categories ADD CONSTRAINT "categories_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE kb.categories ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY (parent_id) REFERENCES kb.categories(id) ON DELETE SET NULL;
ALTER TABLE kb.chunks ADD CONSTRAINT "chunks_article_id_fkey" FOREIGN KEY (article_id) REFERENCES kb.articles(id) ON DELETE CASCADE;
ALTER TABLE kb.chunks ADD CONSTRAINT "chunks_article_version_id_fkey" FOREIGN KEY (article_version_id) REFERENCES kb.article_versions(id) ON DELETE CASCADE;
ALTER TABLE kb.ingestion_jobs ADD CONSTRAINT "ingestion_jobs_article_id_fkey" FOREIGN KEY (article_id) REFERENCES kb.articles(id) ON DELETE CASCADE;
ALTER TABLE kb.ingestion_jobs ADD CONSTRAINT "ingestion_jobs_article_version_id_fkey" FOREIGN KEY (article_version_id) REFERENCES kb.article_versions(id) ON DELETE SET NULL;
ALTER TABLE kb.ingestion_jobs ADD CONSTRAINT "ingestion_jobs_created_by_fkey" FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.access_requests ADD CONSTRAINT "access_requests_requester_id_fkey" FOREIGN KEY (requester_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.access_requests ADD CONSTRAINT "access_requests_tutor_id_fkey" FOREIGN KEY (tutor_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.access_requests ADD CONSTRAINT "access_requests_tutor_user_id_fkey" FOREIGN KEY (tutor_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.appointment_ratings ADD CONSTRAINT "appointment_ratings_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;
ALTER TABLE public.appointment_services ADD CONSTRAINT "appointment_services_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;
ALTER TABLE public.appointment_services ADD CONSTRAINT "appointment_services_service_id_fkey" FOREIGN KEY (service_id) REFERENCES medical_services(id) ON DELETE RESTRICT;
ALTER TABLE public.appointments ADD CONSTRAINT "appointments_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.appointments ADD CONSTRAINT "appointments_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.appointments ADD CONSTRAINT "appointments_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id);
ALTER TABLE public.bookings ADD CONSTRAINT "bookings_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.bookings ADD CONSTRAINT "bookings_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.bookings ADD CONSTRAINT "bookings_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.call_sessions ADD CONSTRAINT "call_sessions_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;
ALTER TABLE public.care_requests ADD CONSTRAINT "care_requests_preferred_vet_id_fkey" FOREIGN KEY (preferred_vet_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.care_requests ADD CONSTRAINT "care_requests_requester_id_fkey" FOREIGN KEY (requester_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.clinic_blocks ADD CONSTRAINT "clinic_blocks_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.clinic_join_requests ADD CONSTRAINT "clinic_join_requests_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.clinic_schedules ADD CONSTRAINT "clinic_schedules_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id);
ALTER TABLE public.clinic_schedules ADD CONSTRAINT "clinic_schedules_vet_profile_id_fkey" FOREIGN KEY (vet_profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.clinical_documents ADD CONSTRAINT "clinical_documents_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.clinical_documents ADD CONSTRAINT "clinical_documents_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.consultation_drafts ADD CONSTRAINT "consultation_drafts_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;
ALTER TABLE public.consultation_drafts ADD CONSTRAINT "consultation_drafts_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id);
ALTER TABLE public.consultation_transcript_entries ADD CONSTRAINT "consultation_transcript_entries_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;
ALTER TABLE public.consultations ADD CONSTRAINT "consultations_booking_id_fkey" FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
ALTER TABLE public.consultations ADD CONSTRAINT "consultations_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.consultations ADD CONSTRAINT "consultations_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.conversation_messages ADD CONSTRAINT "conversation_messages_conversation_id_fkey" FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;
ALTER TABLE public.conversation_messages ADD CONSTRAINT "conversation_messages_sender_profile_id_fkey" FOREIGN KEY (sender_profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.conversations ADD CONSTRAINT "conversations_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.conversations ADD CONSTRAINT "conversations_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE SET NULL;
ALTER TABLE public.conversations ADD CONSTRAINT "conversations_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.daily_checkins ADD CONSTRAINT "daily_checkins_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.habit_logs ADD CONSTRAINT "habit_logs_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.habit_logs ADD CONSTRAINT "habit_logs_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.independent_vet ADD CONSTRAINT "independent_vet_id_fkey" FOREIGN KEY (id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.independent_vets ADD CONSTRAINT "independent_vets_id_fkey" FOREIGN KEY (id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.invitations ADD CONSTRAINT "invitations_created_by_fkey" FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.invitations ADD CONSTRAINT "invitations_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.invitations ADD CONSTRAINT "invitations_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.invoice_items ADD CONSTRAINT "invoice_items_invoice_id_fkey" FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE;
ALTER TABLE public.invoices ADD CONSTRAINT "invoices_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL;
ALTER TABLE public.invoices ADD CONSTRAINT "invoices_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.medical_records ADD CONSTRAINT "medical_records_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL;
ALTER TABLE public.medical_records ADD CONSTRAINT "medical_records_booking_id_fkey" FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL;
ALTER TABLE public.medical_records ADD CONSTRAINT "medical_records_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.medical_records ADD CONSTRAINT "medical_records_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id);
ALTER TABLE public.medical_services ADD CONSTRAINT "medical_services_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD CONSTRAINT "notifications_recipient_id_fkey" FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD CONSTRAINT "notifications_recipient_user_id_fkey" FOREIGN KEY (recipient_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.notifications ADD CONSTRAINT "notifications_sender_id_fkey" FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.order_items ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;
ALTER TABLE public.order_items ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT;
ALTER TABLE public.orders ADD CONSTRAINT "orders_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.orders ADD CONSTRAINT "orders_shipping_address_id_fkey" FOREIGN KEY (shipping_address_id) REFERENCES shipping_addresses(id);
ALTER TABLE public.payments ADD CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE RESTRICT;
ALTER TABLE public.pet_access ADD CONSTRAINT "pet_access_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.pet_access ADD CONSTRAINT "pet_access_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.pet_clinics ADD CONSTRAINT "pet_clinics_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.pet_devices ADD CONSTRAINT "pet_devices_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.pet_devices ADD CONSTRAINT "pet_devices_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.pet_files ADD CONSTRAINT "pet_files_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.pet_files ADD CONSTRAINT "pet_files_uploaded_by_fkey" FOREIGN KEY (uploaded_by) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.pet_weight_logs ADD CONSTRAINT "pet_weight_logs_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.pets ADD CONSTRAINT "pets_assigned_vet_id_fkey" FOREIGN KEY (assigned_vet_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.pets ADD CONSTRAINT "pets_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.prescriptions ADD CONSTRAINT "prescriptions_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE SET NULL;
ALTER TABLE public.prescriptions ADD CONSTRAINT "prescriptions_pet_id_fkey" FOREIGN KEY (pet_id) REFERENCES pets(id) ON DELETE CASCADE;
ALTER TABLE public.prescriptions ADD CONSTRAINT "prescriptions_source_record_id_fkey" FOREIGN KEY (source_record_id) REFERENCES medical_records(id) ON DELETE SET NULL;
ALTER TABLE public.prescriptions ADD CONSTRAINT "prescriptions_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.processed_billing_events ADD CONSTRAINT "processed_billing_events_app_user_id_fkey" FOREIGN KEY (app_user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.product_reviews ADD CONSTRAINT "product_reviews_product_id_fkey" FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE public.product_reviews ADD CONSTRAINT "product_reviews_profile_id_fkey" FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.product_views_log ADD CONSTRAINT "product_views_log_product_id_fkey" FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE;
ALTER TABLE public.product_views_log ADD CONSTRAINT "product_views_log_profile_id_fkey" FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT "profiles_primary_vet_id_fkey" FOREIGN KEY (primary_vet_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT "profiles_user_plan_id_fkey" FOREIGN KEY (user_plan_id) REFERENCES user_plans(id);
ALTER TABLE public.record_addenda ADD CONSTRAINT "record_addenda_author_id_fkey" FOREIGN KEY (author_id) REFERENCES profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.record_addenda ADD CONSTRAINT "record_addenda_record_id_fkey" FOREIGN KEY (record_id) REFERENCES medical_records(id) ON DELETE RESTRICT;
ALTER TABLE public.shipping_addresses ADD CONSTRAINT "shipping_addresses_owner_id_fkey" FOREIGN KEY (owner_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.support_requests ADD CONSTRAINT "support_requests_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES auth.users(id);
ALTER TABLE public.support_requests ADD CONSTRAINT "support_requests_user_id_fkey" FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.telehealth_sessions ADD CONSTRAINT "telehealth_sessions_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;
ALTER TABLE public.telehealth_sessions ADD CONSTRAINT "telehealth_sessions_booking_id_fkey" FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
ALTER TABLE public.transcription_token_grants ADD CONSTRAINT "transcription_token_grants_appointment_id_fkey" FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE;
ALTER TABLE public.vet_invitations ADD CONSTRAINT "vet_invitations_inviter_id_fkey" FOREIGN KEY (inviter_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.vet_live_locations ADD CONSTRAINT "vet_live_locations_vet_id_fkey" FOREIGN KEY (vet_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.vet_team_member ADD CONSTRAINT "vet_team_member_member_vet_id_fkey" FOREIGN KEY (member_vet_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.vet_team_member ADD CONSTRAINT "vet_team_member_owner_vet_id_fkey" FOREIGN KEY (owner_vet_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE public.video_provider_settings ADD CONSTRAINT "video_provider_settings_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE public.medical_consents ADD CONSTRAINT medical_consents_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.medical_consents ADD CONSTRAINT medical_consents_vet_id_fkey FOREIGN KEY (vet_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.medical_consents ADD CONSTRAINT medical_consents_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE RESTRICT;
ALTER TABLE public.pet_nutrition_plans ADD CONSTRAINT pet_nutrition_plans_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE CASCADE;
ALTER TABLE public.weekly_pet_evaluations ADD CONSTRAINT weekly_pet_evaluations_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE CASCADE;
ALTER TABLE public.prescription_scans ADD CONSTRAINT prescription_scans_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id) ON DELETE RESTRICT;
ALTER TABLE public.user_ai_usage ADD CONSTRAINT user_ai_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.user_plan_overrides ADD CONSTRAINT user_plan_overrides_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.user_plan_overrides ADD CONSTRAINT user_plan_overrides_user_plan_id_fkey FOREIGN KEY (user_plan_id) REFERENCES public.user_plans(id) ON DELETE SET NULL;

-- 6. Indexes
CREATE INDEX IF NOT EXISTS idx_article_versions_article_id ON kb.article_versions USING btree (article_id);
CREATE INDEX IF NOT EXISTS idx_articles_category_id ON kb.articles USING btree (category_id);
CREATE INDEX IF NOT EXISTS idx_articles_current_version_id ON kb.articles USING btree (current_version_id);
CREATE INDEX IF NOT EXISTS idx_articles_published ON kb.articles USING btree (published_at DESC) WHERE ((status = 'published'::text) AND (deleted_at IS NULL));
CREATE INDEX IF NOT EXISTS idx_articles_title_trgm ON kb.articles USING gin (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON kb.audit_log USING btree (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_occurred_at ON kb.audit_log USING btree (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON kb.categories USING btree (parent_id);
CREATE INDEX IF NOT EXISTS idx_chunks_article_id ON kb.chunks USING btree (article_id);
CREATE INDEX IF NOT EXISTS idx_chunks_article_version_id ON kb.chunks USING btree (article_version_id);
CREATE INDEX IF NOT EXISTS idx_chunks_content_trgm ON kb.chunks USING gin (content gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw ON kb.chunks USING hnsw (embedding vector_cosine_ops) WITH (m='16', ef_construction='64');
CREATE INDEX IF NOT EXISTS idx_chunks_tsv_gin ON kb.chunks USING gin (tsv);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_article_id ON kb.ingestion_jobs USING btree (article_id);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_status ON kb.ingestion_jobs USING btree (status, created_at);
CREATE INDEX IF NOT EXISTS idx_appointment_services_appointment_id ON public.appointment_services USING btree (appointment_id);
CREATE INDEX IF NOT EXISTS idx_appointments_owner_id ON public.appointments USING btree (owner_id);
CREATE INDEX IF NOT EXISTS idx_appointments_pet_id ON public.appointments USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_appointments_vet_id ON public.appointments USING btree (vet_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_appointments_vet_active_slot ON public.appointments USING btree (vet_id, appointment_date, appointment_time) WHERE (status = ANY (ARRAY['pending'::text, 'confirmed'::text]));
CREATE INDEX IF NOT EXISTS idx_bookings_date ON public.bookings USING btree (booking_date);
CREATE INDEX IF NOT EXISTS idx_bookings_owner_id ON public.bookings USING btree (owner_id);
CREATE INDEX IF NOT EXISTS idx_bookings_pet_id ON public.bookings USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings USING btree (status);
CREATE INDEX IF NOT EXISTS idx_bookings_vet_id ON public.bookings USING btree (vet_id);
CREATE INDEX IF NOT EXISTS idx_call_sessions_appointment_id ON public.call_sessions USING btree (appointment_id);
CREATE INDEX IF NOT EXISTS idx_call_sessions_status ON public.call_sessions USING btree (status);
CREATE INDEX IF NOT EXISTS idx_care_requests_requester_id ON public.care_requests USING btree (requester_id);
CREATE INDEX IF NOT EXISTS idx_clinic_blocks_clinic_id ON public.clinic_blocks USING btree (clinic_id);
CREATE INDEX IF NOT EXISTS idx_clinic_join_requests_clinic_id ON public.clinic_join_requests USING btree (clinic_id);
CREATE INDEX IF NOT EXISTS idx_clinic_schedules_vet_profile_id ON public.clinic_schedules USING btree (vet_profile_id);
CREATE INDEX IF NOT EXISTS idx_clinical_documents_document_type ON public.clinical_documents USING btree (document_type);
CREATE INDEX IF NOT EXISTS idx_clinical_documents_file_url ON public.clinical_documents USING btree (file_url);
CREATE INDEX IF NOT EXISTS idx_clinical_documents_ocr_tsv ON public.clinical_documents USING gin (to_tsvector('spanish'::regconfig, COALESCE(ocr_extracted_text, ''::text)));
CREATE INDEX IF NOT EXISTS idx_clinical_documents_owner_id ON public.clinical_documents USING btree (owner_id);
CREATE INDEX IF NOT EXISTS idx_clinical_documents_pet_id ON public.clinical_documents USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_clinical_documents_pet_issued ON public.clinical_documents USING btree (pet_id, issued_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_clinical_documents_structured_data_gin ON public.clinical_documents USING gin (structured_data jsonb_path_ops);
CREATE INDEX IF NOT EXISTS consultation_drafts_vet_id_idx ON public.consultation_drafts USING btree (vet_id);
CREATE INDEX IF NOT EXISTS consultation_transcript_entries_appointment_id_idx ON public.consultation_transcript_entries USING btree (appointment_id);
CREATE INDEX IF NOT EXISTS idx_consultations_booking_id ON public.consultations USING btree (booking_id);
CREATE INDEX IF NOT EXISTS idx_consultations_pet_id ON public.consultations USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_consultations_vet_id ON public.consultations USING btree (vet_id);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.conversation_messages USING btree (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_unread ON public.conversation_messages USING btree (conversation_id, read_by_recipient) WHERE (read_by_recipient = false);
CREATE INDEX IF NOT EXISTS idx_conversations_clinic ON public.conversations USING btree (clinic_id);
CREATE INDEX IF NOT EXISTS idx_conversations_last_message ON public.conversations USING btree (last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversations_metadata_appointment_id ON public.conversations USING btree (((metadata ->> 'appointment_id'::text)));
CREATE INDEX IF NOT EXISTS idx_conversations_owner ON public.conversations USING btree (owner_id);
CREATE INDEX IF NOT EXISTS idx_conversations_pet ON public.conversations USING btree (pet_id) WHERE (pet_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_conversations_vet_id ON public.conversations USING btree (vet_id);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_pet_date ON public.daily_checkins USING btree (pet_id, date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS habit_logs_pet_date_category_idx ON public.habit_logs USING btree (pet_id, log_date, category);
CREATE INDEX IF NOT EXISTS idx_habit_logs_pet_id ON public.habit_logs USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_invitations_token ON public.invitations USING btree (token);
CREATE INDEX IF NOT EXISTS idx_invitations_vet_id ON public.invitations USING btree (vet_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON public.invoice_items USING btree (invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoices_appointment_id ON public.invoices USING btree (appointment_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_unique_vet_number ON public.invoices USING btree (vet_id, invoice_number) WHERE (invoice_number IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_invoices_vet_id ON public.invoices USING btree (vet_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_medical_records_booking_id ON public.medical_records USING btree (booking_id) WHERE (booking_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_medical_records_pet_id ON public.medical_records USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_medical_records_vet_id ON public.medical_records USING btree (vet_id);
CREATE INDEX IF NOT EXISTS idx_medical_services_regions ON public.medical_services USING gin (available_regions);
CREATE INDEX IF NOT EXISTS idx_medical_services_vet_id ON public.medical_services USING btree (vet_id);
CREATE INDEX IF NOT EXISTS notifications_recipient_unread_idx ON public.notifications USING btree (recipient_id) WHERE (is_read = false);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items USING btree (order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items USING btree (product_id);
CREATE INDEX IF NOT EXISTS idx_orders_owner ON public.orders USING btree (owner_id);
CREATE INDEX IF NOT EXISTS idx_orders_shipping_address_id ON public.orders USING btree (shipping_address_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders USING btree (status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_owner_idempotency ON public.orders USING btree (owner_id, idempotency_key) WHERE (idempotency_key IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_outbox_aggregate ON public.outbox_events USING btree (aggregate_type, aggregate_id);
CREATE INDEX IF NOT EXISTS idx_outbox_pending_scheduled ON public.outbox_events USING btree (status, scheduled_for) WHERE (status = ANY (ARRAY['pending'::text, 'failed'::text]));
CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON public.payments USING btree (invoice_id);
CREATE INDEX IF NOT EXISTS idx_pet_access_pet_id ON public.pet_access USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_pet_access_vet_id ON public.pet_access USING btree (vet_id);
CREATE INDEX IF NOT EXISTS idx_pet_devices_mac ON public.pet_devices USING btree (mac_address);
CREATE INDEX IF NOT EXISTS idx_pet_devices_owner ON public.pet_devices USING btree (owner_id);
CREATE INDEX IF NOT EXISTS idx_pet_devices_pet ON public.pet_devices USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_pet_weight_logs_pet_id ON public.pet_weight_logs USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_pet_weight_logs_recorded_at ON public.pet_weight_logs USING btree (recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_pets_assigned_vet_id ON public.pets USING btree (assigned_vet_id);
CREATE INDEX IF NOT EXISTS idx_pets_is_active ON public.pets USING btree (is_active);
CREATE INDEX IF NOT EXISTS idx_pets_owner_id ON public.pets USING btree (owner_id);
CREATE INDEX IF NOT EXISTS pets_assigned_vet_id_idx ON public.pets USING btree (assigned_vet_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_appointment_id ON public.prescriptions USING btree (appointment_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_pet_id ON public.prescriptions USING btree (pet_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_vet_id ON public.prescriptions USING btree (vet_id);
CREATE UNIQUE INDEX IF NOT EXISTS prescriptions_source_record_id_unique ON public.prescriptions USING btree (source_record_id) WHERE (source_record_id IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON public.product_reviews USING btree (product_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products USING btree (category);
CREATE INDEX IF NOT EXISTS idx_products_clinic_id ON public.products USING btree (clinic_id);
CREATE INDEX IF NOT EXISTS idx_products_is_active ON public.products USING btree (is_active);
CREATE INDEX IF NOT EXISTS idx_products_item_type ON public.products USING btree (item_type);
CREATE INDEX IF NOT EXISTS idx_products_species ON public.products USING btree (species);
CREATE INDEX IF NOT EXISTS idx_profiles_kyc_status ON public.profiles USING btree (kyc_status);
CREATE INDEX IF NOT EXISTS idx_profiles_revenuecat_customer_id ON public.profiles USING btree (revenuecat_customer_id);
CREATE INDEX IF NOT EXISTS idx_profiles_subscription_tier ON public.profiles USING btree (subscription_tier);
CREATE INDEX IF NOT EXISTS idx_profiles_tax_id ON public.profiles USING btree (tax_id);
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles USING btree (user_id);
CREATE INDEX IF NOT EXISTS profiles_availability_idx ON public.profiles USING btree (is_available, role);
CREATE INDEX IF NOT EXISTS profiles_location_gist ON public.profiles USING gist (location);
CREATE INDEX IF NOT EXISTS idx_promo_banners_active_placement ON public.promo_banners USING btree (is_active, placement_location, order_index);
CREATE INDEX IF NOT EXISTS record_addenda_record_id_idx ON public.record_addenda USING btree (record_id);
CREATE INDEX IF NOT EXISTS idx_shipping_addresses_owner ON public.shipping_addresses USING btree (owner_id);
CREATE INDEX IF NOT EXISTS idx_support_requests_status ON public.support_requests USING btree (status);
CREATE INDEX IF NOT EXISTS idx_support_requests_user_id ON public.support_requests USING btree (user_id);
CREATE INDEX IF NOT EXISTS idx_telehealth_sessions_appointment_id ON public.telehealth_sessions USING btree (appointment_id);
CREATE INDEX IF NOT EXISTS idx_telehealth_sessions_booking_id ON public.telehealth_sessions USING btree (booking_id);
CREATE INDEX IF NOT EXISTS idx_telehealth_sessions_status ON public.telehealth_sessions USING btree (session_status);
CREATE INDEX IF NOT EXISTS transcription_token_grants_appointment_minted_idx ON public.transcription_token_grants USING btree (appointment_id, minted_at);
CREATE INDEX IF NOT EXISTS vet_live_locations_gist ON public.vet_live_locations USING gist (live_location);
CREATE INDEX IF NOT EXISTS idx_prescription_scans_rx_id ON public.prescription_scans (prescription_id);
CREATE INDEX IF NOT EXISTS idx_user_ai_usage_user_created ON public.user_ai_usage (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_tips_cms_status_published ON public.health_tips_cms (status, published_at DESC);

-- 7. Views
CREATE OR REPLACE VIEW public.appointments_compat_view WITH (security_invoker=true) AS
 SELECT b.id,
    b.pet_id,
    b.owner_id,
    b.vet_id,
    b.booking_date AS appointment_date,
    b.booking_time AS appointment_time,
    b.duration_minutes AS duration,
    COALESCE(c.reason, 'Consulta general'::text) AS reason,
    b.status,
    c.notes,
    b.cancellation_reason,
    b.created_at,
    b.updated_at,
    b.booking_type AS appointment_type,
    b.modality,
    b.is_virtual,
    COALESCE(ts.vet_joined, false) AS vet_joined,
    COALESCE(ts.owner_joined, false) AS owner_joined
   FROM bookings b
     LEFT JOIN consultations c ON c.booking_id = b.id
     LEFT JOIN telehealth_sessions ts ON ts.booking_id = b.id OR ts.appointment_id = b.id;

CREATE OR REPLACE VIEW public.kb_published_articles WITH (security_invoker=false) AS
 SELECT a.id AS article_id,
    a.slug AS article_slug,
    a.title AS article_title,
    a.category_id,
    c.slug AS category_slug,
    c.name AS category_name,
    a.published_at,
    a.updated_at,
    v.id AS version_id,
    v.version,
    v.title AS version_title,
    v.summary,
    v.content,
    v.source_url,
    v.lang
   FROM kb.articles a
     JOIN kb.article_versions v ON v.id = a.current_version_id
     LEFT JOIN kb.categories c ON c.id = a.category_id
  WHERE a.status = 'published'::text AND a.deleted_at IS NULL;

-- 8. Functions & RPCs
CREATE OR REPLACE FUNCTION kb.is_superadmin()
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_is_superadmin boolean;
begin
  select exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role = 'superadmin'
  )
  into v_is_superadmin;

  return coalesce(v_is_superadmin, false);
end;
$function$;

CREATE OR REPLACE FUNCTION kb.tg_guard_article_version_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if tg_op = 'DELETE' then
    raise exception 'Las versiones de artículos no se pueden eliminar'
      using errcode = 'restrict_violation';
  end if;

  if old.status = 'draft' then
    return new;
  end if;

  if old.status = 'published'
     and new.status = 'retired'
     and new.id = old.id
     and new.article_id = old.article_id
     and new.version = old.version
     and new.title = old.title
     and new.content = old.content then
    return new;
  end if;

  raise exception 'La versión % ya está cerrada y no se puede modificar', old.id
    using errcode = 'restrict_violation';
end;
$function$;

CREATE OR REPLACE FUNCTION kb.tg_prevent_modification()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  raise exception 'La tabla %.% es inmutable/append-only: % no permitido',
    tg_table_schema, tg_table_name, tg_op
    using errcode = 'restrict_violation';
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION kb.tg_set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at := now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.accept_invite_tx(p_user_id uuid, p_token text, p_full_name text, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_invitation RECORD;
  v_profile_id UUID;
  v_pet_ids    UUID[];
  v_pet_id     UUID;
BEGIN
  -- FIX 1: Removido el chequeo de auth.uid(). Ver comentario del archivo.

  -- 1. Bloquear y validar token (FOR UPDATE = locking pesimista contra race conditions)
  SELECT * INTO v_invitation
  FROM public.invitations
  WHERE token = p_token
    AND used_at IS NULL
    AND expires_at > NOW()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVITATION_INVALID_OR_USED';
  END IF;

  -- 2. Upsert del perfil con el rol de la invitación
  --    No sobreescribir roles privilegiados si el perfil ya existía (e.g. trigger handle_new_user)
  INSERT INTO public.profiles (user_id, email, full_name, role)
  VALUES (p_user_id, p_email, p_full_name, v_invitation.role)
  ON CONFLICT (user_id) DO UPDATE SET
    role = CASE
      WHEN profiles.role IN ('veterinarian', 'vet_admin') THEN profiles.role
      ELSE v_invitation.role
    END,
    full_name = p_full_name,
    email     = p_email
  RETURNING id INTO v_profile_id;

  -- 3. Relaciones de equipo veterinario (si aplica)
  IF v_invitation.role = 'veterinarian' AND v_invitation.vet_id IS NOT NULL THEN
    INSERT INTO public.vet_team_member (owner_vet_id, member_vet_id)
    VALUES (v_invitation.vet_id, v_profile_id)
    ON CONFLICT (owner_vet_id, member_vet_id) DO NOTHING;
  END IF;

  -- FIX 2: Normalizar pet_id (singular, legacy) → pet_ids (array actual)
  -- Espeja la lógica del endpoint /api/auth/link-invite/route.ts (líneas 39-44).
  v_pet_ids := COALESCE(v_invitation.pet_ids, '{}');
  IF array_length(v_pet_ids, 1) IS NULL AND v_invitation.pet_id IS NOT NULL THEN
    v_pet_ids := ARRAY[v_invitation.pet_id];
  END IF;

  -- 4. Asignación de mascotas al nuevo tutor (si aplica)
  IF COALESCE(array_length(v_pet_ids, 1), 0) > 0 AND v_invitation.role = 'pet_owner' THEN
    UPDATE public.pets
    SET owner_id = v_profile_id
    WHERE id = ANY(v_pet_ids);
  END IF;

  -- 5. Consumir la invitación (marcar como usada)
  UPDATE public.invitations
  SET used_at = NOW()
  WHERE token = p_token;

  RETURN jsonb_build_object(
    'success',    true,
    'profile_id', v_profile_id,
    'role',       v_invitation.role
  );

EXCEPTION
  WHEN OTHERS THEN
    -- PL/pgSQL revierte la transacción automáticamente.
    -- Relanzamos para que el API route capture el error y borre el usuario huérfano.
    RAISE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.approve_access_request(p_request_id uuid, p_pet_ids uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tutor_profile_id UUID;
  v_request RECORD;
  v_pet_id UUID;
BEGIN
  -- Obtener el ID de perfil del tutor actual basándose en su ID de autenticación
  SELECT id INTO v_tutor_profile_id FROM public.profiles WHERE user_id = auth.uid();
  IF v_tutor_profile_id IS NULL THEN
    RAISE EXCEPTION 'Perfil de tutor no encontrado';
  END IF;

  -- Obtener y bloquear la solicitud pendiente
  SELECT * INTO v_request 
  FROM public.access_requests 
  WHERE id = p_request_id AND tutor_id = v_tutor_profile_id AND status = 'pending'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Solicitud no encontrada o ya procesada';
  END IF;

  -- Vincular cada mascota elegida a la clínica de la solicitud
  FOREACH v_pet_id IN ARRAY p_pet_ids LOOP
    -- Validar que la mascota pertenece al tutor
    IF NOT EXISTS (SELECT 1 FROM public.pets WHERE id = v_pet_id AND owner_id = v_tutor_profile_id) THEN
      RAISE EXCEPTION 'La mascota % no pertenece al tutor', v_pet_id;
    END IF;

    -- Insertar en la tabla puente pet_clinics (con is_primary = FALSE por defecto)
    INSERT INTO public.pet_clinics (pet_id, clinic_id, is_primary)
    VALUES (v_pet_id, v_request.clinic_id, FALSE)
    ON CONFLICT (pet_id, clinic_id) DO NOTHING;
  END LOOP;

  -- Marcar la solicitud como aprobada
  UPDATE public.access_requests
  SET status = 'approved', updated_at = NOW()
  WHERE id = p_request_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.bump_conversation_last_message()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  UPDATE conversations
  SET last_message_at = NEW.created_at
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_pet_file_access(bucket_id text, object_name text, auth_uid uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'storage', 'pg_temp'
AS $function$
DECLARE
  v_role text;
  v_pet_id uuid;
  v_profile_id uuid;
BEGIN
  -- 1. Obtener el rol del usuario autenticado
  v_role := COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '');

  -- Superadmin tiene acceso ilimitado
  IF v_role = 'superadmin' THEN
    RETURN true;
  END IF;

  -- 2. Obtener el ID de la mascota (pet_id) según la estructura del bucket
  IF bucket_id = 'pet-files' THEN
    -- En 'pet-files', los archivos se suben a:
    -- 'avatars/photo-[petId].[ext]' o 'covers/cover-[petId].[ext]'
    -- Extraemos el UUID del nombre del archivo (último segmento de la ruta)
    BEGIN
      v_pet_id := substring(storage.filename(object_name) from '^(?:photo|cover)-([a-f0-9-]{36})')::uuid;
    EXCEPTION WHEN OTHERS THEN
      RETURN false; -- Nombre de archivo inválido o sin UUID
    END;
  ELSE
    -- En 'pet-documents' u otros buckets privados, la ruta es:
    -- 'owner-[profileId]/[petId]/...' o 'vet-[profileId]/[petId]/...'
    BEGIN
      -- Intentar formato legacy con clinic_id o prefix en el primer segmento
      v_pet_id := (storage.foldername(object_name))[2]::UUID;
    EXCEPTION WHEN OTHERS THEN
      BEGIN
        -- Intentar formato alternativo
        v_pet_id := (storage.foldername(object_name))[1]::UUID;
      EXCEPTION WHEN OTHERS THEN
        RETURN false; -- Ruta no parseable
      END;
    END;
  END IF;

  -- 3. Validar permisos del Veterinario (accede si la mascota está asignada o tiene cita activa)
  IF v_role IN ('vet_admin', 'veterinarian') THEN
    SELECT id INTO v_profile_id FROM public.profiles WHERE user_id = auth_uid;
    RETURN EXISTS (
      SELECT 1 FROM public.pets p
      WHERE p.id = v_pet_id
        AND (
          p.assigned_vet_id = v_profile_id
          OR EXISTS (
            SELECT 1 FROM public.appointments a
            WHERE a.pet_id = p.id AND a.vet_id = v_profile_id
          )
        )
    );
  END IF;

  -- 4. Validar permisos del Tutor/Owner (accede únicamente a sus propias mascotas)
  IF v_role = 'pet_owner' THEN
    SELECT id INTO v_profile_id FROM public.profiles WHERE user_id = auth_uid;
    RETURN EXISTS (
      SELECT 1 FROM public.pets p
      WHERE p.id = v_pet_id AND p.owner_id = v_profile_id
    );
  END IF;

  RETURN false;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_pet_ownership(p_pet_id uuid, p_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.pets
        WHERE pets.id = p_pet_id
          AND (
              pets.owner_id = p_user_id
              OR pets.owner_id IN (
                  SELECT profiles.id
                  FROM public.profiles
                  WHERE profiles.user_id = p_user_id
              )
          )
    );
$function$;

CREATE OR REPLACE FUNCTION public.check_user_email_verified(p_email text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_verified BOOLEAN;
BEGIN
  SELECT (email_confirmed_at IS NOT NULL) INTO v_verified
  FROM auth.users
  WHERE email = p_email
  LIMIT 1;
  RETURN COALESCE(v_verified, FALSE);
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_vet_pet_relation(target_pet_id uuid, target_vet_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.pets p
    JOIN public.profiles v ON v.user_id = target_vet_id
    WHERE p.id = target_pet_id
      AND (
        p.assigned_vet_id = v.id
        OR EXISTS (
          SELECT 1 FROM public.appointments a
          WHERE a.pet_id = p.id AND a.vet_id = v.id
        )
      )
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.close_appointment_transaction(p_appointment_id uuid, p_vet_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_appt RECORD;
    v_existing_invoice_id UUID;
    v_invoice_id UUID;
    v_subtotal NUMERIC(10,2);
    v_tax_amount NUMERIC(10,2);
    v_total NUMERIC(10,2);
    v_subtotal_cents INTEGER;
BEGIN
    -- 1. Fase de Bloqueo y Verificación Atómica (Sin clinic_id)
    SELECT id, status, owner_id, vet_id
    INTO v_appt
    FROM public.appointments
    WHERE id = p_appointment_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'APPT_NOT_FOUND' USING ERRCODE = 'P0002'; -- SQLSTATE P0002
    END IF;

    -- 1b. Validar que el veterinario autenticado sea el asignado (Anti-IDOR)
    IF v_appt.vet_id <> p_vet_id THEN
        RAISE EXCEPTION 'No eres el veterinario asignado a esta cita' USING ERRCODE = '42501';
    END IF;

    -- 2. Idempotencia: Si ya existe una factura para esta cita, recuperarla
    SELECT id INTO v_existing_invoice_id
    FROM public.invoices
    WHERE appointment_id = p_appointment_id
    LIMIT 1;

    IF v_appt.status = 'completed' THEN
        RETURN jsonb_build_object(
            'ok', true,
            'appointmentId', p_appointment_id,
            'invoiceId', v_existing_invoice_id,
            'alreadyCompleted', true
        );
    END IF;

    IF v_appt.status = 'cancelled' THEN
        RAISE EXCEPTION 'APPT_ALREADY_PROCESSED' USING ERRCODE = 'AP002';
    END IF;

    IF v_appt.status NOT IN ('confirmed', 'pending') THEN
        RAISE EXCEPTION 'La cita no se puede completar en su estado actual' USING ERRCODE = 'P0004';
    END IF;

    -- 3. Mutación de Estado de la Cita a 'completed'
    UPDATE public.appointments
    SET status = 'completed',
        updated_at = NOW()
    WHERE id = p_appointment_id;

    -- 4. Mutación de Telemetría: Cerrar call_sessions y telehealth_sessions activas
    UPDATE public.call_sessions
    SET status = 'ended',
        ended_at = NOW(),
        ended_by_role = 'vet'
    WHERE appointment_id = p_appointment_id
      AND status IN ('ringing', 'active');

    UPDATE public.telehealth_sessions
    SET session_status = 'ended',
        updated_at = NOW()
    WHERE appointment_id = p_appointment_id
      AND session_status IN ('waiting_participants', 'in_progress');

    -- 5. Calcular totales en centavos para precisión monetaria
    SELECT COALESCE(SUM(ROUND(price_snapshot * 100)), 0)
    INTO v_subtotal_cents
    FROM public.appointment_services
    WHERE appointment_id = p_appointment_id;

    v_subtotal := v_subtotal_cents::NUMERIC / 100;
    v_tax_amount := 0.00;
    v_total := v_subtotal;

    -- 6. Crear o vincular borrador de factura si no existía previamente
    IF v_existing_invoice_id IS NOT NULL THEN
        v_invoice_id := v_existing_invoice_id;
    ELSE
        INSERT INTO public.invoices (
            appointment_id,
            vet_id,
            invoice_number,
            status,
            subtotal,
            tax_amount,
            total,
            created_at,
            updated_at
        ) VALUES (
            p_appointment_id,
            p_vet_id,
            NULL,
            'pending',
            v_subtotal,
            v_tax_amount,
            v_total,
            NOW(),
            NOW()
        ) RETURNING id INTO v_invoice_id;

        -- 7. Copiar ítems de servicios a la factura
        INSERT INTO public.invoice_items (
            invoice_id,
            service_name,
            unit_price,
            quantity,
            total_price,
            item_type,
            created_at
        )
        SELECT 
            v_invoice_id,
            COALESCE(ms.name, 'Servicio veterinario'),
            aps.price_snapshot,
            1,
            aps.price_snapshot,
            'service'::public.invoice_item_type,
            NOW()
        FROM public.appointment_services aps
        LEFT JOIN public.medical_services ms ON aps.service_id = ms.id
        WHERE aps.appointment_id = p_appointment_id;
    END IF;

    RETURN jsonb_build_object(
        'ok', true,
        'appointmentId', p_appointment_id,
        'invoiceId', v_invoice_id
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_appointment_with_services(p_pet_id uuid, p_vet_id uuid, p_owner_id uuid, p_appointment_date date, p_appointment_time time without time zone, p_reason text, p_appointment_type text, p_modality text, p_is_virtual boolean, p_duration integer, p_services jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_appt_id UUID;
    v_appointment_date DATE := p_appointment_date;
    v_appointment_time TIME := p_appointment_time;
BEGIN
    PERFORM id FROM public.profiles WHERE id = p_vet_id FOR UPDATE;

    IF p_appointment_type = 'inmediata' THEN
        v_appointment_date := (timezone('Europe/Madrid', NOW()))::date;
        v_appointment_time := (timezone('Europe/Madrid', NOW()))::time;
    END IF;

    IF p_appointment_type <> 'inmediata' AND timezone('Europe/Madrid', v_appointment_date + v_appointment_time) < (NOW() - INTERVAL '5 minutes') THEN
        RAISE EXCEPTION 'No se pueden programar citas en el pasado';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.appointments
        WHERE vet_id = p_vet_id
          AND appointment_date = v_appointment_date
          AND status IN ('pending', 'confirmed')
          AND (v_appointment_date + v_appointment_time) < (appointment_date + appointment_time + (COALESCE(duration, 30) || ' minutes')::INTERVAL)
          AND (v_appointment_date + v_appointment_time + (p_duration || ' minutes')::INTERVAL) > (appointment_date + appointment_time)
    ) THEN
        RAISE EXCEPTION 'El horario seleccionado ya está reservado o coincide con otra cita de este veterinario';
    END IF;

    -- Insertar sin clinic_id ya que fue removido de la tabla appointments
    INSERT INTO public.appointments (
        pet_id,
        owner_id,
        vet_id,
        appointment_date,
        appointment_time,
        reason,
        appointment_type,
        modality,
        is_virtual,
        duration,
        status
    ) VALUES (
        p_pet_id,
        p_owner_id,
        p_vet_id,
        v_appointment_date,
        v_appointment_time,
        p_reason,
        p_appointment_type,
        p_modality,
        p_is_virtual,
        p_duration,
        'pending'
    ) RETURNING id INTO v_appt_id;

    IF p_services IS NOT NULL AND jsonb_typeof(p_services) = 'array' THEN
        INSERT INTO public.appointment_services (appointment_id, service_id, price_snapshot)
        SELECT v_appt_id, service_id, price_snapshot
        FROM jsonb_to_recordset(p_services) AS x(service_id UUID, price_snapshot NUMERIC);
    END IF;

    RETURN v_appt_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_store_order_transaction(p_owner_id uuid, p_payment_method text, p_shipping_address text, p_total_amount numeric, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_order_id UUID;
  v_item JSONB;
  v_product_id UUID;
  v_quantity INT;
  v_item_type TEXT;
  v_current_stock INT;
  v_product_name TEXT;
BEGIN
  -- 1. Salvaguarda Anti-BOLA / IDOR: Si se ejecuta con rol authenticated, validar que pertenezca al usuario de sesión
  IF auth.role() = 'authenticated' AND p_owner_id NOT IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'No autorizado para crear pedidos a nombre de otro perfil (Violación Anti-BOLA).';
  END IF;

  -- 2. Validar inventario para productos físicos en orden determinístico (previene deadlocks 40P01)
  FOR v_item IN 
    SELECT value FROM jsonb_array_elements(p_items)
    ORDER BY (value->>'product_id')::UUID ASC
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_quantity := (v_item->>'quantity')::INT;
    v_item_type := COALESCE(v_item->>'item_type', 'product');

    IF v_item_type = 'product' THEN
      SELECT name, COALESCE(stock_quantity, 0) INTO v_product_name, v_current_stock
      FROM public.products
      WHERE id = v_product_id FOR UPDATE;

      IF v_current_stock < v_quantity THEN
        RAISE EXCEPTION 'Stock insuficiente para "%": solicitado %, disponible %', 
          v_product_name, v_quantity, v_current_stock;
      END IF;
    END IF;
  END LOOP;

  -- 3. Insertar la cabecera de la orden con estado 'paid' (compra en línea confirmada)
  INSERT INTO public.orders (
    owner_id,
    status,
    total_amount,
    payment_method,
    shipping_address
  ) VALUES (
    p_owner_id,
    'paid',
    p_total_amount,
    p_payment_method,
    p_shipping_address
  ) RETURNING id INTO v_order_id;

  -- 4. Insertar ítems y decrementar stock de productos físicos en orden determinístico
  FOR v_item IN 
    SELECT value FROM jsonb_array_elements(p_items)
    ORDER BY (value->>'product_id')::UUID ASC
  LOOP
    v_product_id := (v_item->>'product_id')::UUID;
    v_quantity := (v_item->>'quantity')::INT;
    v_item_type := COALESCE(v_item->>'item_type', 'product');

    INSERT INTO public.order_items (
      order_id,
      product_id,
      quantity,
      unit_price,
      item_type
    ) VALUES (
      v_order_id,
      v_product_id,
      v_quantity,
      (v_item->>'unit_price')::NUMERIC(10,2),
      v_item_type
    );

    -- Decremento atómico de stock para productos físicos
    IF v_item_type = 'product' THEN
      UPDATE public.products
      SET stock_quantity = stock_quantity - v_quantity
      WHERE id = v_product_id;
    END IF;
  END LOOP;

  RETURN v_order_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.decrement_product_stock(p_product_id uuid, p_quantity integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.store_products
  SET stock_quantity = GREATEST(0, stock_quantity - p_quantity),
      updated_at = now()
  WHERE id = p_product_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_user_account()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Acceso no autenticado';
    END IF;

    DELETE FROM auth.users WHERE id = auth.uid();
END;
$function$;

CREATE OR REPLACE FUNCTION public.enforce_pet_creation_tier_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_tier text;
  v_valid_until timestamptz;
  v_count int;
  v_is_premium boolean := false;
BEGIN
  -- Permitir siembra inicial (seed.sql / migraciones directas como postgres sin JWT)
  IF current_user = 'postgres' AND auth.role() IS NULL THEN
    RETURN NEW;
  END IF;

  -- Consultar el nivel de suscripcion actual del tutor soportando tanto profiles.id como profiles.user_id
  SELECT subscription_tier, subscription_valid_until
  INTO v_tier, v_valid_until
  FROM public.profiles
  WHERE id = NEW.owner_id OR user_id = NEW.owner_id
  LIMIT 1;

  -- Si el tier es premium y valid_until es null (vida/recurrent) o mayor a now(), esta activa
  IF v_tier = 'premium' AND (v_valid_until IS NULL OR v_valid_until > now()) THEN
    v_is_premium := true;
  END IF;

  IF NOT v_is_premium THEN
    SELECT count(*) INTO v_count
    FROM public.pets
    WHERE (owner_id = NEW.owner_id OR owner_id IN (SELECT id FROM public.profiles WHERE user_id = NEW.owner_id))
      AND is_active = true;

    IF v_count >= 1 THEN
      RAISE EXCEPTION 'SUBSCRIPTION_TIER_LIMIT_EXCEEDED: El plan gratuito o con suscripcion vencida admite unicamente 1 mascota registrada. Actualice a Premium para registrar multiples mascotas.'
        USING errcode = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.filter_disabled_notifications()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  -- 1. Si el destinatario tiene las notificaciones desactivadas, cancelamos la inserción silenciosamente
  IF EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = NEW.recipient_id AND notifications_enabled = false
  ) THEN
    RETURN NULL;
  END IF;

  -- 2. Quitar emojis/emoticones de los títulos y mensajes
  -- Rango general de Emojis, Dingbats y Emoticonos comunes
  NEW.title := regexp_replace(NEW.title, '[📅⚡✅❌📞📹🥗✨💡🚫🚨🐾🐶🐱🩺🏥💉🧬💊🎈🎁🎉📣🔔🔘💬📞📹👥👤👫👭👬🧑‍⚕️🏥🩺🎒👑👒🎒👞👟🥾🥿👠👡👢🦊🐰🐻🐼🐨🐯🦁🐮🐷🦊🦝🐺🐗🐴🦓🦒🐘🦛🦏🐫🐪🦒🦘🐒🐔🐧🐦🐤🐣🐥🦆🦅🦉🦇🐺🦊🦝🐱🦁🐯🦓🦌🐮🐷🐗🐏🐑🐐🐪🐫🦙🦒🦛🦏🐭🐹🐰🐿️🦫🦡🐨🐼🐾🐠🐟🐡🦈🐙🐚🦖🦕🐋🐬🐊🦎🐍🐢🐆🐅🐴🦄🦁🐯🐱🐶]', '', 'g');
  NEW.body  := regexp_replace(NEW.body, '[📅⚡✅❌📞📹🥗✨💡🚫🚨🐾🐶🐱🩺🏥💉🧬💊🎈🎁🎉📣🔔🔘💬📞📹👥👤👫👭👬🧑‍⚕️🏥🩺🎒👑👒🎒👞👟🥾🥿👠👡👢🦊🐰🐻🐼🐨🐯🦁🐮🐷🦊🦝🐺🐗🐴🦓🦒🐘🦛🦏🐫🐪🦒🦘🐒🐔🐧🐦🐤🐣🐥🦆🦅🦉🦇🐺🦊🦝🐱🦁🐯🦓🦌🐮🐷🐗🐏🐑🐐🐪🐫🦙🦒🦛🦏🐭🐹🐰🐿️🦫🦡🐨🐼🐾🐠🐟🐡🦈🐙🐚🦖🦕🐋🐬🐊🦎🐍🐢🐆🐅🐴🦄🦁🐯🐱🐶]', '', 'g');

  -- 3. Limpiar espacios dobles sobrantes que puedan haber quedado
  NEW.title := regexp_replace(NEW.title, '\s+', ' ', 'g');
  NEW.body  := regexp_replace(NEW.body, '\s+', ' ', 'g');

  -- 4. Trim de espacios en los extremos
  NEW.title := trim(NEW.title);
  NEW.body  := trim(NEW.body);

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_owner_vet_network(owner_prof_id uuid)
 RETURNS TABLE(pet_id uuid, pet_name text, pet_species text, pet_photo_url text, vet_profile_id uuid, vet_name text, vet_avatar_url text, clinic_id uuid, clinic_name text, clinic_slug text, completed_appointments_count bigint, average_rating double precision)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    p.id AS pet_id,
    p.name AS pet_name,
    p.species::text AS pet_species,
    p.photo_url AS pet_photo_url,
    v.id AS vet_profile_id,
    v.full_name AS vet_name,
    v.avatar_url AS vet_avatar_url,
    NULL::uuid AS clinic_id,
    'Red Petfhans'::text AS clinic_name,
    'red-petfhans'::text AS clinic_slug,
    COALESCE(appt_stats.completed_count, 0::bigint) AS completed_appointments_count,
    COALESCE(appt_stats.avg_rating, 0.0::double precision) AS average_rating
  FROM public.pets p
  -- Join veterinarian: either the assigned/primary vet, or any vet they had appointments with
  LEFT JOIN public.profiles v ON (
    v.id = p.assigned_vet_id
    OR EXISTS (
      SELECT 1 FROM public.appointments a
      WHERE a.pet_id = p.id AND a.vet_id = v.id
    )
  )
  -- Stats for completed appointments and reviews
  LEFT JOIN LATERAL (
    SELECT
      COUNT(a.id)::bigint AS completed_count,
      AVG(r.rating)::double precision AS avg_rating
    FROM public.appointments a
    LEFT JOIN public.appointment_ratings r ON r.appointment_id = a.id AND r.rated_by = 'owner'
    WHERE a.owner_id = p.owner_id
      AND a.vet_id = v.id
      AND a.status = 'completed'
  ) appt_stats ON TRUE
  WHERE p.owner_id = owner_prof_id
    AND p.is_active = TRUE
  ORDER BY p.name, v.full_name;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_profile_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT id FROM public.profiles WHERE user_id = auth.uid()
$function$;

CREATE OR REPLACE FUNCTION public.get_user_role()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  SELECT COALESCE(auth.jwt() -> 'app_metadata' ->> 'role', '')
$function$;

CREATE OR REPLACE FUNCTION public.guard_pets_owner_id()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
   -- Postgres superuser, service-role connections, y superadmin omiten la guarda.
   IF current_user = 'postgres' OR auth.role() = 'service_role' OR public.get_user_role() = 'superadmin' THEN
     RETURN new;
   END IF;

   -- Los tutores pueden registrar sus propias mascotas directamente
   IF tg_op = 'INSERT' THEN
     IF new.owner_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM public.profiles
       WHERE (id = new.owner_id OR user_id = new.owner_id)
         AND (user_id = auth.uid() OR id = auth.uid())
     ) THEN
       RETURN new;
     END IF;

     IF new.owner_id IS NOT NULL THEN
       RAISE EXCEPTION 'owner_id must be null for vet-created pets; link the owner via an accepted invitation';
     END IF;
   ELSIF tg_op = 'UPDATE' THEN
     IF new.owner_id IS DISTINCT FROM old.owner_id THEN
       RAISE EXCEPTION 'owner_id cannot be changed by a direct write; use the invitation/consent flow';
     END IF;
   END IF;

   RETURN new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_clinical_documents_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
    new.updated_at = now();
    return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_independent_vet_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.role IN ('veterinarian', 'vet_admin') THEN
    -- UPSERT en independent_vet (singular)
    INSERT INTO public.independent_vet (id, user_id, full_name, avatar_url, email, phone, location)
    VALUES (
      NEW.id,
      NEW.user_id,
      NEW.full_name,
      NEW.avatar_url,
      NEW.email,
      NEW.phone,
      NEW.location
    )
    ON CONFLICT (id) DO UPDATE SET
      user_id    = EXCLUDED.user_id,
      full_name  = EXCLUDED.full_name,
      avatar_url = EXCLUDED.avatar_url,
      email      = EXCLUDED.email,
      phone      = EXCLUDED.phone,
      location   = EXCLUDED.location,
      updated_at = NOW();
  ELSE
    -- Degradación del rol o cambio incompatible:
    -- eliminar de independent_vet (singular) y de vet_team_member
    DELETE FROM public.independent_vet WHERE id = NEW.id;
    DELETE FROM public.vet_team_member
      WHERE owner_vet_id = NEW.id OR member_vet_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
BEGIN
    INSERT INTO public.profiles (id, user_id, full_name, email, role)
    VALUES (
        new.id,
        new.id,
        COALESCE(new.raw_user_meta_data->>'full_name', 'Tutor VetPlatform'),
        new.email,
        'pet_owner'
    )
    ON CONFLICT (id) DO UPDATE SET
        user_id = EXCLUDED.user_id,
        email = EXCLUDED.email;
    RETURN new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_banner_metric(p_banner_id text, p_metric_type text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF p_metric_type = 'view' THEN
    UPDATE public.promo_banners
    SET views_count = views_count + 1,
        updated_at = timezone('utc'::text, now())
    WHERE id = p_banner_id;
    RETURN FOUND;
  ELSIF p_metric_type = 'click' THEN
    UPDATE public.promo_banners
    SET clicks_count = clicks_count + 1,
        updated_at = timezone('utc'::text, now())
    WHERE id = p_banner_id;
    RETURN FOUND;
  ELSE
    RETURN FALSE;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_product_views(prod_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  user_prof_id UUID;
BEGIN
  -- Obtener el ID del perfil del usuario actual (SECURITY DEFINER)
  user_prof_id := get_user_profile_id();
  
  -- Solo registrar si el usuario está autenticado y no ha visto el producto antes
  IF user_prof_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.product_views_log 
      WHERE product_id = prod_id AND profile_id = user_prof_id
    ) THEN
      -- Registrar visita única
      INSERT INTO public.product_views_log (product_id, profile_id)
      VALUES (prod_id, user_prof_id);
      
      -- Incrementar el contador atómico
      UPDATE public.products
      SET views_count = views_count + 1
      WHERE id = prod_id;
    END IF;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.kb_admin_publish_article(p_article_id uuid, p_version_id uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_result jsonb;
begin
  if not exists (
    select 1
    from public.profiles p
    where p.user_id = p_actor
      and p.role = 'superadmin'
  ) then
    raise exception 'No autorizado: se requiere rol superadmin'
      using errcode = 'insufficient_privilege';
  end if;

  -- La versión debe pertenecer al artículo indicado.
  if not exists (
    select 1 from kb.article_versions v
    where v.id = p_version_id
      and v.article_id = p_article_id
      and v.status = 'draft'
  ) then
    raise exception 'La versión % no pertenece al artículo %', p_version_id, p_article_id
      using errcode = 'foreign_key_violation';
  end if;

  update kb.article_versions
     set status = 'retired',
         updated_at = now()
   where article_id = p_article_id
     and status = 'published'
     and id <> p_version_id;

  update kb.article_versions
     set status = 'published',
         published_at = now(),
         updated_at = now()
   where id = p_version_id;

  update kb.articles a
     set current_version_id = p_version_id,
         status             = 'published',
         published_at       = now(),
         updated_by         = p_actor,
         updated_at         = now()
   where a.id = p_article_id
     and a.deleted_at is null
  returning jsonb_build_object(
    'article_id',   a.id,
    'slug',         a.slug,
    'status',       a.status,
    'version_id',   a.current_version_id,
    'published_at', a.published_at
  ) into v_result;

  if v_result is null then
    raise exception 'Artículo % inexistente o eliminado', p_article_id
      using errcode = 'no_data_found';
  end if;

  insert into kb.audit_log (actor_id, action, entity_type, entity_id, new_data)
  values (p_actor, 'publish', 'article', p_article_id, v_result);

  return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.kb_admin_retire_article(p_article_id uuid, p_actor uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_result jsonb;
begin
  if not exists (
    select 1
    from public.profiles p
    where p.user_id = p_actor
      and p.role = 'superadmin'
  ) then
    raise exception 'No autorizado: se requiere rol superadmin'
      using errcode = 'insufficient_privilege';
  end if;

  update kb.article_versions
     set status = 'retired',
         updated_at = now()
   where article_id = p_article_id
     and status = 'published';

  update kb.articles a
     set status = 'retired',
         current_version_id = null,
         updated_by = p_actor,
         updated_at = now()
   where a.id = p_article_id
     and a.deleted_at is null
  returning jsonb_build_object(
    'article_id', a.id,
    'slug', a.slug,
    'status', a.status
  ) into v_result;

  if v_result is null then
    raise exception 'Artículo % inexistente o eliminado', p_article_id
      using errcode = 'no_data_found';
  end if;

  insert into kb.audit_log (actor_id, action, entity_type, entity_id, new_data)
  values (p_actor, 'retire', 'article', p_article_id, v_result);

  return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.kb_search(p_query_text text DEFAULT NULL::text, p_query_embedding text DEFAULT NULL::text, p_match_count integer DEFAULT 10, p_category_id uuid DEFAULT NULL::uuid, p_full_text_weight double precision DEFAULT 1.0, p_semantic_weight double precision DEFAULT 1.0, p_rrf_k integer DEFAULT 50)
 RETURNS TABLE(chunk_id uuid, article_id uuid, article_slug text, article_title text, source_url text, category_id uuid, version_id uuid, chunk_index integer, content text, semantic_rank integer, lexical_rank integer, similarity double precision, score double precision)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  with params as (
    select
      greatest(coalesce(p_match_count, 10), 1) as match_count,
      case
        when p_query_embedding is null or length(btrim(p_query_embedding)) = 0
          then null
        else p_query_embedding::extensions.vector(1536)
      end as emb,
      case
        when p_query_text is null or length(btrim(p_query_text)) = 0
          then null
        else websearch_to_tsquery('spanish', kb.immutable_unaccent(p_query_text))
      end as tsq
  ),
  base as (
    select
      c.id,
      c.article_id,
      c.article_version_id,
      c.chunk_index,
      c.content,
      c.embedding,
      c.tsv,
      a.slug        as article_slug,
      a.title       as article_title,
      a.category_id,
      v.source_url
    from kb.chunks c
    join kb.articles a on a.id = c.article_id
    join kb.article_versions v on v.id = c.article_version_id
    where a.status = 'published'
      and a.deleted_at is null
      and a.current_version_id = c.article_version_id
      and (p_category_id is null or a.category_id = p_category_id)
  ),
  semantic as (
    select b.id, row_number() over (order by b.embedding <=> p.emb) as rank
    from base b
    cross join params p
    where p.emb is not null
      and b.embedding is not null
    order by b.embedding <=> p.emb
    limit (select match_count from params) * 4
  ),
  lexical as (
    select b.id, row_number() over (order by ts_rank_cd(b.tsv, p.tsq) desc) as rank
    from base b
    cross join params p
    where p.tsq is not null
      and b.tsv @@ p.tsq
    order by ts_rank_cd(b.tsv, p.tsq) desc
    limit (select match_count from params) * 4
  ),
  fused as (
    select
      coalesce(s.id, l.id) as id,
      s.rank as semantic_rank,
      l.rank as lexical_rank,
      coalesce(p_semantic_weight  * (1.0 / (p_rrf_k + s.rank)), 0.0)
        + coalesce(p_full_text_weight * (1.0 / (p_rrf_k + l.rank)), 0.0) as score
    from semantic s
    full outer join lexical l on l.id = s.id
  )
  select
    b.id                     as chunk_id,
    b.article_id,
    b.article_slug,
    b.article_title,
    b.source_url,
    b.category_id,
    b.article_version_id     as version_id,
    b.chunk_index,
    b.content,
    f.semantic_rank::integer,
    f.lexical_rank::integer,
    case
      when p.emb is null or b.embedding is null then null
      else 1 - (b.embedding <=> p.emb)
    end::double precision as similarity,
    f.score
  from fused f
  join base b on b.id = f.id
  cross join params p
  order by f.score desc
  limit (select match_count from params);
$function$;

CREATE OR REPLACE FUNCTION public.maintenance_purge_stale_data()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'kb', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_start_time        TIMESTAMPTZ := clock_timestamp();
  v_end_time          TIMESTAMPTZ;
  v_duration_ms       INTEGER;
  v_call_sessions     INTEGER := 0;
  v_auth_attempts     INTEGER := 0;
  v_token_grants      INTEGER := 0;
  v_call_notifs       INTEGER := 0;
  v_read_notifs       INTEGER := 0;
  v_product_views     INTEGER := 0;
  v_drafts            INTEGER := 0;
  v_kb_jobs           INTEGER := 0;
  v_result            JSONB;
BEGIN
  -- 1. Purgar sesiones de llamada terminadas/rechazadas > 30 días
  WITH deleted AS (
    DELETE FROM public.call_sessions
    WHERE status IN ('ended', 'rejected')
      AND created_at < NOW() - INTERVAL '30 days'
    RETURNING id
  )
  SELECT count(*) INTO v_call_sessions FROM deleted;

  -- 2. Purgar intentos de autenticación > 14 días
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'auth_attempts') THEN
    WITH deleted AS (
      DELETE FROM public.auth_attempts
      WHERE created_at < NOW() - INTERVAL '14 days'
      RETURNING id
    )
    SELECT count(*) INTO v_auth_attempts FROM deleted;
  END IF;

  -- 3. Purgar tokens temporales de transcripción expirados > 7 días
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'transcription_token_grants') THEN
    WITH deleted AS (
      DELETE FROM public.transcription_token_grants
      WHERE expires_at < NOW() - INTERVAL '7 days'
      RETURNING id
    )
    SELECT count(*) INTO v_token_grants FROM deleted;
  END IF;

  -- 4. Purgar notificaciones efímeras de llamadas > 7 días
  WITH deleted AS (
    DELETE FROM public.notifications
    WHERE type IN ('video_call_ringing', 'video_call_waiting', 'video_call_rejected')
      AND created_at < NOW() - INTERVAL '7 days'
    RETURNING id
  )
  SELECT count(*) INTO v_call_notifs FROM deleted;

  -- 5. Purgar notificaciones leídas > 90 días
  WITH deleted AS (
    DELETE FROM public.notifications
    WHERE is_read = true
      AND created_at < NOW() - INTERVAL '90 days'
    RETURNING id
  )
  SELECT count(*) INTO v_read_notifs FROM deleted;

  -- 6. Purgar logs de vistas de productos > 60 días
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'product_views_log') THEN
    WITH deleted AS (
      DELETE FROM public.product_views_log
      WHERE created_at < NOW() - INTERVAL '60 days'
      RETURNING id
    )
    SELECT count(*) INTO v_product_views FROM deleted;
  END IF;

  -- 7. Purgar borradores temporales de consulta > 30 días
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'consultation_drafts') THEN
    WITH deleted AS (
      DELETE FROM public.consultation_drafts
      WHERE updated_at < NOW() - INTERVAL '30 days'
      RETURNING id
    )
    SELECT count(*) INTO v_drafts FROM deleted;
  END IF;

  -- 8. Purgar jobs de ingesta de Knowledge Base finalizados > 30 días
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'kb' AND table_name = 'ingestion_jobs') THEN
    WITH deleted AS (
      DELETE FROM kb.ingestion_jobs
      WHERE status IN ('succeeded', 'canceled')
        AND created_at < NOW() - INTERVAL '30 days'
      RETURNING id
    )
    SELECT count(*) INTO v_kb_jobs FROM deleted;
  END IF;

  -- 9. Purgar logs de mantenimiento viejos > 180 días
  DELETE FROM public.maintenance_logs
  WHERE executed_at < NOW() - INTERVAL '180 days';

  v_end_time := clock_timestamp();
  v_duration_ms := EXTRACT(MILLISECONDS FROM (v_end_time - v_start_time))::INTEGER;

  v_result := jsonb_build_object(
    'call_sessions_purged', v_call_sessions,
    'auth_attempts_purged', v_auth_attempts,
    'token_grants_purged', v_token_grants,
    'call_notifications_purged', v_call_notifs,
    'read_notifications_purged', v_read_notifs,
    'product_views_purged', v_product_views,
    'consultation_drafts_purged', v_drafts,
    'kb_ingestion_jobs_purged', v_kb_jobs,
    'duration_ms', v_duration_ms,
    'executed_at', v_end_time
  );

  -- Registrar en log de mantenimiento
  INSERT INTO public.maintenance_logs (duration_ms, details, status)
  VALUES (v_duration_ms, v_result, 'success');

  RETURN v_result;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.maintenance_logs (duration_ms, details, status)
  VALUES (
    0,
    jsonb_build_object('error', SQLERRM, 'state', SQLSTATE),
    'failed'
  );
  RAISE;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_notifications_read(p_profile_id uuid, p_notification_ids uuid[] DEFAULT NULL::uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
    v_affected INT;
BEGIN
    IF p_notification_ids IS NULL OR array_length(p_notification_ids, 1) IS NULL THEN
        UPDATE public.ubii_notifications
        SET is_read = true
        WHERE profile_id = p_profile_id AND is_read = false;
        GET DIAGNOSTICS v_affected = ROW_COUNT;
    ELSE
        UPDATE public.ubii_notifications
        SET is_read = true
        WHERE profile_id = p_profile_id AND id = ANY(p_notification_ids);
        GET DIAGNOSTICS v_affected = ROW_COUNT;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'markedCount', v_affected
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.normalize_clinical_documents_owner_id()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_profile_id uuid;
BEGIN
    -- Si owner_id ya corresponde a un profiles.id valido, preservar
    IF EXISTS (SELECT 1 FROM public.profiles WHERE id = NEW.owner_id) THEN
        RETURN NEW;
    END IF;

    -- Si owner_id corresponde a auth.users (profiles.user_id), resolver profiles.id
    SELECT id INTO v_profile_id FROM public.profiles WHERE user_id = NEW.owner_id LIMIT 1;
    IF v_profile_id IS NOT NULL THEN
        NEW.owner_id := v_profile_id;
        RETURN NEW;
    END IF;

    -- Si auth.uid() esta presente en el contexto de sesion
    IF auth.uid() IS NOT NULL THEN
        SELECT id INTO v_profile_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
        IF v_profile_id IS NOT NULL THEN
            NEW.owner_id := v_profile_id;
            RETURN NEW;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_profile_billing_tampering()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
begin
  -- Si la mutacion proviene de un usuario autenticado directo via PostgREST
  if auth.role() = 'authenticated' then
    if new.subscription_tier is distinct from old.subscription_tier or
       new.subscription_valid_until is distinct from old.subscription_valid_until or
       new.revenuecat_customer_id is distinct from old.revenuecat_customer_id then
      raise exception 'Permiso denegado: las columnas de facturacion solo pueden ser modificadas por el servicio autorizado del backend.';
    end if;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.prevent_profile_unauthorized_modifications()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
    v_current_user_role text;
BEGIN
    IF auth.role() = 'authenticated' THEN
        IF TG_OP = 'INSERT' THEN
            -- Bloquear definicion arbitraria de campos de facturacion en insercion directa
            IF NEW.subscription_tier IS DISTINCT FROM 'free' OR
               NEW.subscription_valid_until IS NOT NULL OR
               NEW.revenuecat_customer_id IS NOT NULL OR
               NEW.stripe_customer_id IS NOT NULL THEN
                RAISE EXCEPTION 'Permiso denegado: las columnas de facturacion no pueden ser definidas durante la creacion directa del perfil.'
                    USING errcode = '42501';
            END IF;

            -- Bloquear asignacion de roles privilegiados o estados administrativos en alta directa
            IF NEW.role IS DISTINCT FROM 'tutor' AND NEW.role IS DISTINCT FROM 'pet_owner' THEN
                RAISE EXCEPTION 'Permiso denegado: no se permite asignar roles o estados administrativos en el registro.'
                    USING errcode = '42501';
            END IF;

            IF COALESCE(NEW.is_tester, false) IS DISTINCT FROM false OR
               COALESCE(NEW.review_status, 'pending') IS DISTINCT FROM 'pending' THEN
                RAISE EXCEPTION 'Permiso denegado: no se permite asignar estados administrativos en el registro.'
                    USING errcode = '42501';
            END IF;

            -- Bloquear definicion de kyc_status arbitrario en alta directa
            IF NEW.kyc_status IS NOT NULL AND NEW.kyc_status NOT IN ('not_submitted', 'pending_review') THEN
                RAISE EXCEPTION 'Permiso denegado: estado KYC invalido durante la creacion directa del perfil.'
                    USING errcode = '42501';
            END IF;

        ELSIF TG_OP = 'UPDATE' THEN
            SELECT role INTO v_current_user_role
            FROM public.profiles
            WHERE id = auth.uid() OR user_id = auth.uid()
            LIMIT 1;

            IF v_current_user_role IS DISTINCT FROM 'superadmin' THEN
                -- Proteccion de campos de gestion administrativa
                IF NEW.role IS DISTINCT FROM OLD.role THEN
                    RAISE EXCEPTION 'Permiso denegado: no se permite modificar el rol de usuario.'
                        USING errcode = '42501';
                END IF;

                IF NEW.is_tester IS DISTINCT FROM OLD.is_tester THEN
                    RAISE EXCEPTION 'Permiso denegado: no se permite modificar el estado de tester.'
                        USING errcode = '42501';
                END IF;

                IF NEW.review_status IS DISTINCT FROM OLD.review_status THEN
                    RAISE EXCEPTION 'Permiso denegado: no se permite modificar el estado de revision profesional.'
                        USING errcode = '42501';
                END IF;

                -- Proteccion de KYC: usuario comun solo puede transicionar a 'pending_review'
                IF NEW.kyc_status IS DISTINCT FROM OLD.kyc_status THEN
                    IF NEW.kyc_status IS DISTINCT FROM 'pending_review' THEN
                        RAISE EXCEPTION 'Permiso denegado: no se permite asignar un estado KYC distinto de pending_review.'
                            USING errcode = '42501';
                    END IF;
                END IF;

                -- Proteccion estricta de stripe_customer_id
                IF NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id THEN
                    RAISE EXCEPTION 'Permiso denegado: stripe_customer_id solo puede ser asignado por el backend autorizado.'
                        USING errcode = '42501';
                END IF;

                -- Proteccion estricta de columnas de facturacion
                IF NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier OR
                   NEW.subscription_valid_until IS DISTINCT FROM OLD.subscription_valid_until OR
                   NEW.revenuecat_customer_id IS DISTINCT FROM OLD.revenuecat_customer_id THEN
                    RAISE EXCEPTION 'Permiso denegado: las columnas de facturacion solo pueden ser modificadas por el backend autorizado.'
                        USING errcode = '42501';
                END IF;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.record_addenda_prevent_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  raise exception 'record_addenda is append-only: % is not permitted', tg_op
    using errcode = '0LTR1';
end;
$function$;

CREATE OR REPLACE FUNCTION public.relabel_transcript_speakers(p_appointment_id uuid)
 RETURNS void
 LANGUAGE sql
AS $function$
  update public.consultation_transcript_entries
  set speaker = case speaker when 'vet' then 'owner' else 'vet' end
  where appointment_id = p_appointment_id;
$function$;

CREATE OR REPLACE FUNCTION public.search_vets_proximity(user_lat double precision, user_long double precision, search_q text DEFAULT ''::text, max_distance_km double precision DEFAULT 50.0)
 RETURNS TABLE(id uuid, user_id uuid, full_name text, avatar_url text, role text, phone text, email text, location jsonb, distance double precision, specialty text, is_live boolean, rating_average double precision, rating_count bigint)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.user_id,
    p.full_name::text,
    p.avatar_url::text,
    p.role::text,
    p.phone::text,
    p.email::text,
    CASE
      -- Ofuscación: truncar a 2 decimales para precisión de ~1.1 km en el mapa público
      WHEN loc.effective_location IS NOT NULL THEN
        jsonb_build_object(
          'lat', floor(ST_Y(loc.effective_location::geometry) * 100.0) / 100.0,
          'lng', floor(ST_X(loc.effective_location::geometry) * 100.0) / 100.0
        )
      ELSE NULL
    END AS location,
    CASE
      -- Cálculo de distancia usando coordenadas reales
      WHEN user_lat IS NOT NULL AND user_long IS NOT NULL AND loc.effective_location IS NOT NULL THEN
        ST_Distance(loc.effective_location, ST_SetSRID(ST_MakePoint(user_long, user_lat), 4326)::geography)
      ELSE NULL
    END AS distance,
    'Medicina General'::text AS specialty,
    COALESCE(vl.is_active AND now() - vl.updated_at <= INTERVAL '20 minutes', false) AS is_live,
    0.0::double precision AS rating_average,
    0::bigint AS rating_count
  FROM public.profiles p
  LEFT JOIN public.vet_live_locations vl ON vl.vet_id = p.id
  LEFT JOIN LATERAL (
    SELECT CASE
      -- Resiliencia: si la tabla UNLOGGED fue truncada por crash, vl es NULL y cae al fallback p.location
      -- Ampliado a 20 minutos para dar soporte a veterinarios estacionarios
      WHEN (vl.is_active = true AND now() - vl.updated_at <= INTERVAL '20 minutes') THEN vl.live_location::geography
      ELSE p.location::geography
    END AS effective_location
  ) loc ON TRUE
  WHERE p.role IN ('veterinarian', 'vet_admin')
    AND (search_q = '' OR p.full_name ILIKE '%' || search_q || '%')
    AND (
      (user_lat IS NULL OR user_long IS NULL)
      OR (loc.effective_location IS NOT NULL AND ST_DWithin(loc.effective_location, ST_SetSRID(ST_MakePoint(user_long, user_lat), 4326)::geography, max_distance_km * 1000))
    )
  ORDER BY
    (user_lat IS NOT NULL AND user_long IS NOT NULL AND loc.effective_location IS NOT NULL) DESC,
    CASE 
      -- Ordenar usando coordenadas reales mediante el índice GiST KNN
      WHEN user_lat IS NOT NULL AND user_long IS NOT NULL AND loc.effective_location IS NOT NULL THEN
        (loc.effective_location::geometry) <-> ST_SetSRID(ST_MakePoint(user_long, user_lat), 4326)
      ELSE NULL
    END ASC,
    p.full_name ASC;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_access_request_tutor_user_id()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  SELECT user_id INTO NEW.tutor_user_id
  FROM public.profiles
  WHERE id = NEW.tutor_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_call_session_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_notification_recipient_user_id()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  SELECT user_id INTO NEW.recipient_user_id
  FROM public.profiles
  WHERE id = NEW.recipient_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_profiles_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_profile_to_auth_users()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
  v_clinic_id UUID;
BEGIN
  -- Obtener clinic_id desde profile_clinics (fuente de verdad multi-clínica)
  SELECT clinic_id INTO v_clinic_id
  FROM public.profile_clinics
  WHERE user_id = NEW.user_id
  LIMIT 1;

  UPDATE auth.users
  SET 
    raw_app_meta_data = 
      COALESCE(raw_app_meta_data, '{}'::jsonb) 
      || jsonb_build_object(
           'role', NEW.role, 
           'clinic_id', v_clinic_id
         ),
    raw_user_meta_data = 
      COALESCE(raw_user_meta_data, '{}'::jsonb) 
      || jsonb_build_object(
           'role', NEW.role, 
           'clinic_id', v_clinic_id,
           'full_name', NEW.full_name
         )
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_vet_live_location(user_lat double precision, user_long double precision, is_active_val boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_vet_id UUID;
BEGIN
  -- Obtener el profiles.id a partir de auth.uid()
  SELECT id INTO v_vet_id FROM public.profiles WHERE user_id = auth.uid();
  
  IF v_vet_id IS NULL THEN
    RAISE EXCEPTION 'Perfil no encontrado para el usuario actual';
  END IF;

  INSERT INTO public.vet_live_locations (vet_id, live_location, is_active, updated_at)
  VALUES (
    v_vet_id,
    ST_SetSRID(ST_MakePoint(user_long, user_lat), 4326)::geography,
    is_active_val,
    now()
  )
  ON CONFLICT (vet_id) DO UPDATE
  SET
    live_location = EXCLUDED.live_location,
    is_active = EXCLUDED.is_active,
    updated_at = now();
END;
$function$;

-- 9. Triggers
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER trg_article_versions_immutable BEFORE DELETE OR UPDATE ON kb.article_versions FOR EACH ROW EXECUTE FUNCTION kb.tg_guard_article_version_mutation();
CREATE TRIGGER trg_article_versions_updated_at BEFORE UPDATE ON kb.article_versions FOR EACH ROW EXECUTE FUNCTION kb.tg_set_updated_at();
CREATE TRIGGER trg_articles_updated_at BEFORE UPDATE ON kb.articles FOR EACH ROW EXECUTE FUNCTION kb.tg_set_updated_at();
CREATE TRIGGER trg_audit_log_append_only BEFORE DELETE OR UPDATE ON kb.audit_log FOR EACH ROW EXECUTE FUNCTION kb.tg_prevent_modification();
CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON kb.categories FOR EACH ROW EXECUTE FUNCTION kb.tg_set_updated_at();
CREATE TRIGGER trg_chunks_updated_at BEFORE UPDATE ON kb.chunks FOR EACH ROW EXECUTE FUNCTION kb.tg_set_updated_at();
CREATE TRIGGER trg_ingestion_jobs_updated_at BEFORE UPDATE ON kb.ingestion_jobs FOR EACH ROW EXECUTE FUNCTION kb.tg_set_updated_at();
CREATE TRIGGER set_access_request_tutor_user_id_trg BEFORE INSERT OR UPDATE ON public.access_requests FOR EACH ROW EXECUTE FUNCTION set_access_request_tutor_user_id();
CREATE TRIGGER trg_bookings_updated_at BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_call_sessions_updated_at BEFORE UPDATE ON public.call_sessions FOR EACH ROW EXECUTE FUNCTION set_call_session_updated_at();
CREATE TRIGGER on_clinical_documents_updated BEFORE UPDATE ON public.clinical_documents FOR EACH ROW EXECUTE FUNCTION handle_clinical_documents_updated_at();
CREATE TRIGGER trg_normalize_clinical_documents_owner_id BEFORE INSERT OR UPDATE ON public.clinical_documents FOR EACH ROW EXECUTE FUNCTION normalize_clinical_documents_owner_id();
CREATE TRIGGER trg_consultations_updated_at BEFORE UPDATE ON public.consultations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_bump_last_message AFTER INSERT ON public.conversation_messages FOR EACH ROW EXECUTE FUNCTION bump_conversation_last_message();
CREATE TRIGGER check_notifications_pref_trigger BEFORE INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION filter_disabled_notifications();
CREATE TRIGGER set_notification_recipient_user_id_trg BEFORE INSERT OR UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION set_notification_recipient_user_id();
CREATE TRIGGER set_updated_at_orders BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION moddatetime('updated_at');
CREATE TRIGGER trg_pet_access_updated_at BEFORE UPDATE ON public.pet_access FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_enforce_pet_creation_tier_limits BEFORE INSERT ON public.pets FOR EACH ROW EXECUTE FUNCTION enforce_pet_creation_tier_limits();
CREATE TRIGGER trg_guard_pets_owner_id BEFORE INSERT OR UPDATE ON public.pets FOR EACH ROW EXECUTE FUNCTION guard_pets_owner_id();
CREATE TRIGGER trg_prevent_profile_unauthorized_modifications BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION prevent_profile_unauthorized_modifications();
CREATE TRIGGER trg_profiles_independent_vet_sync_insert AFTER INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION handle_independent_vet_sync();
CREATE TRIGGER trg_profiles_independent_vet_sync_update AFTER UPDATE ON public.profiles FOR EACH ROW WHEN (old.role IS DISTINCT FROM new.role OR old.full_name IS DISTINCT FROM new.full_name OR old.avatar_url IS DISTINCT FROM new.avatar_url OR old.email IS DISTINCT FROM new.email OR old.phone IS DISTINCT FROM new.phone) EXECUTE FUNCTION handle_independent_vet_sync();
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_profiles_updated_at();
CREATE TRIGGER record_addenda_no_delete BEFORE DELETE ON public.record_addenda FOR EACH ROW EXECUTE FUNCTION record_addenda_prevent_mutation();
CREATE TRIGGER record_addenda_no_update BEFORE UPDATE ON public.record_addenda FOR EACH ROW EXECUTE FUNCTION record_addenda_prevent_mutation();
CREATE TRIGGER trg_telehealth_sessions_updated_at BEFORE UPDATE ON public.telehealth_sessions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 10. Row-Level Security (RLS) & Policies
ALTER TABLE kb.article_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb.chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE kb.ingestion_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_agent ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointment_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointment_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.care_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinic_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinical_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultation_transcript_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_tips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.independent_vet ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.independent_vets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maintenance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_weight_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processed_billing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_views_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.record_addenda ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.telehealth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcription_token_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_live_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vet_team_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_provider_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_tips_cms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_nutrition_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_pet_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescription_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_plan_overrides ENABLE ROW LEVEL SECURITY;
CREATE POLICY "article_versions_public_read" ON kb.article_versions FOR SELECT TO authenticated USING ((kb.is_superadmin() OR (EXISTS ( SELECT 1
  FROM kb.articles a
 WHERE ((a.id = article_versions.article_id) AND (a.status = 'published'::text) AND (a.deleted_at IS NULL) AND (a.current_version_id = article_versions.id))))));
CREATE POLICY "article_versions_superadmin_all" ON kb.article_versions FOR ALL TO authenticated USING (kb.is_superadmin()) WITH CHECK (kb.is_superadmin());
CREATE POLICY "articles_public_read" ON kb.articles FOR SELECT TO authenticated USING ((((status = 'published'::text) AND (deleted_at IS NULL)) OR kb.is_superadmin()));
CREATE POLICY "articles_superadmin_all" ON kb.articles FOR ALL TO authenticated USING (kb.is_superadmin()) WITH CHECK (kb.is_superadmin());
CREATE POLICY "audit_log_superadmin_read" ON kb.audit_log FOR SELECT TO authenticated USING (kb.is_superadmin());
CREATE POLICY "categories_public_read" ON kb.categories FOR SELECT TO authenticated USING ((is_active OR kb.is_superadmin()));
CREATE POLICY "categories_superadmin_all" ON kb.categories FOR ALL TO authenticated USING (kb.is_superadmin()) WITH CHECK (kb.is_superadmin());
CREATE POLICY "chunks_public_read" ON kb.chunks FOR SELECT TO authenticated USING ((kb.is_superadmin() OR (EXISTS ( SELECT 1
  FROM kb.articles a
 WHERE ((a.id = chunks.article_id) AND (a.status = 'published'::text) AND (a.deleted_at IS NULL) AND (a.current_version_id = chunks.article_version_id))))));
CREATE POLICY "chunks_superadmin_all" ON kb.chunks FOR ALL TO authenticated USING (kb.is_superadmin()) WITH CHECK (kb.is_superadmin());
CREATE POLICY "ingestion_jobs_superadmin_all" ON kb.ingestion_jobs FOR ALL TO authenticated USING (kb.is_superadmin()) WITH CHECK (kb.is_superadmin());
CREATE POLICY "Tutores responden a sus solicitudes" ON public.access_requests FOR UPDATE TO public USING ((tutor_user_id = auth.uid())) WITH CHECK (((tutor_user_id = auth.uid()) AND (status = ANY (ARRAY['approved'::text, 'rejected'::text]))));
CREATE POLICY "Tutores ven sus solicitudes" ON public.access_requests FOR SELECT TO public USING ((tutor_user_id = auth.uid()));
CREATE POLICY "Vets crean sus propias solicitudes" ON public.access_requests FOR INSERT TO public WITH CHECK (((requester_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) AND (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text]))));
CREATE POLICY "Vets eliminan sus propias solicitudes" ON public.access_requests FOR DELETE TO public USING ((requester_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "Vets ven sus propias solicitudes" ON public.access_requests FOR SELECT TO public USING ((requester_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "ai_agent_select_superadmin" ON public.ai_agent FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM profiles
 WHERE ((profiles.user_id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'superadmin'::text)))));
CREATE POLICY "appointment_ratings_select" ON public.appointment_ratings FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((p.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((b.id = appointment_ratings.appointment_id) AND ((b.owner_id = p.id) OR (b.vet_id = p.id))))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "owner_rates_own_appointment" ON public.appointment_ratings FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN pets p ON ((p.id = b.pet_id)))
 WHERE ((b.id = appointment_ratings.appointment_id) AND (p.owner_id = ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = ( SELECT auth.uid() AS uid))))))));
CREATE POLICY "vets can rate their appointments" ON public.appointment_ratings FOR INSERT TO authenticated WITH CHECK (((rated_by = 'vet'::text) AND (EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((p.id = b.vet_id)))
 WHERE ((b.id = appointment_ratings.appointment_id) AND (p.user_id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text])))))));
CREATE POLICY "owners_view_appointment_services" ON public.appointment_services FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((b.owner_id = p.id)))
 WHERE ((b.id = appointment_services.appointment_id) AND (p.user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "vets_manage_appointment_services" ON public.appointment_services FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((b.vet_id = p.id)))
 WHERE ((b.id = appointment_services.appointment_id) AND (p.user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "Tutor can manage appointments" ON public.appointments FOR ALL TO authenticated USING (((auth.uid() = owner_id) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))))) WITH CHECK ((((auth.uid() = owner_id) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid())))) AND check_pet_ownership(pet_id, auth.uid())));
CREATE POLICY "superadmin_appointments" ON public.appointments FOR ALL TO public USING ((( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'superadmin'::text));
CREATE POLICY "vets_own_appointments" ON public.appointments FOR ALL TO public USING (((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "bookings_owner_policy" ON public.bookings FOR ALL TO authenticated USING ((owner_id = ( SELECT p.id
  FROM profiles p
 WHERE (p.user_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((owner_id = ( SELECT p.id
  FROM profiles p
 WHERE (p.user_id = ( SELECT auth.uid() AS uid)))));
CREATE POLICY "bookings_superadmin_policy" ON public.bookings FOR ALL TO authenticated USING ((get_user_role() = 'superadmin'::text)) WITH CHECK ((get_user_role() = 'superadmin'::text));
CREATE POLICY "bookings_vet_policy" ON public.bookings FOR ALL TO authenticated USING ((vet_id = ( SELECT p.id
  FROM profiles p
 WHERE (p.user_id = ( SELECT auth.uid() AS uid))))) WITH CHECK ((vet_id = ( SELECT p.id
  FROM profiles p
 WHERE (p.user_id = ( SELECT auth.uid() AS uid)))));
CREATE POLICY "call_session_participants_rw" ON public.call_sessions FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON (((p.id = b.owner_id) OR (p.id = b.vet_id))))
 WHERE ((b.id = call_sessions.appointment_id) AND (p.user_id = ( SELECT auth.uid() AS uid)))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON (((p.id = b.owner_id) OR (p.id = b.vet_id))))
 WHERE ((b.id = call_sessions.appointment_id) AND (p.user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "care_requests_owner_insert" ON public.care_requests FOR INSERT TO public WITH CHECK (((requester_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) AND (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'pet_owner'::text)));
CREATE POLICY "care_requests_owner_select" ON public.care_requests FOR SELECT TO public USING ((requester_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "care_requests_vet_policy" ON public.care_requests FOR ALL TO public USING (((preferred_vet_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'superadmin'::text)));
CREATE POLICY "clinic_blocks_manage_owner" ON public.clinic_blocks FOR ALL TO authenticated USING (((auth.uid() = owner_id) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (( SELECT profiles.role
  FROM profiles
 WHERE ((profiles.id = auth.uid()) OR (profiles.user_id = auth.uid()))) = 'superadmin'::text))) WITH CHECK (((auth.uid() = owner_id) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (( SELECT profiles.role
  FROM profiles
 WHERE ((profiles.id = auth.uid()) OR (profiles.user_id = auth.uid()))) = 'superadmin'::text)));
CREATE POLICY "clinic_blocks_read_public" ON public.clinic_blocks FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "vet_creates_join_requests" ON public.clinic_join_requests FOR INSERT TO public WITH CHECK (((vet_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) AND (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text]))));
CREATE POLICY "vet_sees_own_join_requests" ON public.clinic_join_requests FOR SELECT TO public USING ((vet_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "Owner ve horarios" ON public.clinic_schedules FOR SELECT TO public USING (true);
CREATE POLICY "vets_manage_own_schedules" ON public.clinic_schedules FOR ALL TO public USING (((vet_profile_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (vet_id = auth.uid()) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "clinic_tiers_select" ON public.clinic_tiers FOR SELECT TO authenticated USING (true);
CREATE POLICY "clinical_documents_delete_policy" ON public.clinical_documents FOR DELETE TO authenticated USING (((( SELECT auth.uid() AS uid) = owner_id) OR (owner_id IN ( SELECT p.id
  FROM profiles p
 WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))));
CREATE POLICY "clinical_documents_insert_policy" ON public.clinical_documents FOR INSERT TO authenticated WITH CHECK (((( SELECT auth.uid() AS uid) = owner_id) OR (owner_id IN ( SELECT p.id
  FROM profiles p
 WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))));
CREATE POLICY "clinical_documents_select_policy" ON public.clinical_documents FOR SELECT TO authenticated USING (((( SELECT auth.uid() AS uid) = owner_id) OR (owner_id IN ( SELECT p.id
  FROM profiles p
 WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))));
CREATE POLICY "clinical_documents_update_policy" ON public.clinical_documents FOR UPDATE TO authenticated USING (((( SELECT auth.uid() AS uid) = owner_id) OR (owner_id IN ( SELECT p.id
  FROM profiles p
 WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid))))))) WITH CHECK (((( SELECT auth.uid() AS uid) = owner_id) OR (owner_id IN ( SELECT p.id
  FROM profiles p
 WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))));
CREATE POLICY "Anyone authenticated can view clinics" ON public.clinics FOR SELECT TO public USING (true);
CREATE POLICY "consultation_drafts_vet_policy" ON public.consultation_drafts FOR ALL TO authenticated USING (((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = ( SELECT auth.uid() AS uid)))) OR (get_user_role() = 'superadmin'::text))) WITH CHECK (((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = ( SELECT auth.uid() AS uid)))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "consultation_transcript_entries_access" ON public.consultation_transcript_entries FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles prof ON ((prof.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((b.id = consultation_transcript_entries.appointment_id) AND ((b.vet_id = prof.id) OR (prof.role = 'superadmin'::text)))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles prof ON ((prof.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((b.id = consultation_transcript_entries.appointment_id) AND ((b.vet_id = prof.id) OR (prof.role = 'superadmin'::text))))));
CREATE POLICY "consultations_participants_policy" ON public.consultations FOR ALL TO authenticated USING (((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((p.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((b.id = consultations.booking_id) AND ((b.owner_id = p.id) OR (b.vet_id = p.id))))) OR (get_user_role() = 'superadmin'::text))) WITH CHECK (((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((p.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((b.id = consultations.booking_id) AND ((b.owner_id = p.id) OR (b.vet_id = p.id))))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "see_messages_of_own_conversations" ON public.conversation_messages FOR SELECT TO public USING ((conversation_id IN ( SELECT conversations.id
  FROM conversations
 WHERE ((conversations.owner_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))) OR (conversations.vet_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid())))))));
CREATE POLICY "send_message_in_own_conversation" ON public.conversation_messages FOR INSERT TO public WITH CHECK (((sender_profile_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) AND (conversation_id IN ( SELECT conversations.id
  FROM conversations
 WHERE ((conversations.status = 'open'::text) AND ((conversations.owner_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))) OR (conversations.vet_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid())))))))));
CREATE POLICY "owner_creates_direct_conversation" ON public.conversations FOR INSERT TO public WITH CHECK ((owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "owner_sees_own_conversations" ON public.conversations FOR SELECT TO public USING ((owner_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "vet_sees_own_conversations" ON public.conversations FOR SELECT TO public USING (((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "vet_updates_conversation" ON public.conversations FOR UPDATE TO public USING (((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "Tutor can manage daily checkins" ON public.daily_checkins FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = daily_checkins.pet_id) AND ((pets.owner_id = ( SELECT auth.uid() AS uid)) OR (pets.owner_id IN ( SELECT p.id
      FROM profiles p
     WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = daily_checkins.pet_id) AND ((pets.owner_id = ( SELECT auth.uid() AS uid)) OR (pets.owner_id IN ( SELECT p.id
      FROM profiles p
     WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid))))))))));
CREATE POLICY "Dueños gestionan hábitos de sus mascotas" ON public.habit_logs FOR ALL TO public USING ((owner_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "Health tips readable by everyone" ON public.health_tips FOR SELECT TO public USING (true);
CREATE POLICY "independent_vet_manage_own" ON public.independent_vet FOR ALL TO authenticated USING (((auth.uid() = user_id) OR (auth.uid() = id) OR (( SELECT profiles.role
  FROM profiles
 WHERE ((profiles.id = auth.uid()) OR (profiles.user_id = auth.uid()))) = 'superadmin'::text))) WITH CHECK (((auth.uid() = user_id) OR (auth.uid() = id) OR (( SELECT profiles.role
  FROM profiles
 WHERE ((profiles.id = auth.uid()) OR (profiles.user_id = auth.uid()))) = 'superadmin'::text)));
CREATE POLICY "independent_vet_read_public" ON public.independent_vet FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "independent_vets_manage_own" ON public.independent_vets FOR ALL TO authenticated USING (((auth.uid() = user_id) OR (auth.uid() = id) OR (( SELECT profiles.role
  FROM profiles
 WHERE ((profiles.id = auth.uid()) OR (profiles.user_id = auth.uid()))) = 'superadmin'::text))) WITH CHECK (((auth.uid() = user_id) OR (auth.uid() = id) OR (( SELECT profiles.role
  FROM profiles
 WHERE ((profiles.id = auth.uid()) OR (profiles.user_id = auth.uid()))) = 'superadmin'::text)));
CREATE POLICY "independent_vets_read_public" ON public.independent_vets FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "vet_sees_own_pet_owner_invitations" ON public.invitations FOR SELECT TO public USING (((( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'veterinarian'::text) AND (created_by = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) AND (role = 'pet_owner'::text)));
CREATE POLICY "vets_manage_own_invitations" ON public.invitations FOR ALL TO public USING (((created_by IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "owners_view_own_invoice_items" ON public.invoice_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM ((invoices i
   JOIN bookings b ON ((i.appointment_id = b.id)))
   JOIN profiles p ON ((b.owner_id = p.id)))
 WHERE ((i.id = invoice_items.invoice_id) AND (p.user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "vets_manage_own_invoice_items" ON public.invoice_items FOR ALL TO public USING ((EXISTS ( SELECT 1
  FROM (invoices i
   JOIN profiles p ON ((i.vet_id = p.id)))
 WHERE ((i.id = invoice_items.invoice_id) AND (p.user_id = auth.uid())))));
CREATE POLICY "owners_view_own_invoices" ON public.invoices FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((b.owner_id = p.id)))
 WHERE ((b.id = invoices.appointment_id) AND (p.user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "vets_manage_own_invoices" ON public.invoices FOR ALL TO public USING ((EXISTS ( SELECT 1
  FROM profiles p
 WHERE ((p.id = invoices.vet_id) AND (p.user_id = auth.uid())))));
CREATE POLICY "maintenance_logs_admin_read" ON public.maintenance_logs FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM profiles
 WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'superadmin'::text)))));
CREATE POLICY "Tutor can manage records of own pets" ON public.medical_records FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = medical_records.pet_id) AND ((pets.owner_id = ( SELECT auth.uid() AS uid)) OR (pets.owner_id IN ( SELECT p.id
      FROM profiles p
     WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = medical_records.pet_id) AND ((pets.owner_id = ( SELECT auth.uid() AS uid)) OR (pets.owner_id IN ( SELECT p.id
      FROM profiles p
     WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid))))))))));
CREATE POLICY "Tutor can view and add records to own pets" ON public.medical_records FOR ALL TO public USING ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = medical_records.pet_id) AND (pets.owner_id = auth.uid()))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = medical_records.pet_id) AND (pets.owner_id = auth.uid())))));
CREATE POLICY "medical_records_insert_policy" ON public.medical_records FOR INSERT TO public WITH CHECK ((((( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text])) AND (EXISTS ( SELECT 1
  FROM pet_access
 WHERE ((pet_access.pet_id = medical_records.pet_id) AND (pet_access.vet_id = auth.uid()) AND (pet_access.is_active = true))))) OR (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'superadmin'::text)));
CREATE POLICY "medical_records_modify_policy" ON public.medical_records FOR ALL TO public USING (((vet_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'superadmin'::text)));
CREATE POLICY "medical_records_select_policy" ON public.medical_records FOR SELECT TO public USING (((vet_id = ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (EXISTS ( SELECT 1
  FROM pet_access
 WHERE ((pet_access.pet_id = medical_records.pet_id) AND (pet_access.vet_id = auth.uid()) AND (pet_access.is_active = true)))) OR (EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = medical_records.pet_id) AND (pets.owner_id = ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))) AND (medical_records.is_published = true)))) OR (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'superadmin'::text)));
CREATE POLICY "medical_services_authenticated_select" ON public.medical_services FOR SELECT TO authenticated USING ((((is_active = true) AND (clinical_category IS NOT NULL)) OR (EXISTS ( SELECT 1
  FROM profiles p
 WHERE ((p.id = medical_services.vet_id) AND (p.user_id = ( SELECT auth.uid() AS uid)))))));
CREATE POLICY "owners_view_services" ON public.medical_services FOR SELECT TO public USING ((is_active = true));
CREATE POLICY "vets_manage_own_services" ON public.medical_services FOR ALL TO public USING ((EXISTS ( SELECT 1
  FROM profiles p
 WHERE ((p.id = medical_services.vet_id) AND (p.user_id = auth.uid())))));
CREATE POLICY "Recipient can select their notifications" ON public.notifications FOR SELECT TO public USING ((recipient_user_id = auth.uid()));
CREATE POLICY "Recipient can update their notifications" ON public.notifications FOR UPDATE TO public USING ((recipient_user_id = auth.uid())) WITH CHECK (((recipient_user_id = auth.uid()) AND (is_read IS NOT NULL)));
CREATE POLICY "Vets can insert notifications" ON public.notifications FOR INSERT TO public WITH CHECK ((get_user_role() = ANY (ARRAY['vet_admin'::text, 'veterinarian'::text])));
CREATE POLICY "Service role full control on order items" ON public.order_items FOR ALL TO public USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Tutor can insert own order items" ON public.order_items FOR INSERT TO public WITH CHECK ((EXISTS ( SELECT 1
  FROM orders
 WHERE ((orders.id = order_items.order_id) AND ((orders.owner_id = ( SELECT auth.uid() AS uid)) OR (orders.owner_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = ( SELECT auth.uid() AS uid))))) AND (orders.status = 'pending'::text)))));
CREATE POLICY "Tutor can view own order items" ON public.order_items FOR SELECT TO public USING ((EXISTS ( SELECT 1
  FROM orders
 WHERE ((orders.id = order_items.order_id) AND ((orders.owner_id = ( SELECT auth.uid() AS uid)) OR (orders.owner_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = ( SELECT auth.uid() AS uid)))))))));
CREATE POLICY "superadmin_manage_order_items" ON public.order_items FOR ALL TO public USING ((get_user_role() = 'superadmin'::text));
CREATE POLICY "Service role full control on orders" ON public.orders FOR ALL TO public USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Tutor can insert own initial orders" ON public.orders FOR INSERT TO public WITH CHECK ((((owner_id = ( SELECT auth.uid() AS uid)) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = ( SELECT auth.uid() AS uid))))) AND (status = 'pending'::text)));
CREATE POLICY "Tutor can view own orders" ON public.orders FOR SELECT TO public USING (((owner_id = ( SELECT auth.uid() AS uid)) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "superadmin_manage_orders" ON public.orders FOR ALL TO public USING ((get_user_role() = 'superadmin'::text));
CREATE POLICY "outbox_insert_authenticated" ON public.outbox_events FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "outbox_superadmin_policy" ON public.outbox_events FOR ALL TO authenticated USING ((get_user_role() = 'superadmin'::text)) WITH CHECK ((get_user_role() = 'superadmin'::text));
CREATE POLICY "owners_view_own_payments" ON public.payments FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM ((invoices i
   JOIN bookings b ON ((i.appointment_id = b.id)))
   JOIN profiles p ON ((b.owner_id = p.id)))
 WHERE ((i.id = payments.invoice_id) AND (p.user_id = ( SELECT auth.uid() AS uid))))));
CREATE POLICY "vets_manage_own_payments" ON public.payments FOR ALL TO public USING ((EXISTS ( SELECT 1
  FROM (invoices i
   JOIN profiles p ON ((i.vet_id = p.id)))
 WHERE ((i.id = payments.invoice_id) AND (p.user_id = auth.uid())))));
CREATE POLICY "pet_access_all" ON public.pet_access FOR ALL TO public USING (((pet_id IN ( SELECT pets.id
  FROM pets
 WHERE (pets.owner_id = ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))))) OR (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'superadmin'::text)));
CREATE POLICY "pet_access_select" ON public.pet_access FOR SELECT TO public USING (((vet_id = auth.uid()) OR (pet_id IN ( SELECT pets.id
  FROM pets
 WHERE (pets.owner_id = ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))))) OR (( SELECT profiles.role
  FROM profiles
 WHERE (profiles.user_id = auth.uid())) = 'superadmin'::text)));
CREATE POLICY "pet_clinics_tutor_access" ON public.pet_clinics FOR ALL TO authenticated USING (check_pet_ownership(pet_id, auth.uid())) WITH CHECK (check_pet_ownership(pet_id, auth.uid()));
CREATE POLICY "Tutor can manage own pet devices" ON public.pet_devices FOR ALL TO public USING ((auth.uid() = owner_id)) WITH CHECK (((auth.uid() = owner_id) AND (EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = pet_devices.pet_id) AND (pets.owner_id = auth.uid()))))));
CREATE POLICY "Tutor can manage pet devices" ON public.pet_devices FOR ALL TO authenticated USING (((( SELECT auth.uid() AS uid) = owner_id) OR (owner_id IN ( SELECT p.id
  FROM profiles p
 WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid))))))) WITH CHECK (((( SELECT auth.uid() AS uid) = owner_id) OR (owner_id IN ( SELECT p.id
  FROM profiles p
 WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))));
CREATE POLICY "Owner sube archivos" ON public.pet_files FOR INSERT TO public WITH CHECK ((pet_id IN ( SELECT pets.id
  FROM pets
 WHERE (pets.owner_id = ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))))));
CREATE POLICY "Owner ve archivos de sus mascotas" ON public.pet_files FOR SELECT TO public USING ((pet_id IN ( SELECT pets.id
  FROM pets
 WHERE (pets.owner_id = ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))))));
CREATE POLICY "Tutor can manage weight logs" ON public.pet_weight_logs FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = pet_weight_logs.pet_id) AND ((pets.owner_id = ( SELECT auth.uid() AS uid)) OR (pets.owner_id IN ( SELECT p.id
      FROM profiles p
     WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid)))))))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM pets
 WHERE ((pets.id = pet_weight_logs.pet_id) AND ((pets.owner_id = ( SELECT auth.uid() AS uid)) OR (pets.owner_id IN ( SELECT p.id
      FROM profiles p
     WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) OR (p.id = ( SELECT auth.uid() AS uid))))))))));
CREATE POLICY "Dueños ven sus mascotas" ON public.pets FOR SELECT TO public USING (((auth.uid() = owner_id) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid())))));
CREATE POLICY "Tutor can manage own pets" ON public.pets FOR ALL TO public USING (((auth.uid() = owner_id) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))))) WITH CHECK (((auth.uid() = owner_id) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid())))));
CREATE POLICY "vets_manage_assigned_pets" ON public.pets FOR ALL TO public USING (((assigned_vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "vets_see_assigned_pets" ON public.pets FOR SELECT TO authenticated USING (((assigned_vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = ( SELECT auth.uid() AS uid)))) OR (owner_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = ( SELECT auth.uid() AS uid)))) OR (id IN ( SELECT b.pet_id
  FROM bookings b
 WHERE (b.vet_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = ( SELECT auth.uid() AS uid)))))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "owners_read_prescriptions" ON public.prescriptions FOR SELECT TO public USING ((pet_id IN ( SELECT pets.id
  FROM pets
 WHERE (pets.owner_id IN ( SELECT profiles.id
      FROM profiles
     WHERE (profiles.user_id = auth.uid()))))));
CREATE POLICY "vets_manage_prescriptions" ON public.prescriptions FOR ALL TO public USING ((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid())))) WITH CHECK ((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "Service role full access on processed_billing_events" ON public.processed_billing_events FOR ALL TO public USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "allow_delete_own_review" ON public.product_reviews FOR DELETE TO public USING (((auth.role() = 'authenticated'::text) AND ((profile_id = get_user_profile_id()) OR (get_user_role() = 'superadmin'::text))));
CREATE POLICY "allow_insert_own_review" ON public.product_reviews FOR INSERT TO public WITH CHECK (((auth.role() = 'authenticated'::text) AND (profile_id = get_user_profile_id())));
CREATE POLICY "allow_read_reviews" ON public.product_reviews FOR SELECT TO public USING ((auth.role() = 'authenticated'::text));
CREATE POLICY "allow_update_own_review" ON public.product_reviews FOR UPDATE TO public USING (((auth.role() = 'authenticated'::text) AND (profile_id = get_user_profile_id())));
CREATE POLICY "allow_read_views_log" ON public.product_views_log FOR SELECT TO authenticated USING (((profile_id = get_user_profile_id()) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "allow_read_active_products" ON public.products FOR SELECT TO public USING ((is_active = true));
CREATE POLICY "superadmin_all_products" ON public.products FOR ALL TO public USING ((get_user_role() = 'superadmin'::text));
CREATE POLICY "Lectura pública de perfiles profesionales" ON public.profiles FOR SELECT TO public USING ((role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text])));
CREATE POLICY "Superadmin ve todos los perfiles" ON public.profiles FOR ALL TO public USING ((get_user_role() = 'superadmin'::text));
CREATE POLICY "Tutor can delete own profile" ON public.profiles FOR DELETE TO public USING ((auth.uid() = id));
CREATE POLICY "Tutor can insert own profile" ON public.profiles FOR INSERT TO public WITH CHECK ((auth.uid() = id));
CREATE POLICY "Tutor can update own profile" ON public.profiles FOR UPDATE TO public USING ((auth.uid() = id));
CREATE POLICY "Tutor can view own profile" ON public.profiles FOR SELECT TO public USING ((auth.uid() = id));
CREATE POLICY "Usuarios actualizan su propio perfil" ON public.profiles FOR UPDATE TO public USING ((user_id = auth.uid()));
CREATE POLICY "Admins can manage promo banners" ON public.promo_banners FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM profiles
 WHERE ((profiles.user_id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY['superadmin'::text, 'admin'::text])))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM profiles
 WHERE ((profiles.user_id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY['superadmin'::text, 'admin'::text]))))));
CREATE POLICY "Public can view active promo banners" ON public.promo_banners FOR SELECT TO public USING ((is_active = true));
CREATE POLICY "record_addenda_insert" ON public.record_addenda FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
  FROM (medical_records mr
   JOIN profiles prof ON ((prof.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((mr.id = record_addenda.record_id) AND (mr.vet_id = prof.id) AND (prof.role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text]))))));
CREATE POLICY "record_addenda_select" ON public.record_addenda FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM ((medical_records mr
   JOIN pets p ON ((p.id = mr.pet_id)))
   JOIN profiles prof ON ((prof.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((mr.id = record_addenda.record_id) AND ((p.owner_id = prof.id) OR (mr.vet_id = prof.id) OR (prof.role = 'superadmin'::text))))));
CREATE POLICY "Tutor can manage own shipping addresses" ON public.shipping_addresses FOR ALL TO public USING ((auth.uid() = owner_id)) WITH CHECK ((auth.uid() = owner_id));
CREATE POLICY "Anyone authenticated can view active store products" ON public.store_products FOR SELECT TO public USING ((is_active = true));
CREATE POLICY "subscription_plans_select" ON public.subscription_plans FOR SELECT TO authenticated USING (true);
CREATE POLICY "superadmin_updates_request" ON public.support_requests FOR UPDATE TO public USING ((get_user_role() = 'superadmin'::text));
CREATE POLICY "users_create_own_request" ON public.support_requests FOR INSERT TO public WITH CHECK ((user_id = auth.uid()));
CREATE POLICY "users_see_own_request" ON public.support_requests FOR SELECT TO public USING (((user_id = auth.uid()) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "participants_manage_telehealth_sessions" ON public.telehealth_sessions FOR ALL TO authenticated USING (((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((p.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((b.id = telehealth_sessions.appointment_id) AND ((b.owner_id = p.id) OR (b.vet_id = p.id))))) OR (get_user_role() = 'superadmin'::text))) WITH CHECK (((EXISTS ( SELECT 1
  FROM (bookings b
   JOIN profiles p ON ((p.user_id = ( SELECT auth.uid() AS uid))))
 WHERE ((b.id = telehealth_sessions.appointment_id) AND ((b.owner_id = p.id) OR (b.vet_id = p.id))))) OR (get_user_role() = 'superadmin'::text)));
CREATE POLICY "user_plans_select" ON public.user_plans FOR SELECT TO authenticated USING (true);
CREATE POLICY "vet_invitations_select" ON public.vet_invitations FOR SELECT TO public USING (((inviter_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR ((auth.jwt() ->> 'email'::text) = invitee_email)));
CREATE POLICY "vets_manage_own_invitations" ON public.vet_invitations FOR ALL TO public USING ((inviter_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))));
CREATE POLICY "Vets gestionan su propia ubicacion en vivo" ON public.vet_live_locations FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
  FROM profiles p
 WHERE ((p.id = vet_live_locations.vet_id) AND (p.user_id = auth.uid()) AND (p.role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text])))))) WITH CHECK ((EXISTS ( SELECT 1
  FROM profiles p
 WHERE ((p.id = vet_live_locations.vet_id) AND (p.user_id = auth.uid()) AND (p.role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text]))))));
CREATE POLICY "vets_manage_own_live_location" ON public.vet_live_locations FOR ALL TO authenticated USING ((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE ((profiles.user_id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text])))))) WITH CHECK ((vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE ((profiles.user_id = ( SELECT auth.uid() AS uid)) AND (profiles.role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text]))))));
CREATE POLICY "vet_team_member_select" ON public.vet_team_member FOR SELECT TO public USING ((((owner_vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))) OR (member_vet_id IN ( SELECT profiles.id
  FROM profiles
 WHERE (profiles.user_id = auth.uid())))) AND (EXISTS ( SELECT 1
  FROM profiles p
 WHERE ((p.id = vet_team_member.member_vet_id) AND (p.role = ANY (ARRAY['veterinarian'::text, 'vet_admin'::text])))))));
CREATE POLICY "video_settings_select_superadmin" ON public.video_provider_settings FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
  FROM profiles
 WHERE ((profiles.user_id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'superadmin'::text)))));
CREATE POLICY "video_settings_update" ON public.video_provider_settings FOR UPDATE TO public USING ((EXISTS ( SELECT 1
  FROM profiles
 WHERE ((profiles.user_id = auth.uid()) AND (profiles.role = 'superadmin'::text)))));
CREATE POLICY "medical_consents_owner_manage" ON public.medical_consents FOR ALL TO authenticated USING (owner_id = public.get_user_profile_id() OR public.get_user_role() = 'superadmin') WITH CHECK (owner_id = public.get_user_profile_id() OR public.get_user_role() = 'superadmin');
CREATE POLICY "medical_consents_vet_read" ON public.medical_consents FOR SELECT TO authenticated USING (vet_id = public.get_user_profile_id());
CREATE POLICY "health_tips_cms_public_published" ON public.health_tips_cms FOR SELECT TO anon, authenticated USING (status = 'published' OR public.get_user_role() = 'superadmin');
CREATE POLICY "pet_nutrition_plans_owner_read" ON public.pet_nutrition_plans FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.pets p WHERE p.id = pet_id AND p.owner_id = public.get_user_profile_id()) OR public.get_user_role() = 'superadmin');
CREATE POLICY "weekly_pet_evaluations_owner_read" ON public.weekly_pet_evaluations FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.pets p WHERE p.id = pet_id AND p.owner_id = public.get_user_profile_id()) OR public.get_user_role() = 'superadmin');
CREATE POLICY "user_ai_usage_self_read" ON public.user_ai_usage FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.get_user_role() = 'superadmin');
CREATE POLICY "user_plan_overrides_self_read" ON public.user_plan_overrides FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.get_user_role() = 'superadmin');

-- 11. Schema & Table Grants
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA kb TO postgres, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO postgres, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA kb TO postgres, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA kb TO postgres, service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA kb TO postgres, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA kb TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA kb TO authenticated;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.access_requests TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.ai_agent TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.appointment_ratings TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.appointment_services TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.appointments TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.appointments_compat_view TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.audit_logs TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.auth_attempts TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.bookings TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.call_sessions TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.care_requests TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.clinic_blocks TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.clinic_join_requests TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.clinic_schedules TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.clinic_tiers TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.clinical_documents TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.clinics TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.consultation_drafts TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.consultation_transcript_entries TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.consultations TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.conversation_messages TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.conversations TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.daily_checkins TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.habit_logs TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.health_tips TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.independent_vet TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.independent_vets TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.invitations TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.invoice_items TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.invoices TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.kb_published_articles TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.maintenance_logs TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.medical_records TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.medical_services TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.notifications TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.order_items TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.orders TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.outbox_events TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.payments TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.pet_access TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.pet_clinics TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.pet_devices TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.pet_files TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.pet_weight_logs TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.pets TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.prescriptions TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.processed_billing_events TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.product_reviews TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.product_views_log TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.products TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.profiles TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.promo_banners TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.record_addenda TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.shipping_addresses TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.store_products TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.subscription_plans TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.support_requests TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.telehealth_sessions TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.transcription_token_grants TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.user_plans TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.vet_invitations TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.vet_live_locations TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.vet_team_member TO anon;
GRANT DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON public.video_provider_settings TO anon;

-- 12. Storage Buckets & Object Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('chat-attachments', 'chat-attachments', false, 52428800, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('clinical-documents', 'clinical-documents', false, 10485760, ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('food-labels', 'food-labels', true, NULL, NULL) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('pet-avatars', 'pet-avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('pet-documents', 'pet-documents', false, 52428800, ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('pet-files', 'pet-files', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('prescriptions', 'prescriptions', false, 20971520, ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('products', 'products', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('receipts', 'receipts', false, 20971520, ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[]) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) VALUES ('vet-documents', 'vet-documents', false, 52428800, ARRAY['application/pdf', 'image/jpeg', 'image/png']::text[]) ON CONFLICT (id) DO NOTHING;
DROP POLICY IF EXISTS "admin_manage_products_storage" ON storage.objects;
CREATE POLICY "admin_manage_products_storage" ON storage.objects FOR ALL TO public USING (((bucket_id = 'products'::text) AND ((get_user_role() = 'superadmin'::text) OR (auth.role() = 'service_role'::text))));
DROP POLICY IF EXISTS "auth_update_own_avatar" ON storage.objects;
CREATE POLICY "auth_update_own_avatar" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "auth_upload_own_avatar" ON storage.objects;
CREATE POLICY "auth_upload_own_avatar" ON storage.objects FOR INSERT TO public WITH CHECK (((bucket_id = 'avatars'::text) AND (auth.role() = 'authenticated'::text)));
DROP POLICY IF EXISTS "auth_upload_pet_files" ON storage.objects;
CREATE POLICY "auth_upload_pet_files" ON storage.objects FOR INSERT TO public WITH CHECK (((bucket_id = 'pet-files'::text) AND (auth.role() = 'authenticated'::text) AND check_pet_file_access(bucket_id, name, auth.uid())));
DROP POLICY IF EXISTS "auth_users_delete_pet_documents" ON storage.objects;
CREATE POLICY "auth_users_delete_pet_documents" ON storage.objects FOR DELETE TO public USING (((bucket_id = 'pet-documents'::text) AND (auth.role() = 'authenticated'::text) AND check_pet_file_access(bucket_id, name, auth.uid())));
DROP POLICY IF EXISTS "auth_users_select_pet_documents" ON storage.objects;
CREATE POLICY "auth_users_select_pet_documents" ON storage.objects FOR SELECT TO public USING (((bucket_id = 'pet-documents'::text) AND (auth.role() = 'authenticated'::text) AND check_pet_file_access(bucket_id, name, auth.uid())));
DROP POLICY IF EXISTS "auth_users_upload_pet_documents" ON storage.objects;
CREATE POLICY "auth_users_upload_pet_documents" ON storage.objects FOR INSERT TO public WITH CHECK (((bucket_id = 'pet-documents'::text) AND (auth.role() = 'authenticated'::text) AND check_pet_file_access(bucket_id, name, auth.uid())));
DROP POLICY IF EXISTS "avatars_auth_delete" ON storage.objects;
CREATE POLICY "avatars_auth_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = ANY (ARRAY['avatars'::text, 'pet-avatars'::text])) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "avatars_auth_insert" ON storage.objects;
CREATE POLICY "avatars_auth_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = ANY (ARRAY['avatars'::text, 'pet-avatars'::text])) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "avatars_auth_update" ON storage.objects;
CREATE POLICY "avatars_auth_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = ANY (ARRAY['avatars'::text, 'pet-avatars'::text])) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "avatars_public_select" ON storage.objects;
CREATE POLICY "avatars_public_select" ON storage.objects FOR SELECT TO public USING ((bucket_id = ANY (ARRAY['avatars'::text, 'pet-avatars'::text])));
DROP POLICY IF EXISTS "chat_attachments_access" ON storage.objects;
CREATE POLICY "chat_attachments_access" ON storage.objects FOR ALL TO public USING (((bucket_id = 'chat-attachments'::text) AND ((auth.role() = 'service_role'::text) OR (get_user_role() = 'superadmin'::text) OR ((auth.role() = 'authenticated'::text) AND (EXISTS ( SELECT 1
  FROM (conversations c
   JOIN profiles p ON (((p.id = c.owner_id) OR (p.id = c.vet_id))))
 WHERE ((p.user_id = auth.uid()) AND ((c.id)::text = (storage.foldername(objects.name))[1]))))))));
DROP POLICY IF EXISTS "clinical_docs_auth_manage" ON storage.objects;
CREATE POLICY "clinical_docs_auth_manage" ON storage.objects FOR ALL TO authenticated USING (((bucket_id = 'clinical-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text))) WITH CHECK (((bucket_id = 'clinical-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "pet_avatars_auth_delete" ON storage.objects;
CREATE POLICY "pet_avatars_auth_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'pet-avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "pet_avatars_auth_insert" ON storage.objects;
CREATE POLICY "pet_avatars_auth_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'pet-avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "pet_avatars_auth_update" ON storage.objects;
CREATE POLICY "pet_avatars_auth_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'pet-avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "pet_avatars_public_select" ON storage.objects;
CREATE POLICY "pet_avatars_public_select" ON storage.objects FOR SELECT TO public USING ((bucket_id = 'pet-avatars'::text));
DROP POLICY IF EXISTS "pet_files_public_select" ON storage.objects;
CREATE POLICY "pet_files_public_select" ON storage.objects FOR SELECT TO public USING (((bucket_id = 'pet-files'::text) AND (((storage.foldername(name))[1] = 'avatars'::text) OR ((storage.foldername(name))[1] = 'covers'::text))));
DROP POLICY IF EXISTS "prescriptions_storage_access" ON storage.objects;
CREATE POLICY "prescriptions_storage_access" ON storage.objects FOR ALL TO public USING (((bucket_id = 'prescriptions'::text) AND ((auth.role() = 'service_role'::text) OR (get_user_role() = 'superadmin'::text) OR ((auth.role() = 'authenticated'::text) AND (EXISTS ( SELECT 1
  FROM ((prescriptions pr
   JOIN pets pe ON ((pe.id = pr.pet_id)))
   JOIN profiles po ON ((po.id = pe.owner_id)))
 WHERE ((po.user_id = auth.uid()) AND ((pr.id)::text = (storage.foldername(objects.name))[1]))))))));
DROP POLICY IF EXISTS "public_read_avatars" ON storage.objects;
CREATE POLICY "public_read_avatars" ON storage.objects FOR SELECT TO public USING ((bucket_id = 'avatars'::text));
DROP POLICY IF EXISTS "public_read_products" ON storage.objects;
CREATE POLICY "public_read_products" ON storage.objects FOR SELECT TO public USING ((bucket_id = 'products'::text));
DROP POLICY IF EXISTS "storage_clinical_documents_delete" ON storage.objects;
CREATE POLICY "storage_clinical_documents_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'clinical-documents'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
DROP POLICY IF EXISTS "storage_clinical_documents_insert" ON storage.objects;
CREATE POLICY "storage_clinical_documents_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'clinical-documents'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
DROP POLICY IF EXISTS "storage_clinical_documents_select" ON storage.objects;
CREATE POLICY "storage_clinical_documents_select" ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'clinical-documents'::text) AND ((auth.uid())::text = (storage.foldername(name))[1])));
DROP POLICY IF EXISTS "storage_clinical_documents_update" ON storage.objects;
CREATE POLICY "storage_clinical_documents_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'clinical-documents'::text) AND (((auth.uid())::text = (storage.foldername(name))[1]) OR ((storage.foldername(name))[1] IN ( SELECT (profiles.id)::text AS id
  FROM profiles
 WHERE (profiles.user_id = auth.uid())))))) WITH CHECK (((bucket_id = 'clinical-documents'::text) AND (((auth.uid())::text = (storage.foldername(name))[1]) OR ((storage.foldername(name))[1] IN ( SELECT (profiles.id)::text AS id
  FROM profiles
 WHERE (profiles.user_id = auth.uid()))))));
DROP POLICY IF EXISTS "vet_docs_owner_insert" ON storage.objects;
CREATE POLICY "vet_docs_owner_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'vet-documents'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
DROP POLICY IF EXISTS "vet_docs_owner_select" ON storage.objects;
CREATE POLICY "vet_docs_owner_select" ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'vet-documents'::text) AND (((storage.foldername(name))[1] = (auth.uid())::text) OR (get_user_role() = 'superadmin'::text) OR (auth.role() = 'service_role'::text))));
