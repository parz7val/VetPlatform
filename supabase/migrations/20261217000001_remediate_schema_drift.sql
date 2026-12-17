-- =============================================================================
-- Migration: 20261217000001_remediate_schema_drift.sql
-- Purpose:   Remediate local DB schema drift (7 missing tables, 4 reconciled
--            functions, 6 missing RPCs, appointments_status_check, profiles
--            RLS user_id alignment, auth.uid() memoization, and FOR ALL
--            policy segregation on VetPlatform tables).
-- Idempotent: Safe to execute multiple times without errors.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Create 7 tables defined in baseline that are missing in live DB
-- -----------------------------------------------------------------------------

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

-- 8 Foreign Keys (idempotent)
DO $$
BEGIN
  ALTER TABLE public.medical_consents ADD CONSTRAINT medical_consents_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.medical_consents ADD CONSTRAINT medical_consents_vet_id_fkey FOREIGN KEY (vet_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.medical_consents ADD CONSTRAINT medical_consents_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.pet_nutrition_plans ADD CONSTRAINT pet_nutrition_plans_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.weekly_pet_evaluations ADD CONSTRAINT weekly_pet_evaluations_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.prescription_scans ADD CONSTRAINT prescription_scans_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.prescriptions(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.user_ai_usage ADD CONSTRAINT user_ai_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.user_plan_overrides ADD CONSTRAINT user_plan_overrides_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE public.user_plan_overrides ADD CONSTRAINT user_plan_overrides_user_plan_id_fkey FOREIGN KEY (user_plan_id) REFERENCES public.user_plans(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3 Indexes from baseline
CREATE INDEX IF NOT EXISTS idx_prescription_scans_rx_id ON public.prescription_scans (prescription_id);
CREATE INDEX IF NOT EXISTS idx_user_ai_usage_user_created ON public.user_ai_usage (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_tips_cms_status_published ON public.health_tips_cms (status, published_at DESC);

-- Enable RLS on all 7 tables
ALTER TABLE public.medical_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.health_tips_cms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_nutrition_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_pet_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescription_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_plan_overrides ENABLE ROW LEVEL SECURITY;

-- 7 RLS policies from baseline (with (SELECT auth.uid()))
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'medical_consents'
      AND policyname IN ('medical_consents_owner_manage', 'medical_consents_owner_manage_select')
  ) THEN
    CREATE POLICY "medical_consents_owner_manage" ON public.medical_consents
      FOR ALL TO authenticated
      USING (owner_id = public.get_user_profile_id() OR public.get_user_role() = 'superadmin')
      WITH CHECK (owner_id = public.get_user_profile_id() OR public.get_user_role() = 'superadmin');
  END IF;
END $$;

DROP POLICY IF EXISTS "medical_consents_vet_read" ON public.medical_consents;
CREATE POLICY "medical_consents_vet_read" ON public.medical_consents
  FOR SELECT TO authenticated
  USING (vet_id = public.get_user_profile_id());

DROP POLICY IF EXISTS "health_tips_cms_public_published" ON public.health_tips_cms;
CREATE POLICY "health_tips_cms_public_published" ON public.health_tips_cms
  FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.get_user_role() = 'superadmin');

DROP POLICY IF EXISTS "pet_nutrition_plans_owner_read" ON public.pet_nutrition_plans;
CREATE POLICY "pet_nutrition_plans_owner_read" ON public.pet_nutrition_plans
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.pets p WHERE p.id = pet_id AND p.owner_id = public.get_user_profile_id()) OR public.get_user_role() = 'superadmin');

DROP POLICY IF EXISTS "weekly_pet_evaluations_owner_read" ON public.weekly_pet_evaluations;
CREATE POLICY "weekly_pet_evaluations_owner_read" ON public.weekly_pet_evaluations
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.pets p WHERE p.id = pet_id AND p.owner_id = public.get_user_profile_id()) OR public.get_user_role() = 'superadmin');

DROP POLICY IF EXISTS "user_ai_usage_self_read" ON public.user_ai_usage;
CREATE POLICY "user_ai_usage_self_read" ON public.user_ai_usage
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.get_user_role() = 'superadmin');

DROP POLICY IF EXISTS "user_plan_overrides_self_read" ON public.user_plan_overrides;
CREATE POLICY "user_plan_overrides_self_read" ON public.user_plan_overrides
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.get_user_role() = 'superadmin');

