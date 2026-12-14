import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import ConsultationWorkspaceClient from './ConsultationWorkspaceClient'
import type { AppointmentWithRelations } from '@/types'
import { formatDate } from '@/lib/utils/date'

export default async function ConsultationWorkspacePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) redirect('/auth/login')

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role, full_name').eq('user_id', user.id).single()
  if (!profile || !['veterinarian'].includes(profile.role ?? '')) {
    redirect('/vet/dashboard')
  }

  // Fetch the appointment — single-tenant: filter by vet_id at query level
  const { data: appt, error: apptError } = await admin.from('appointments')
    .select(`
      *,
      pets(id, name, species, breed, weight, photo_url),
      profiles!appointments_owner_id_fkey(id, full_name, email, avatar_url)
    `)
    .eq('id', id)
    .eq('vet_id', profile.id)
    .single()

  if (apptError || !appt) notFound()

  // Secondary auth check: superadmin can access any appointment
  if (appt.vet_id !== profile.id && profile.role !== 'superadmin') {
    redirect('/vet/dashboard')
  }

  const rawDate = appt.appointment_date as string | null
  const isPlaceholderOrEmpty = !rawDate || rawDate <= '2000-01-01'
  const effectiveDate = isPlaceholderOrEmpty
    ? (appt.created_at ? new Date(appt.created_at) : new Date())
    : rawDate

  const dateStr = formatDate(effectiveDate, 'full')

  return (
    <ConsultationWorkspaceClient
      appointment={appt as AppointmentWithRelations & typeof appt}
      dateLabel={dateStr}
      vetId={profile.id}
      vetName={profile.full_name ?? ''}
    />
  )
}
