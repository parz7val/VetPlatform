-- =============================================================================
-- Migration: 20261217000002_cleanup_dormant_and_anon_hardening.sql
-- Purpose:   Close the three out-of-scope items flagged by the reverse
--            engineering of the local VetPlatform DB (2026-12-17):
--              1. DROP the dormant Tier-3 tables that are empty and unused.
--              2. Revoke ALL privileges from `anon` on VetPlatform's objects
--                 (NOT on the shared `ubii_*` objects: frappe-lending grants
--                 anon explicitly on its own login/OTP/KYC RPCs; revoking
--                 those would break that project's pre-login flow).
--                 Delete the `_rls_probe` scratch table.
--              3. Make VetPlatform's `authenticated` role blind to the
--                 `ubii_*` tables (frappe-lending shares this DB instance),
--                 except the ubii RPCs its PWA calls as authenticated.
--
--            Idempotent: yes (IF EXISTS / REVOKE without error).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. DROP dormant Tier-3 tables (0 rows, 0 src callers, 0 inbound FKs)
--    Verified 2026-12-17 against the live DB:
--      clinic_blocks        0 rows, 0 fk, 0 src
--      clinic_join_requests 0 rows, 0 fk, 0 src
--      clinic_tiers         0 rows, 0 fk, 0 src
--      subscription_plans   0 rows, 0 fk, 0 src
--      independent_vets     20 rows DUPLICATE of independent_vet (same
--                           user_id, 19/20 same email); nothing reads it.
--                           independent_vet is the live one (the profiles
--                           trigger only writes the singular table).
--      _rls_probe           1 row scratch table with USING (true) policies.
--
--    NOT dropped on purpose (still have code callers -> needs a refactor or
--    an owner decision, not a blind DROP):
--      independent_vet   20 rows, written by trigger
--                        trg_profiles_independent_vet_sync_{insert,update}
--                        -> dropping it breaks the profiles trigger.
--      pet_clinics       0 rows but RPC approve_access_request() INSERTs into
--                        it -> dropping it breaks that RPC.
--      maintenance_logs  0 rows but maintenance_purge_stale_data() writes it
--                        (cron) -> keep for internal audit.
-- -----------------------------------------------------------------------------

DROP TABLE IF EXISTS public.clinic_blocks CASCADE;
DROP TABLE IF EXISTS public.clinic_join_requests CASCADE;
DROP TABLE IF EXISTS public.clinic_tiers CASCADE;
DROP TABLE IF EXISTS public.subscription_plans CASCADE;
DROP TABLE IF EXISTS public.independent_vets CASCADE;
DROP TABLE IF EXISTS public._rls_probe CASCADE;

-- -----------------------------------------------------------------------------
-- 2. Revoke `anon` from VetPlatform's objects in public.
--    Audited 2026-12-17: every public API route of VetPlatform that serves
--    unauthenticated requests uses createAdminClient() (service_role), so
--    revoking anon breaks nothing there:
--      src/app/api/auth/{validate-invite,accept-invite,register,register-vet,
--                        verify-otp,resend-otp}/route.ts -> createAdminClient
--      src/app/api/auth/callback, files/download       -> cookie session
--      src/app/api/health-tips/feed                    -> createAdminClient
--    Only the 4 remaining anon-usable policies (clinic_blocks, health_tips_cms,
--    independent_vet, independent_vets) lose their anon branch; authenticated
--    policy branches are untouched.
--
--    NOT revoked: `ubii_*` tables and the ubii RPCs (get_bcv_rate,
--    update_bcv_rate, get_system_setting, get_ubii_notifications,
--    get_ubii_staff_portfolio, lookup_ubii_login_email, send_ubii_otp,
--    verify_ubii_otp, process_binance_payment, create_ubii_binance_order,
--    record_ubii_field_collection, request_ubii_loan_staff): they belong to
--    frappe-lending and that project deliberately grants anon on them
--    (000_base_schema.sql / 020_*.sql). Breaking them is not ours to do.
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  r RECORD;
BEGIN
  -- VetPlatform tables in public (exclude anything ubii_*).
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v', 'm')
      AND c.relname NOT LIKE 'ubii\_%'
      AND c.relname <> 'v_ubii_staff_directory'
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', r.relname);
  END LOOP;

  -- VetPlatform sequences.
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'S'
  LOOP
    EXECUTE format('REVOKE ALL ON SEQUENCE public.%I FROM anon', r.relname);
  END LOOP;

  -- VetPlatform functions (exclude ubii-owned ones).
  FOR r IN
    SELECT p.oid::regprocedure::text AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname NOT LIKE 'ubii\_%'
      AND p.proname NOT LIKE '%\_ubii\_%'
      AND p.proname NOT IN ('get_bcv_rate', 'update_bcv_rate',
                            'process_binance_payment', 'get_system_setting')
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon', r.sig);
  END LOOP;
END $$;

-- Default privileges: new objects created by the owner role must not be born
-- granted to anon either (this DB's default ACL grants anon arwdDxtm on every
-- new table).
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon;

-- -----------------------------------------------------------------------------
-- 3. Drop the stray ubii-targeting function that lived in this project's
--    public schema (verified not called from VetPlatform src/ and not from
--    frappe-lending's PWA/backend either):
--      mark_notifications_read(uuid, uuid[]) -> UPDATE public.ubii_notifications
--    (It was already superseded by frappe-lending's own hardened version in
--     its migration 020_*.sql, which is what whoever uses it should restore
--     from that repo if they ever need it.)
-- -----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.mark_notifications_read(uuid, uuid[]);

-- -----------------------------------------------------------------------------
-- 4. Hide the ubii_* (frappe-lending) tables from VetPlatform's authenticated
--    role. Both projects share this DB instance; verified leak 2026-12-17
--    with a VetPlatform tutor JWT (request.jwt.claims):
--      ubii_profiles       -> 458 rows readable
--      ubii_system_settings -> 5 rows readable
--      ubii_branches        -> 1 row readable
--      ubii_payment_requests / ubii_transfers -> readable (policy allows
--                              auth.uid() IS NULL or status='pending')
--    We keep `service_role` and `postgres` access (frappe-lending's backend
--    uses those), and we keep `authenticated` EXECUTE on the RPCs its PWA
--    calls as signed-in user (get_ubii_user_data, request_ubii_loan,
--    pay_ubii_installment, report_ubii_payment, submit_ubii_kyc,
--    get_ubii_notifications, lookup_ubii_login, create_ubii_binance_order,
--    etc.), but we revoke table-level ACCESS to ubii_* for authenticated.
-- -----------------------------------------------------------------------------

-- Table-level: authenticated loses access to any relname starting with ubii_
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p', 'v', 'm')
      AND c.relname LIKE 'ubii\_%'
  LOOP
    EXECUTE format('REVOKE ALL ON public.%I FROM authenticated', r.relname);
  END LOOP;

  -- The ubii view (v_ubii_staff_directory) too.
  IF EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
             WHERE n.nspname = 'public' AND c.relname = 'v_ubii_staff_directory') THEN
    REVOKE ALL ON public.v_ubii_staff_directory FROM authenticated;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 4b. Drop the leftover `anon` role from the two policies that still listed it
--     (the grant is gone, so they were already inert; this removes dead ACLs).
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
             AND tablename='independent_vet' AND policyname='independent_vet_read_public') THEN
    EXECUTE 'ALTER POLICY independent_vet_read_public ON public.independent_vet TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
             AND tablename='health_tips_cms' AND policyname='health_tips_cms_public_published') THEN
    EXECUTE 'ALTER POLICY health_tips_cms_public_published ON public.health_tips_cms TO authenticated';
  END IF;

  -- independent_vet_read_public was USING (true) for every authenticated user,
  -- exposing vet emails/phones. Nothing in src/ reads this table, and the
  -- directory uses profiles/medical_services instead. Restrict it to the vet
  -- owning the row or a superadmin (mirrors the manage_own abilities).
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public'
             AND tablename='independent_vet' AND policyname='independent_vet_read_public') THEN
    EXECUTE $p$
      ALTER POLICY independent_vet_read_public ON public.independent_vet
        TO authenticated
        USING (
          user_id = (SELECT auth.uid())
          OR id = (SELECT auth.uid())
          OR (SELECT profiles.role FROM public.profiles
              WHERE profiles.user_id = (SELECT auth.uid())) = 'superadmin'
        )
    $p$;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 5. Reload PostgREST schema cache so the changes are visible to the API
-- -----------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';