-- -----------------------------------------------------------------------------
-- 2. Reconcile 4 functions: migration version wins
-- -----------------------------------------------------------------------------

-- 2a. accept_invite_tx(uuid,text,text,text) from 20261214000001_harden_accept_invite_tx.sql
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
BEGIN
  -- 1. Lock and validate invitation token
  SELECT * INTO v_invitation
  FROM public.invitations
  WHERE token = p_token
    AND used_at IS NULL
    AND expires_at > NOW()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVITATION_INVALID_OR_USED';
  END IF;

  -- 2. Upsert profile preserving privileged roles
  INSERT INTO public.profiles (user_id, email, full_name, role)
  VALUES (p_user_id, p_email, p_full_name, v_invitation.role)
  ON CONFLICT (user_id) DO UPDATE SET
    role = CASE
      WHEN profiles.role IN ('superadmin', 'veterinarian', 'vet_admin') THEN profiles.role
      ELSE v_invitation.role
    END,
    full_name = p_full_name,
    email     = p_email
  RETURNING id INTO v_profile_id;

  -- 3. Link veterinary team member if applicable
  IF v_invitation.role = 'veterinarian' AND v_invitation.vet_id IS NOT NULL THEN
    INSERT INTO public.vet_team_member (owner_vet_id, member_vet_id)
    VALUES (v_invitation.vet_id, v_profile_id)
    ON CONFLICT (owner_vet_id, member_vet_id) DO NOTHING;
  END IF;

  -- 4. Normalize pet_id -> pet_ids and only assign pets with no owner or already owned by caller
  v_pet_ids := COALESCE(v_invitation.pet_ids, '{}');
  IF array_length(v_pet_ids, 1) IS NULL AND v_invitation.pet_id IS NOT NULL THEN
    v_pet_ids := ARRAY[v_invitation.pet_id];
  END IF;

  IF COALESCE(array_length(v_pet_ids, 1), 0) > 0 AND v_invitation.role = 'pet_owner' THEN
    UPDATE public.pets
    SET owner_id = v_profile_id
    WHERE id = ANY(v_pet_ids)
      AND (owner_id IS NULL OR owner_id = v_profile_id);
  END IF;

  -- 5. Consume invitation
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
    RAISE;
END;
$function$;

-- 2b. handle_new_user() from 20260101000000_baseline_schema.sql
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

-- 2c. enforce_pet_creation_tier_limits() from 20260101000000_baseline_schema.sql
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

-- 2d. sync_appointments_to_bookings_and_consultations() from 20260601000000_strangler_fig_phase_sync.sql
CREATE OR REPLACE FUNCTION public.sync_appointments_to_bookings_and_consultations()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'pg_temp'
AS $function$
DECLARE
    v_eff_date date;
    v_eff_time time without time zone;
    v_eff_reason text;
    v_resolved_owner_id uuid;
