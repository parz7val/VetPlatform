-- =============================================================================
-- Strangler Fig Phase Synchronization (ADR 002/003): Dual-Shield Triggers
-- =============================================================================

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

CREATE OR REPLACE FUNCTION public.sync_appointments_to_telehealth()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    -- Blindaje contra recursión de triggers en Strangler Fig
    IF pg_trigger_depth() > 1 THEN
        RETURN NEW;
    END IF;

    -- Solo sincronizar si es una cita virtual o si las banderas de presencia cambian
    IF (NEW.modality = 'videollamada' OR NEW.is_virtual = TRUE) THEN
        INSERT INTO public.telehealth_sessions (
            appointment_id,
            modality,
            is_virtual,
            vet_joined,
            owner_joined,
            vet_joined_at,
            owner_joined_at,
            updated_at
        ) VALUES (
            NEW.id,
            NEW.modality,
            NEW.is_virtual,
            NEW.vet_joined,
            NEW.owner_joined,
            CASE WHEN NEW.vet_joined THEN NOW() ELSE NULL END,
            CASE WHEN NEW.owner_joined THEN NOW() ELSE NULL END,
            NOW()
        )
        ON CONFLICT (appointment_id) DO UPDATE SET
            modality = EXCLUDED.modality,
            is_virtual = EXCLUDED.is_virtual,
            vet_joined = EXCLUDED.vet_joined,
            owner_joined = EXCLUDED.owner_joined,
            vet_joined_at = CASE 
                WHEN EXCLUDED.vet_joined AND telehealth_sessions.vet_joined_at IS NULL THEN NOW() 
                ELSE telehealth_sessions.vet_joined_at 
            END,
            owner_joined_at = CASE 
                WHEN EXCLUDED.owner_joined AND telehealth_sessions.owner_joined_at IS NULL THEN NOW() 
                ELSE telehealth_sessions.owner_joined_at 
            END,
            updated_at = NOW()
        WHERE telehealth_sessions.vet_joined IS DISTINCT FROM EXCLUDED.vet_joined
           OR telehealth_sessions.owner_joined IS DISTINCT FROM EXCLUDED.owner_joined
           OR telehealth_sessions.modality IS DISTINCT FROM EXCLUDED.modality
           OR telehealth_sessions.is_virtual IS DISTINCT FROM EXCLUDED.is_virtual;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_bookings_to_appointments()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF pg_trigger_depth() > 1 THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.appointments (
            id,
            owner_id,
            vet_id,
            pet_id,
            appointment_date,
            appointment_time,
            duration,
            appointment_type,
            modality,
            is_virtual,
            status,
            cancellation_reason,
            reason,
            created_at,
            updated_at
        ) VALUES (
            NEW.id,
            NEW.owner_id,
            NEW.vet_id,
            NEW.pet_id,
            NEW.booking_date,
            NEW.booking_time,
            NEW.duration_minutes,
            NEW.booking_type,
            NEW.modality,
            NEW.is_virtual,
            NEW.status,
            NEW.cancellation_reason,
            'Consulta general',
            NEW.created_at,
            NEW.updated_at
        )
        ON CONFLICT (id) DO UPDATE SET
            owner_id = EXCLUDED.owner_id,
            vet_id = EXCLUDED.vet_id,
            pet_id = EXCLUDED.pet_id,
            appointment_date = EXCLUDED.appointment_date,
            appointment_time = EXCLUDED.appointment_time,
            duration = EXCLUDED.duration,
            appointment_type = EXCLUDED.appointment_type,
            modality = EXCLUDED.modality,
            is_virtual = EXCLUDED.is_virtual,
            status = EXCLUDED.status,
            cancellation_reason = EXCLUDED.cancellation_reason,
            updated_at = EXCLUDED.updated_at;

    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE public.appointments
        SET owner_id = NEW.owner_id,
            vet_id = NEW.vet_id,
            pet_id = NEW.pet_id,
            appointment_date = NEW.booking_date,
            appointment_time = NEW.booking_time,
            duration = NEW.duration_minutes,
            appointment_type = NEW.booking_type,
            modality = NEW.modality,
            is_virtual = NEW.is_virtual,
            status = NEW.status,
            cancellation_reason = NEW.cancellation_reason,
            updated_at = NEW.updated_at
        WHERE id = NEW.id
          AND (
            owner_id IS DISTINCT FROM NEW.owner_id OR
            vet_id IS DISTINCT FROM NEW.vet_id OR
            pet_id IS DISTINCT FROM NEW.pet_id OR
            appointment_date IS DISTINCT FROM NEW.booking_date OR
            appointment_time IS DISTINCT FROM NEW.booking_time OR
            duration IS DISTINCT FROM NEW.duration_minutes OR
            appointment_type IS DISTINCT FROM NEW.booking_type OR
            modality IS DISTINCT FROM NEW.modality OR
            is_virtual IS DISTINCT FROM NEW.is_virtual OR
            status IS DISTINCT FROM NEW.status OR
            cancellation_reason IS DISTINCT FROM NEW.cancellation_reason
          );

    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM public.appointments WHERE id = OLD.id;
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_consultations_to_appointments()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    IF pg_trigger_depth() > 1 THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        UPDATE public.appointments
        SET reason = NEW.reason,
            notes = NEW.notes,
            updated_at = NEW.updated_at
        WHERE id = NEW.booking_id
          AND (
            reason IS DISTINCT FROM NEW.reason OR
            notes IS DISTINCT FROM NEW.notes
          );
    END IF;

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_telehealth_to_appointments()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
    -- Blindaje contra recursión de triggers en Strangler Fig
    IF pg_trigger_depth() > 1 THEN
        RETURN NEW;
    END IF;

    -- Sincronizar hacia appointments solo si los valores difieren (rompe bucles infinitos)
    UPDATE public.appointments
    SET vet_joined = NEW.vet_joined,
        owner_joined = NEW.owner_joined,
        modality = NEW.modality,
        is_virtual = NEW.is_virtual,
        updated_at = NOW()
    WHERE id = NEW.appointment_id
      AND (
        vet_joined IS DISTINCT FROM NEW.vet_joined
        OR owner_joined IS DISTINCT FROM NEW.owner_joined
        OR modality IS DISTINCT FROM NEW.modality
        OR is_virtual IS DISTINCT FROM NEW.is_virtual
      );

    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_fn_appointments_compat_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_is_base_table BOOLEAN;
