import { createClient } from '@/lib/supabase/server'

/**
 * Authenticates veterinarian using session-scoped RLS client.
 * Returns vetId, admin (Supabase client), and profile location.
 */
export async function authenticateVet() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('No autorizado')

  let { data: profile } = await supabase
    .from('profiles')
    .select('id, role, location')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile) {
    const role = (user.user_metadata?.role as string) || ''
    if (role === 'veterinarian') {
      profile = { id: user.id, role: 'veterinarian', location: null }
    } else {
      throw new Error('Perfil no encontrado')
    }
  }

  if (!['veterinarian'].includes(profile.role)) throw new Error('Acceso denegado')

  return { vetId: profile.id, admin: supabase, profileLocation: profile.location }
}

/**
 * Recalculates real total in cents and float units strictly server-side
 * from appointment_services snapshots to enforce Anti-Tampering invariant.
 */
export function calculateAppointmentSnapshotTotal(servicesData: Array<{ price_snapshot: number | string }>) {
  let realTotalCents = 0
  for (const s of servicesData) {
    realTotalCents += Math.round(Number(s.price_snapshot) * 100)
  }
  const realTotal = realTotalCents / 100
  return { realTotalCents, realTotal }
}