BEGIN
    IF pg_trigger_depth() > 1 THEN
        IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Mapeo automatico: resolver profiles.id si se paso un auth.users.id en owner_id
        SELECT id INTO v_resolved_owner_id
        FROM public.profiles
        WHERE id = NEW.owner_id OR user_id = NEW.owner_id
        LIMIT 1;

        IF v_resolved_owner_id IS NOT NULL THEN
            NEW.owner_id := v_resolved_owner_id;
        END IF;

        -- Derivar fecha y hora si appointment_date es nulo pero scheduled_at esta presente
        IF NEW.appointment_date IS NOT NULL THEN
            v_eff_date := NEW.appointment_date;
        ELSIF NEW.scheduled_at IS NOT NULL THEN
            v_eff_date := (NEW.scheduled_at AT TIME ZONE 'UTC')::date;
        ELSE
            v_eff_date := CURRENT_DATE;
        END IF;

        IF NEW.appointment_time IS NOT NULL THEN
            v_eff_time := NEW.appointment_time;
        ELSIF NEW.scheduled_at IS NOT NULL THEN
            v_eff_time := (NEW.scheduled_at AT TIME ZONE 'UTC')::time;
        ELSE
            v_eff_time := '09:00:00'::time;
        END IF;

        v_eff_reason := COALESCE(NEW.reason, NEW.title, 'Consulta General');

        -- Actualizar la propia fila de appointments para mantener consistencia
        NEW.appointment_date := v_eff_date;
        NEW.appointment_time := v_eff_time;
        NEW.reason := v_eff_reason;

        INSERT INTO public.bookings (
            id,
            owner_id,
            vet_id,
            pet_id,
            booking_date,
            booking_time,
            duration_minutes,
            booking_type,
            modality,
            is_virtual,
            status,
            cancellation_reason,
            created_at,
            updated_at
        ) VALUES (
            NEW.id,
            NEW.owner_id,
            NEW.vet_id,
            NEW.pet_id,
            v_eff_date,
            v_eff_time,
            COALESCE(NEW.duration, 30),
            COALESCE(NEW.appointment_type, 'programada'),
            COALESCE(NEW.modality, 'presencial'),
            COALESCE(NEW.is_virtual, false),
            COALESCE(NEW.status, 'pending'),
            NEW.cancellation_reason,
            NEW.created_at,
            NEW.updated_at
        )
        ON CONFLICT (id) DO UPDATE SET
            owner_id = EXCLUDED.owner_id,
            vet_id = EXCLUDED.vet_id,
            pet_id = EXCLUDED.pet_id,
            booking_date = EXCLUDED.booking_date,
            booking_time = EXCLUDED.booking_time,
            duration_minutes = EXCLUDED.duration_minutes,
            booking_type = EXCLUDED.booking_type,
            modality = EXCLUDED.modality,
            is_virtual = EXCLUDED.is_virtual,
            status = EXCLUDED.status,
            cancellation_reason = EXCLUDED.cancellation_reason,
            updated_at = EXCLUDED.updated_at;

        INSERT INTO public.consultations (
            booking_id,
            pet_id,
            vet_id,
            reason,
            notes,
            status,
            created_at,
            updated_at
        ) VALUES (
            NEW.id,
            NEW.pet_id,
            NEW.vet_id,
            v_eff_reason,
            NEW.notes,
            CASE
                WHEN NEW.status = 'completed' THEN 'completed'
                WHEN NEW.status = 'cancelled' THEN 'cancelled'
                ELSE 'draft'
            END,
            NEW.created_at,
            NEW.updated_at
        )
        ON CONFLICT (booking_id) DO UPDATE SET
            pet_id = EXCLUDED.pet_id,
            vet_id = EXCLUDED.vet_id,
            reason = EXCLUDED.reason,
            notes = EXCLUDED.notes,
            status = EXCLUDED.status,
            updated_at = EXCLUDED.updated_at;

    ELSIF TG_OP = 'UPDATE' THEN
        SELECT id INTO v_resolved_owner_id
        FROM public.profiles
        WHERE id = NEW.owner_id OR user_id = NEW.owner_id
        LIMIT 1;

        IF v_resolved_owner_id IS NOT NULL THEN
            NEW.owner_id := v_resolved_owner_id;
        END IF;

        IF NEW.appointment_date IS NOT NULL THEN
            v_eff_date := NEW.appointment_date;
        ELSIF NEW.scheduled_at IS NOT NULL THEN
            v_eff_date := (NEW.scheduled_at AT TIME ZONE 'UTC')::date;
        ELSE
            v_eff_date := OLD.appointment_date;
        END IF;

        IF NEW.appointment_time IS NOT NULL THEN
            v_eff_time := NEW.appointment_time;
        ELSIF NEW.scheduled_at IS NOT NULL THEN
            v_eff_time := (NEW.scheduled_at AT TIME ZONE 'UTC')::time;
        ELSE
            v_eff_time := OLD.appointment_time;
        END IF;

        v_eff_reason := COALESCE(NEW.reason, NEW.title, OLD.reason, 'Consulta General');

        UPDATE public.bookings
        SET owner_id = NEW.owner_id,
            vet_id = NEW.vet_id,
            pet_id = NEW.pet_id,
            booking_date = v_eff_date,
            booking_time = v_eff_time,
            duration_minutes = COALESCE(NEW.duration, 30),
            booking_type = COALESCE(NEW.appointment_type, 'programada'),
            modality = COALESCE(NEW.modality, 'presencial'),
            is_virtual = COALESCE(NEW.is_virtual, false),
            status = COALESCE(NEW.status, 'pending'),
            cancellation_reason = NEW.cancellation_reason,
            updated_at = NEW.updated_at
        WHERE id = NEW.id
          AND (
            owner_id IS DISTINCT FROM NEW.owner_id OR
            vet_id IS DISTINCT FROM NEW.vet_id OR
            pet_id IS DISTINCT FROM NEW.pet_id OR
            booking_date IS DISTINCT FROM v_eff_date OR
            booking_time IS DISTINCT FROM v_eff_time OR
            status IS DISTINCT FROM COALESCE(NEW.status, 'pending') OR
            modality IS DISTINCT FROM COALESCE(NEW.modality, 'presencial') OR
            is_virtual IS DISTINCT FROM COALESCE(NEW.is_virtual, false)
          );

        UPDATE public.consultations
        SET pet_id = NEW.pet_id,
            vet_id = NEW.vet_id,
            reason = v_eff_reason,
            notes = NEW.notes,
            status = CASE
                WHEN NEW.status = 'completed' THEN 'completed'
                WHEN NEW.status = 'cancelled' THEN 'cancelled'
                ELSE consultations.status
            END,
            updated_at = NEW.updated_at
        WHERE booking_id = NEW.id;

    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM public.bookings WHERE id = OLD.id;
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$function$;

