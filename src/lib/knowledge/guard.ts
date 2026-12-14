/**
 * guard — verificación de superadmin reutilizable para las rutas de kb.
 *
 * Sigue el patrón ya usado en el resto de rutas admin: `createClient()` (SSR,
 * cookies) resuelve el usuario autenticado y `createAdminClient()` (service
 * role) lee su rol saltándose RLS. Devuelve un resultado discriminado para que
 * el llamador responda con el `NextResponse` de error tal cual.
 */

import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export interface SuperadminContext {
  admin: SupabaseClient
  /** id de auth (auth.users.id). */
  userId: string
  /** id de la fila en `profiles` (para columnas created_by / updated_by). */
  profileId: string
}

export type GuardResult =
  | { ok: true; ctx: SuperadminContext }
  | { ok: false; response: NextResponse }

const deny = (error: string, status: number): GuardResult => ({
  ok: false,
  response: NextResponse.json({ error }, { status }),
})

export const requireSuperadmin = async (): Promise<GuardResult> => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return deny('No autorizado', 401)

  const admin = createAdminClient()
  const { data: profile, error } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (error || !profile) return deny('No autorizado', 401)
  if (profile.role !== 'superadmin') return deny('Acceso restringido a superadmin', 403)

  return { ok: true, ctx: { admin, userId: user.id, profileId: profile.id } }
}
