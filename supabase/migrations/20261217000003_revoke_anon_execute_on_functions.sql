-- =============================================================================
-- Migration: 20261217000003_revoke_anon_execute_on_functions.sql
-- Purpose:   Close the last anon exposure found after 20261217000002:
--            PostgreSQL grants EXECUTE on functions to PUBLIC by default, so
--            revoking only TO anon leaves the PUBLIC branch (acl "=X") intact
--            and anon can still call 47 VetPlatform functions (22 of them
--            SECURITY DEFINER: accept_invite_tx, close_appointment_transaction,
--            approve_access_request, maintenance_purge_stale_data, ...).
--
--            Rule: REVOKE EXECUTE ... FROM PUBLIC, anon on every VetPlatform
--            function and re-assert it for authenticated/service_role/postgres.
--            Trigger functions are included: PostgreSQL does NOT check the
--            EXECUTE privilege when firing a trigger, so revoking PUBLIC on
--            them is safe and removes them from the PostgREST RPC surface.
--            ubii_* functions and the frappe-lending names are NOT touched:
--            that project grants anon on them on purpose.
--
--            Idempotent: yes (REVOKE without error when already revoked).
-- =============================================================================

DO $$
DECLARE
  r RECORD;
BEGIN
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
    -- Remove the implicit PUBLIC grant (and any direct anon grant).
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon', r.sig);
    -- Re-assert the roles that must keep calling it.
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role, postgres', r.sig);
  END LOOP;
END $$;

-- Sanity: no SECURITY DEFINER VetPlatform function may remain callable by anon.
DO $$
DECLARE
  v_left INT;
BEGIN
  SELECT count(*) INTO v_left
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.prosecdef
    AND p.proname NOT LIKE 'ubii\_%'
    AND p.proname NOT LIKE '%\_ubii\_%'
    AND p.proname NOT IN ('get_bcv_rate', 'update_bcv_rate',
                          'process_binance_payment', 'get_system_setting')
    AND has_function_privilege('anon', p.oid, 'execute');
  IF v_left > 0 THEN
    RAISE EXCEPTION 'anon still has EXECUTE on % SECURITY DEFINER function(s)', v_left;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