-- -----------------------------------------------------------------------------
-- 3. Create 6 RPCs called by application code that do not exist in live DB
-- -----------------------------------------------------------------------------

-- 3a. check_appointment_time_diff
CREATE OR REPLACE FUNCTION public.check_appointment_time_diff(
  p_appointment_id uuid,
  p_min_hours integer
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT COALESCE(
    (
      SELECT COALESCE(
        a.scheduled_at,
        (a.appointment_date + a.appointment_time) AT TIME ZONE 'UTC'
      ) >= now() + make_interval(hours => COALESCE(p_min_hours, 0))
      FROM public.appointments a
      WHERE a.id = p_appointment_id
    ),
    false
  );
$$;

-- 3b. increment_abrupt_cancellations
CREATE OR REPLACE FUNCTION public.increment_abrupt_cancellations(
  profile_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  UPDATE public.profiles
  SET abrupt_cancellations = COALESCE(abrupt_cancellations, 0) + 1
  WHERE id = profile_id;
END;
$$;

-- 3c. accept_reschedule_proposal
CREATE OR REPLACE FUNCTION public.accept_reschedule_proposal(
  p_appointment_id uuid,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_appt public.appointments%ROWTYPE;
  v_new_date date;
  v_new_time time without time zone;
BEGIN
  SELECT * INTO v_appt
  FROM public.appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cita no encontrada');
  END IF;

  IF v_appt.owner_id IS DISTINCT FROM p_user_id AND v_appt.vet_id IS DISTINCT FROM p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Sin permisos sobre esta cita');
  END IF;

  IF v_appt.status IS DISTINCT FROM 'reschedule_pending' OR v_appt.proposed_appointment_time IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No hay una propuesta de reprogramación pendiente');
  END IF;

  v_new_date := (v_appt.proposed_appointment_time AT TIME ZONE 'UTC')::date;
  v_new_time := (v_appt.proposed_appointment_time AT TIME ZONE 'UTC')::time;

  UPDATE public.appointments
  SET appointment_date          = v_new_date,
      appointment_time          = v_new_time,
      scheduled_at              = CASE
                                    WHEN scheduled_at IS NOT NULL THEN v_appt.proposed_appointment_time
                                    ELSE scheduled_at
                                  END,
      status                    = 'confirmed',
      proposed_appointment_time = NULL,
      reschedule_requested_by   = NULL,
      reschedule_reason         = NULL,
      previous_status           = NULL,
      updated_at                = now()
  WHERE id = p_appointment_id;

  RETURN jsonb_build_object(
    'success', true,
    'appointment_id', p_appointment_id,
    'appointment_date', v_new_date,
    'appointment_time', v_new_time
  );
END;
$$;

-- 3d. reject_reschedule_proposal
CREATE OR REPLACE FUNCTION public.reject_reschedule_proposal(
  p_appointment_id uuid,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_appt public.appointments%ROWTYPE;
  v_restored_status text;
BEGIN
  SELECT * INTO v_appt
  FROM public.appointments
  WHERE id = p_appointment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Cita no encontrada');
  END IF;

  IF v_appt.owner_id IS DISTINCT FROM p_user_id AND v_appt.vet_id IS DISTINCT FROM p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Sin permisos sobre esta cita');
  END IF;

  IF v_appt.status IS DISTINCT FROM 'reschedule_pending' OR v_appt.proposed_appointment_time IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No hay una propuesta de reprogramación pendiente');
  END IF;

  v_restored_status := COALESCE(NULLIF(v_appt.previous_status, ''), 'confirmed');

  UPDATE public.appointments
  SET status                    = v_restored_status,
      proposed_appointment_time = NULL,
      reschedule_requested_by   = NULL,
      reschedule_reason         = NULL,
      previous_status           = NULL,
      updated_at                = now()
  WHERE id = p_appointment_id;

  RETURN jsonb_build_object(
    'success', true,
    'appointment_id', p_appointment_id,
    'status', v_restored_status
  );
END;
$$;

-- 3e. rate_limit_buckets + check_rate_limit
CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key text PRIMARY KEY,
  points integer NOT NULL DEFAULT 0,
  window_start timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key text,
  max_points integer,
  window_minutes integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_points integer;
BEGIN
  INSERT INTO public.rate_limit_buckets (bucket_key, points, window_start)
  VALUES (p_key, 1, now())
  ON CONFLICT (bucket_key) DO UPDATE SET
    points = CASE
      WHEN public.rate_limit_buckets.window_start + make_interval(mins => GREATEST(COALESCE(window_minutes, 1), 1)) <= now()
        THEN 1
      ELSE public.rate_limit_buckets.points + 1
    END,
    window_start = CASE
      WHEN public.rate_limit_buckets.window_start + make_interval(mins => GREATEST(COALESCE(window_minutes, 1), 1)) <= now()
        THEN now()
      ELSE public.rate_limit_buckets.window_start
    END
  RETURNING points INTO v_points;

  RETURN v_points > COALESCE(max_points, 0);
END;
$$;

-- 3f. cleanup_stuck_consultation_drafts
CREATE OR REPLACE FUNCTION public.cleanup_stuck_consultation_drafts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.consultation_drafts
  SET status = 'failed',
      updated_at = now()
  WHERE status = 'generating'
    AND updated_at < now() - interval '10 minutes';

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. CHECK constraint on appointments.status (include reschedule_pending)
-- -----------------------------------------------------------------------------

ALTER TABLE public.appointments DROP CONSTRAINT IF EXISTS appointments_status_check;
ALTER TABLE public.appointments ADD CONSTRAINT appointments_status_check
  CHECK (status = ANY (ARRAY[
    'pending'::text,
    'confirmed'::text,
    'cancelled'::text,
    'completed'::text,
    'expired'::text,
    'upcoming'::text,
    'reschedule_pending'::text
  ]));

-- 4b. Same state on bookings: the appointments -> bookings sync trigger copies
--     NEW.status verbatim, so a reschedule_pending appointment would fail
--     against bookings_status_check without this.
ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_status_check
  CHECK (status = ANY (ARRAY[
    'pending'::text,
    'confirmed'::text,
    'cancelled'::text,
    'completed'::text,
    'expired'::text,
    'upcoming'::text,
    'reschedule_pending'::text
  ]));

-- -----------------------------------------------------------------------------
-- 5. Profiles RLS: Tutor can ... policies -> user_id = (SELECT auth.uid())
-- -----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Tutor can delete own profile" ON public.profiles;
CREATE POLICY "Tutor can delete own profile" ON public.profiles
  FOR DELETE TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Tutor can insert own profile" ON public.profiles;
CREATE POLICY "Tutor can insert own profile" ON public.profiles
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Tutor can update own profile" ON public.profiles;
CREATE POLICY "Tutor can update own profile" ON public.profiles
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Tutor can view own profile" ON public.profiles;
CREATE POLICY "Tutor can view own profile" ON public.profiles
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

-- -----------------------------------------------------------------------------
-- 6. Memoize auth.uid() -> (SELECT auth.uid()) across public policies
--    (excluding ubii_* and _rls_probe; idempotent, avoids double-wrapping)
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  r record;
  v_qual text;
  v_check text;
  v_roles text;
  v_sql text;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename NOT LIKE 'ubii%'
      AND tablename <> '_rls_probe'
      AND regexp_replace(
            coalesce(qual, '') || ' ' || coalesce(with_check, ''),
            '\(\s*SELECT\s+auth\.uid\(\)\s*(?:AS\s+uid\s*)?\)',
            '',
            'gi'
          ) ~ 'auth\.uid\(\)'
  LOOP
    v_qual := r.qual;
    IF v_qual IS NOT NULL THEN
      v_qual := regexp_replace(v_qual, '\(\s*SELECT\s+auth\.uid\(\)\s*(?:AS\s+uid\s*)?\)', '__MEMOIZED_AUTH_UID__', 'gi');
      v_qual := regexp_replace(v_qual, 'auth\.uid\(\)', '(SELECT auth.uid())', 'g');
      v_qual := replace(v_qual, '__MEMOIZED_AUTH_UID__', '(SELECT auth.uid())');
    END IF;

    v_check := r.with_check;
    IF v_check IS NOT NULL THEN
      v_check := regexp_replace(v_check, '\(\s*SELECT\s+auth\.uid\(\)\s*(?:AS\s+uid\s*)?\)', '__MEMOIZED_AUTH_UID__', 'gi');
      v_check := regexp_replace(v_check, 'auth\.uid\(\)', '(SELECT auth.uid())', 'g');
      v_check := replace(v_check, '__MEMOIZED_AUTH_UID__', '(SELECT auth.uid())');
    END IF;

    SELECT string_agg(
             CASE WHEN role_name = 'public' THEN 'public' ELSE quote_ident(role_name) END,
             ', '
           )
    INTO v_roles
    FROM unnest(r.roles) AS role_name;

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);

    v_sql := format(
      'CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s',
      r.policyname,
      r.schemaname,
      r.tablename,
      r.permissive,
      r.cmd,
      v_roles
    );

    IF v_qual IS NOT NULL THEN
      v_sql := v_sql || format(' USING (%s)', v_qual);
    END IF;
    IF v_check IS NOT NULL THEN
      v_sql := v_sql || format(' WITH CHECK (%s)', v_check);
    END IF;

    EXECUTE v_sql;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 7. Segregate FOR ALL policies into per-operation policies on VetPlatform tables
--    (excluding ubii_* and _rls_probe; <=63 char policy names)
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  r record;
  v_q text;
  v_w text;
  v_roles text;
  v_base text;
  v_name_sel text;
  v_name_ins text;
  v_name_upd text;
  v_name_del text;
BEGIN
  FOR r IN
    SELECT schemaname, tablename, policyname, permissive, roles, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename NOT LIKE 'ubii%'
      AND tablename <> '_rls_probe'
      AND cmd = 'ALL'
  LOOP
    v_q := r.qual;
    v_w := COALESCE(r.with_check, r.qual);

    SELECT string_agg(
             CASE WHEN role_name = 'public' THEN 'public' ELSE quote_ident(role_name) END,
             ', '
           )
    INTO v_roles
    FROM unnest(r.roles) AS role_name;

    v_base := left(r.policyname, 56);
    v_name_sel := v_base || '_select';
    v_name_ins := v_base || '_insert';
    v_name_upd := v_base || '_update';
    v_name_del := v_base || '_delete';

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', r.policyname, r.schemaname, r.tablename);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', v_name_sel, r.schemaname, r.tablename);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', v_name_ins, r.schemaname, r.tablename);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', v_name_upd, r.schemaname, r.tablename);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', v_name_del, r.schemaname, r.tablename);

    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS %s FOR SELECT TO %s USING (%s)',
      v_name_sel, r.schemaname, r.tablename, r.permissive, v_roles, v_q
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS %s FOR INSERT TO %s WITH CHECK (%s)',
      v_name_ins, r.schemaname, r.tablename, r.permissive, v_roles, v_w
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS %s FOR UPDATE TO %s USING (%s) WITH CHECK (%s)',
      v_name_upd, r.schemaname, r.tablename, r.permissive, v_roles, v_q, v_w
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS %s FOR DELETE TO %s USING (%s)',
      v_name_del, r.schemaname, r.tablename, r.permissive, v_roles, v_q
    );
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 8. Reload PostgREST schema cache
-- -----------------------------------------------------------------------------

NOTIFY pgrst, 'reload schema';
