import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin
    .from('profiles').select('id, role').eq('user_id', user.id).single()
  if (!profile || !['veterinarian'].includes(profile.role)) {
    return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
  }

  const { data: schedules } = await admin
    .from('clinic_schedules')
    .select('id, day_of_week, start_time, end_time, slot_duration, is_active')
    .eq('vet_profile_id', profile.id)
    .eq('is_active', true)
    .order('day_of_week').order('start_time')

  return NextResponse.json({ schedules: schedules ?? [] })
}
