import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'

import AgendaHome from '@/components/vet/agenda/AgendaHome'
import type { AgendaAppointment, AgendaView } from '@/components/vet/agenda/types'

import { mapAppointmentToAgenda, type RawAppointmentRow } from '@/lib/appointments/agenda-mapper'

import { getLocalDateString, addDaysToDateString } from '@/lib/utils/time'

export const dynamic = 'force-dynamic'

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id, user_id, role').eq('user_id', user.id).single()

  if (!profile || !['veterinarian'].includes(profile.role ?? '')) {
    redirect('/auth/login')
  }

  const params = await searchParams
  const targetDate = params.date ?? getLocalDateString()
  const targetView = (params.view ?? 'day') as AgendaView

  // Compute a wide 90-day window around targetDate to fetch appointments
  const cleanTargetDate = targetDate.split('T')[0]
  const startRange = addDaysToDateString(cleanTargetDate, -45)
  const endRange = addDaysToDateString(cleanTargetDate, 45)

  // Fetch all appointments for the 90-day range (including pending requests)
  let apptsQuery = admin
    .from('appointments')
    .select(`
      id, appointment_date, appointment_time, duration, reason, status,
      appointment_type, is_virtual, modality, pet_id, created_at,
      pets(name, species, photo_url),
      profiles!appointments_owner_id_fkey(id, full_name, email, avatar_url)
    `)
    .in('status', ['confirmed', 'completed', 'pending'])

  if (profile.user_id && profile.user_id !== profile.id) {
    apptsQuery = apptsQuery.or(`vet_id.eq.${profile.id},vet_id.eq.${profile.user_id}`)
  } else {
    apptsQuery = apptsQuery.eq('vet_id', profile.id)
  }

  const { data: rawAppointments } = await apptsQuery
    .or(`and(appointment_date.gte.${startRange},appointment_date.lte.${endRange}),and(appointment_type.eq.inmediata,created_at.gte.${startRange}T00:00:00Z)`)
    .order('appointment_date')
    .order('appointment_time')

  const agendaAppointments: AgendaAppointment[] = ((rawAppointments ?? []) as unknown as RawAppointmentRow[])
    .map(r => mapAppointmentToAgenda(r))

  return (
    <div style={{ width: '100%', padding: '4px 0 24px' }}>
      <Suspense fallback={<div className="vp-sk" style={{ height: 600, width: '100%' }} />}>
        <AgendaHome
          appointments={agendaAppointments}
          initialView={targetView}
          initialDate={params.date}
        />
      </Suspense>
    </div>
  )
}