BEGIN
    DELETE FROM public.bookings WHERE id = OLD.id;

    SELECT (table_type = 'BASE TABLE') INTO v_is_base_table
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'appointments';

    IF v_is_base_table THEN
        DELETE FROM public.appointments WHERE id = OLD.id;
    END IF;

    RETURN OLD;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_fn_appointments_compat_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_new_id UUID;
    v_is_base_table BOOLEAN;
BEGIN
    v_new_id := COALESCE(NEW.id, gen_random_uuid());

    -- 1. Insertar en tabla de dominio bookings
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
        v_new_id,
        NEW.owner_id,
        NEW.vet_id,
        NEW.pet_id,
        NEW.appointment_date,
        NEW.appointment_time,
        COALESCE(NEW.duration, 30),
        COALESCE(NEW.appointment_type, 'programada'),
        COALESCE(NEW.modality, 'presencial'),
        COALESCE(NEW.is_virtual, false),
        COALESCE(NEW.status, 'pending'),
        NEW.cancellation_reason,
        COALESCE(NEW.created_at, NOW()),
        COALESCE(NEW.updated_at, NOW())
    );

    -- 2. Insertar en tabla de dominio consultations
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
        v_new_id,
        NEW.pet_id,
        NEW.vet_id,
        COALESCE(NEW.reason, 'Consulta general'),
        NEW.notes,
        CASE 
            WHEN NEW.status = 'completed' THEN 'completed'
            WHEN NEW.status = 'cancelled' THEN 'cancelled'
            ELSE 'draft'
        END,
        COALESCE(NEW.created_at, NOW()),
        COALESCE(NEW.updated_at, NOW())
    )
    ON CONFLICT (booking_id) DO UPDATE SET
        reason = EXCLUDED.reason,
        notes = EXCLUDED.notes,
        status = EXCLUDED.status,
        updated_at = EXCLUDED.updated_at;

    -- 3. Telehealth session si es modalidad virtual
    IF (NEW.modality = 'videollamada' OR NEW.is_virtual = TRUE) THEN
        INSERT INTO public.telehealth_sessions (
            appointment_id,
            booking_id,
            modality,
            is_virtual,
            vet_joined,
            owner_joined
        ) VALUES (
            v_new_id,
            v_new_id,
            NEW.modality,
            COALESCE(NEW.is_virtual, true),
            COALESCE(NEW.vet_joined, false),
            COALESCE(NEW.owner_joined, false)
        )
        ON CONFLICT (appointment_id) DO UPDATE SET
            modality = EXCLUDED.modality,
            is_virtual = EXCLUDED.is_virtual,
            vet_joined = EXCLUDED.vet_joined,
            owner_joined = EXCLUDED.owner_joined,
            updated_at = NOW();
    END IF;

    -- 4. Coexistencia con tabla física appointments si existe como tabla base
    SELECT (table_type = 'BASE TABLE') INTO v_is_base_table
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'appointments';

    IF v_is_base_table THEN
        INSERT INTO public.appointments (
            id, owner_id, vet_id, pet_id, appointment_date, appointment_time,
            duration, appointment_type, modality, is_virtual, status,
            cancellation_reason, reason, notes, created_at, updated_at
        ) VALUES (
            v_new_id, NEW.owner_id, NEW.vet_id, NEW.pet_id, NEW.appointment_date, NEW.appointment_time,
            COALESCE(NEW.duration, 30), COALESCE(NEW.appointment_type, 'programada'), COALESCE(NEW.modality, 'presencial'),
            COALESCE(NEW.is_virtual, false), COALESCE(NEW.status, 'pending'), NEW.cancellation_reason,
            COALESCE(NEW.reason, 'Consulta general'), NEW.notes, COALESCE(NEW.created_at, NOW()), COALESCE(NEW.updated_at, NOW())
        ) ON CONFLICT (id) DO UPDATE SET
            owner_id = EXCLUDED.owner_id,
            vet_id = EXCLUDED.vet_id,
            pet_id = EXCLUDED.pet_id,
            appointment_date = EXCLUDED.appointment_date,
            appointment_time = EXCLUDED.appointment_time,
            duration = EXCLUDED.duration,
            appointment_type = EXCLUDED.appointment_type,
            modality = EXCLUDED.modality,
            is_virtual = EXCLUDED.is_virtual,
            status = EXCLUDED.status,
            cancellation_reason = EXCLUDED.cancellation_reason,
            reason = EXCLUDED.reason,
            notes = EXCLUDED.notes,
            updated_at = EXCLUDED.updated_at;
    END IF;

    NEW.id := v_new_id;
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.trg_fn_appointments_compat_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_is_base_table BOOLEAN;
BEGIN
    -- 1. Actualizar tabla bookings
    UPDATE public.bookings
    SET owner_id = NEW.owner_id,
        vet_id = NEW.vet_id,
        pet_id = NEW.pet_id,
        booking_date = NEW.appointment_date,
        booking_time = NEW.appointment_time,
        duration_minutes = COALESCE(NEW.duration, 30),
        booking_type = COALESCE(NEW.appointment_type, 'programada'),
        modality = COALESCE(NEW.modality, 'presencial'),
        is_virtual = COALESCE(NEW.is_virtual, false),
        status = COALESCE(NEW.status, 'pending'),
        cancellation_reason = NEW.cancellation_reason,
        updated_at = NOW()
    WHERE id = NEW.id;

    -- 2. Actualizar tabla consultations
    UPDATE public.consultations
    SET pet_id = NEW.pet_id,
        vet_id = NEW.vet_id,
        reason = COALESCE(NEW.reason, consultations.reason),
        notes = NEW.notes,
        status = CASE 
            WHEN NEW.status = 'completed' THEN 'completed'
            WHEN NEW.status = 'cancelled' THEN 'cancelled'
            ELSE consultations.status
        END,
        updated_at = NOW()
    WHERE booking_id = NEW.id;

    -- 3. Actualizar telehealth_sessions si es virtual
    IF (NEW.modality = 'videollamada' OR NEW.is_virtual = TRUE) THEN
        INSERT INTO public.telehealth_sessions (
            appointment_id,
            booking_id,
            modality,
            is_virtual,
            vet_joined,
            owner_joined
        ) VALUES (
            NEW.id,
            NEW.id,
            NEW.modality,
            COALESCE(NEW.is_virtual, true),
            COALESCE(NEW.vet_joined, false),
            COALESCE(NEW.owner_joined, false)
        )
        ON CONFLICT (appointment_id) DO UPDATE SET
            modality = EXCLUDED.modality,
            is_virtual = EXCLUDED.is_virtual,
            vet_joined = EXCLUDED.vet_joined,
            owner_joined = EXCLUDED.owner_joined,
            updated_at = NOW();
    END IF;

    -- 4. Coexistencia con tabla física appointments si existe como tabla base
    SELECT (table_type = 'BASE TABLE') INTO v_is_base_table
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'appointments';

    IF v_is_base_table THEN
        UPDATE public.appointments
        SET owner_id = NEW.owner_id,
            vet_id = NEW.vet_id,
            pet_id = NEW.pet_id,
            appointment_date = NEW.appointment_date,
            appointment_time = NEW.appointment_time,
            duration = COALESCE(NEW.duration, 30),
            appointment_type = COALESCE(NEW.appointment_type, 'programada'),
            modality = COALESCE(NEW.modality, 'presencial'),
            is_virtual = COALESCE(NEW.is_virtual, false),
            status = COALESCE(NEW.status, 'pending'),
            cancellation_reason = NEW.cancellation_reason,
            reason = COALESCE(NEW.reason, appointments.reason),
            notes = NEW.notes,
            updated_at = NOW()
        WHERE id = NEW.id;
    END IF;

    RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_sync_appointments_to_domains AFTER INSERT OR DELETE OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION sync_appointments_to_bookings_and_consultations();
