import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import VetProfileClient from './VetProfileClient'
import { mapSchedulesToDashboardView } from '@/lib/schedule/schedule-mapper'

export const metadata = {
  title: 'Perfil del Veterinario',
  description: 'Consulta el perfil profesional, especialidades, disponibilidad y servicios del veterinario en VetPlatform.',
}
export const dynamic = 'force-dynamic'

export default async function VetPublicProfilePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!id) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  // Get current authenticated owner's profile
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role, primary_vet_id')
    .eq('user_id', user.id)
    .single()

  if (!profile || !['pet_owner', 'veterinarian'].includes(profile.role)) {
    redirect('/unauthorized')
  }

  // Fetch veterinarian profile
  const { data: vetProfile } = await admin
    .from('profiles')
    .select('id, user_id, full_name, avatar_url, email, role, city, state, country, gender, review_status')
    .eq('id', id)
    .in('role', ['veterinarian'])
    .maybeSingle()

  // Bloqueo de seguridad: No permitir ver perfiles que no estén aprobados
  // Esto evita que alguien ingrese por URL directa al perfil de un vet no verificado.
  if (!vetProfile || vetProfile.review_status !== 'approved') {
    notFound()
  }

  // Fetch vet clinic info
  const clinic = null

  // Fetch completed appointments, calculate ratings and unique pets count
  const { data: completedAppts } = await admin
    .from('appointments')
    .select('id, pet_id')
    .eq('vet_id', id)
    .eq('status', 'completed')

  let ratingAverage = 0
  let ratingCount = 0
  let petsAttendedCount = 0

  if (completedAppts && completedAppts.length > 0) {
    petsAttendedCount = new Set(completedAppts.map(a => a.pet_id).filter(Boolean)).size
    const apptIds = completedAppts.map(a => a.id)
    const { data: ratingRows } = await admin
      .from('appointment_ratings')
      .select('rating')
      .eq('rated_by', 'owner')
      .in('appointment_id', apptIds)

    if (ratingRows && ratingRows.length > 0) {
      ratingCount = ratingRows.length
      ratingAverage = ratingRows.reduce((sum, r) => sum + r.rating, 0) / ratingCount
    }
  }

  // Fetch colleague status if viewer is a veterinarian
  let isColleague = false
  if (profile.role === 'veterinarian') {
    const { data: teamRow } = await admin
      .from('vet_team_member')
      .select('id')
      .or(`and(owner_vet_id.eq.${profile.id},member_vet_id.eq.${id}),and(owner_vet_id.eq.${id},member_vet_id.eq.${profile.id})`)
      .maybeSingle()
    isColleague = !!teamRow
  }

  // Fetch active medical services for the veterinarian
  const { data: dbServices } = await admin
    .from('medical_services')
    .select('id, name, description, price, duration_minutes, modality, clinical_category, is_bundleable, is_home_service, is_emergency, cancellation_policy')
    .eq('vet_id', id)
    .eq('is_active', true)
    .order('name')

  const services = (dbServices || []).map((s: any) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    price: Number(s.price),
    duration_minutes: s.duration_minutes,
    modality: s.modality,
    clinical_category: s.clinical_category || null,
    is_bundleable: s.is_bundleable ?? true,
    is_home_service: s.is_home_service ?? false,
    is_emergency: s.is_emergency ?? false,
    cancellation_policy: s.cancellation_policy ?? '2h'
  }))

  const vetData = {
    id: vetProfile.id,
    full_name: vetProfile.full_name,
    avatar_url: vetProfile.avatar_url,
    email: vetProfile.email,
    clinic,
    rating: {
      average: ratingAverage,
      count: ratingCount
    },
    city: vetProfile.city,
    state: vetProfile.state,
    country: vetProfile.country,
    gender: vetProfile.gender
  }

  // Fetch veterinarian schedules
  const { data: dbSchedules } = await admin
    .from('clinic_schedules')
    .select('day_of_week, start_time, end_time, is_active')
    .eq('vet_profile_id', id)
    .eq('is_active', true)

  const schedules = mapSchedulesToDashboardView(dbSchedules)

  const isPrimary = profile.primary_vet_id === id

  return (
    <VetProfileClient
      vet={vetData}
      services={services}
      initialIsPrimary={isPrimary}
      ownerProfileId={profile.role === 'pet_owner' ? profile.id : ''}
      viewerRole={profile.role as 'pet_owner' | 'veterinarian'}
      initialIsColleague={isColleague}
      petsAttended={petsAttendedCount}
      viewerProfileId={profile.id}
      schedules={schedules}
    />
  )
}
