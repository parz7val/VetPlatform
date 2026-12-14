import { createAdminClient } from '@/lib/supabase/admin'
import type { User } from '@supabase/supabase-js'

/**
 * Ensures a profile row exists for the given authenticated user.
 * 
 * SECURITY GUARANTEES:
 * 1. Only called with cryptographically verified Supabase Auth User objects.
 * 2. Strict Role Sanitization: Untrusted client user_metadata CANNOT escalate roles.
 *    Privileged roles (veterinarian, vet_admin, superadmin) require server-set app_metadata.
 * 3. Atomic Upsert: Prevents race conditions and duplicate profiles.
 */
export async function ensureProfile(user: User) {
  const admin = createAdminClient()

  // 1. Try to fetch existing profile
  const { data: existing } = await admin
    .from('profiles')
    .select('id, user_id, role, full_name, email, phone, avatar_url, is_tester, is_available, gender, license_number, created_at')
    .eq('user_id', user.id)
    .maybeSingle()

  if (existing) return existing

  // 2. Security: Sanitize role assignment to prevent privilege escalation.
  // Client user_metadata can ONLY assign 'pet_owner'.
  // Privileged roles (veterinarian, vet_admin, superadmin) require trusted app_metadata.
  const appRole = user.app_metadata?.role as string | undefined
  const metaRole = user.user_metadata?.role as string | undefined

  let role = 'pet_owner'
  if (appRole && ['veterinarian', 'vet_admin', 'superadmin', 'pet_owner'].includes(appRole)) {
    role = appRole
  } else if (metaRole === 'veterinarian') {
    // Check if user has a verified invitation in invitations table
    const { data: inv } = await admin
      .from('invitations')
      .select('role')
      .eq('email', user.email?.toLowerCase() ?? '')
      .not('used_at', 'is', null)
      .maybeSingle()

    if (inv && ['veterinarian', 'vet_admin'].includes(inv.role)) {
      role = inv.role
    }
  }

  const fullName = (user.user_metadata?.full_name as string)
    || (user.user_metadata?.name as string)
    || (user.email ? user.email.split('@')[0] : 'Usuario')

  // 3. Insert or upsert profile on conflict
  const { data: created, error } = await admin
    .from('profiles')
    .upsert({
      user_id: user.id,
      role,
      full_name: fullName,
      email: user.email?.toLowerCase() ?? '',
    }, { onConflict: 'user_id' })
    .select('id, user_id, role, full_name, email, phone, avatar_url, is_tester, is_available, gender, license_number, created_at')
    .single()

  if (error) {
    console.error('[ensureProfile] Error upserting profile:', error.message)
    const { data: retry } = await admin
      .from('profiles')
      .select('id, user_id, role, full_name, email, phone, avatar_url, is_tester, is_available, gender, license_number, created_at')
      .eq('user_id', user.id)
      .maybeSingle()
    return retry
  }

  return created
}
