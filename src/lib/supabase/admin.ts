import { createClient } from '@supabase/supabase-js'

// Cliente con service role — solo usar en Server Components / API Routes
// Bypasa RLS completamente
export function createAdminClient() {
  return createClient(
    process.env.SUPABASE_INTERNAL_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  )
}
