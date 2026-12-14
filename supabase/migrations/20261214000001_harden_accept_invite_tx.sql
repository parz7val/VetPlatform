-- Harden accept_invite_tx: prevent overwriting existing pet ownership and preserve superadmin role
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
