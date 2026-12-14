import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import ClientPage from './ClientPage'
import type { OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { classifyForOwner } from '@/lib/appointments/owner-classify'

export const metadata = { title: 'Detalle de Cita' }
export const dynamic = 'force-dynamic'

export default async function AppointmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { id } = await params

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('id, role').eq('user_id', user.id).single()
  if (!profile) redirect('/auth/login')

  const { data: appt, error } = await admin
    .from('appointments')
    .select(`
      id, owner_id, pet_id, appointment_date, appointment_time, status,
      is_virtual, reason, modality, appointment_type,
      notes, cancellation_reason, created_at, vet_id, duration,
      pets(name, species, breed, photo_url, owner_id, assigned_vet_id)
    `)
    .eq('id', id)
    .single()

  if (error || !appt) {
    notFound()
  }

  // Security check: must be owner of appointment or owner of pet (Anti-BOLA)
  const isAppointmentOwner = appt.owner_id === profile.id || appt.owner_id === user.id
  const isPetOwner = (appt.pets as any)?.owner_id === profile.id || (appt.pets as any)?.owner_id === user.id

  if (!isAppointmentOwner && !isPetOwner) {
    notFound()
  }

  // Fetch vet profile if vet_id or pets.assigned_vet_id exists
  let vetProfile = null
  const resolvedVetId = appt.vet_id || (appt.pets as any)?.assigned_vet_id
  if (resolvedVetId) {
    const { data: vp } = await admin.from('profiles').select('full_name, avatar_url, role, gender').eq('id', resolvedVetId).single()
    if (vp) vetProfile = vp
  }

  // Fetch conversation if any
  let conversationId = null
  const { data: conv } = await admin
    .from('conversations')
    .select('id')
    .eq('metadata->>appointment_id', id)
    .limit(1)
    .maybeSingle()
  
  if (conv) conversationId = conv.id

  // Fetch appointment services
  const { data: servicesData } = await admin
    .from('appointment_services')
    .select(`
      price_snapshot,
      medical_services(name, duration_minutes, cancellation_policy)
    `)
    .eq('appointment_id', id)

  const services = (servicesData ?? []).map((s: any) => ({
    name: s.medical_services?.name ?? 'Servicio',
    duration_minutes: s.medical_services?.duration_minutes ?? 30,
    price: s.price_snapshot ?? 0,
    cancellation_policy: s.medical_services?.cancellation_policy ?? '2h',
  }))

  const appointment: OwnerCalendarAppointment = {
    ...appt,
    pets: appt.pets as any,
    clinics: null,
    vet_profile: vetProfile,
    conversationId,
    services,
    dynamicStatus: classifyForOwner(appt, new Date())
  }

  return <ClientPage appointment={appointment} />
}
