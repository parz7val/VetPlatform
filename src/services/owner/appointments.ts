import { SupabaseClient } from '@supabase/supabase-js'

export interface AppointmentServiceItem {
  name: string
  duration_minutes: number
  price: number
  cancellation_policy: string
}

export interface AppointmentDetailDTO {
  id: string
  appointment_date: string
  appointment_time: string
  status: string
  is_virtual: boolean
  reason: string | null
  modality: string | null
  appointment_type: string | null
  notes: string | null
  cancellation_reason: string | null
  created_at: string
  vet_id: string | null
  duration: number | null
  pets: {
    name: string
    species: string
    breed: string | null
    photo_url: string | null
    owner_id: string
    assigned_vet_id: string | null
  } | null
  vet_profile: {
    full_name: string
    avatar_url: string | null
    role: string
  } | null
  conversationId: string | null
  services: AppointmentServiceItem[]
}

export async function getOwnerAppointmentDetail(
  supabase: SupabaseClient,
  ownerId: string,
  appointmentId: string
): Promise<AppointmentDetailDTO | null> {
  if (!ownerId || !appointmentId) return null

  const { data: appt, error } = await supabase
    .from('appointments')
    .select(`
      id, appointment_date, appointment_time, status,
      is_virtual, reason, modality, appointment_type,
      notes, cancellation_reason, created_at, vet_id, duration,
      pets(name, species, breed, photo_url, owner_id, assigned_vet_id)
    `)
    .eq('id', appointmentId)
    .single()

  if (error || !appt) return null

  const pet = Array.isArray(appt.pets) ? appt.pets[0] : appt.pets

  // Anti-BOLA check: verify pet ownership strictly
  if (!pet || pet.owner_id !== ownerId) {
    console.error('[getOwnerAppointmentDetail] Access denied: appointment does not belong to owner')
    return null
  }

  let vetProfile = null
  const resolvedVetId = appt.vet_id || pet.assigned_vet_id
  if (resolvedVetId) {
    const { data: vp } = await supabase
      .from('profiles')
      .select('full_name, avatar_url, role')
      .eq('id', resolvedVetId)
      .single()
    if (vp) vetProfile = vp
  }

  let conversationId = null
  const { data: conv } = await supabase
    .from('conversations')
    .select('id')
    .eq('metadata->>appointment_id', appointmentId)
    .limit(1)
    .maybeSingle()

  if (conv) conversationId = conv.id

  const { data: servicesData } = await supabase
    .from('appointment_services')
    .select(`
      price_snapshot,
      medical_services(name, duration_minutes, cancellation_policy)
    `)
    .eq('appointment_id', appointmentId)

  const services: AppointmentServiceItem[] = (servicesData ?? []).map((s: any) => ({
    name: s.medical_services?.name ?? 'Servicio',
    duration_minutes: s.medical_services?.duration_minutes ?? 30,
    price: s.price_snapshot ?? 0,
    cancellation_policy: s.medical_services?.cancellation_policy ?? '2h',
  }))

  return {
    ...appt,
    pets: pet,
    vet_profile: vetProfile,
    conversationId,
    services,
  }
}