CREATE TRIGGER trg_sync_appointments_to_telehealth AFTER INSERT OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION sync_appointments_to_telehealth();
CREATE TRIGGER trg_appointments_compat_delete INSTEAD OF DELETE ON public.appointments_compat_view FOR EACH ROW EXECUTE FUNCTION trg_fn_appointments_compat_delete();
CREATE TRIGGER trg_appointments_compat_insert INSTEAD OF INSERT ON public.appointments_compat_view FOR EACH ROW EXECUTE FUNCTION trg_fn_appointments_compat_insert();
CREATE TRIGGER trg_appointments_compat_update INSTEAD OF UPDATE ON public.appointments_compat_view FOR EACH ROW EXECUTE FUNCTION trg_fn_appointments_compat_update();
CREATE TRIGGER trg_sync_bookings_to_appointments AFTER INSERT OR DELETE OR UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION sync_bookings_to_appointments();
CREATE TRIGGER trg_sync_consultations_to_appointments AFTER UPDATE ON public.consultations FOR EACH ROW EXECUTE FUNCTION sync_consultations_to_appointments();
CREATE TRIGGER trg_sync_telehealth_to_appointments AFTER INSERT OR UPDATE ON public.telehealth_sessions FOR EACH ROW EXECUTE FUNCTION sync_telehealth_to_appointments();
