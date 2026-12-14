import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { reconcileExpiredAppointments } from '@/lib/utils/appointments-reconciliation'
import { getOwnerDashboardSummary } from '@/services/owner/dashboard'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<NextResponse> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin
    .from('profiles')
    .select('id, full_name, email, avatar_url, role')
    .eq('user_id', user.id)
    .single()

  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
  if (profile.role !== 'pet_owner') {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  await reconcileExpiredAppointments(admin, { ownerId: profile.id })

  const summary = await getOwnerDashboardSummary(admin, profile.id)

  return NextResponse.json({
    profile: {
      id: profile.id,
      full_name: profile.full_name,
      email: profile.email,
      avatar_url: profile.avatar_url,
    },
    pets: summary?.pets ?? [],
    appointmentCount: summary?.upcomingAppointments?.length ?? 0,
    unreadMessages: summary?.unreadNotificationsCount ?? 0,
  })
}
