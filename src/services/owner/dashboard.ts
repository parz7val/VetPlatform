import { SupabaseClient } from '@supabase/supabase-js'

export interface VetProfileMinimal {
  id: string
  full_name: string
  avatar_url: string | null
  specialty?: string | null
}

export interface RatingRecord {
  appointment_id: string
  rating: number
}

export interface AppointmentRecord {
  id: string
  vet_id: string | null
}

export interface VetWithStats {
  id: string
  full_name: string
  avatar_url: string | null
  specialty?: string | null
  rating: {
    average: number
    count: number
  }
}

export function calculateVetRatings(
  vetProfiles: VetProfileMinimal[],
  ratings: RatingRecord[],
  appointments: AppointmentRecord[]
): VetWithStats[] {
  const ratingMap = new Map<string, { sum: number; count: number }>()
  const apptRatingMap = new Map(ratings.map(r => [r.appointment_id, r.rating]))

  for (const appt of appointments) {
    if (!appt.vet_id) continue
    const r = apptRatingMap.get(appt.id)
    if (typeof r === 'number') {
      if (!ratingMap.has(appt.vet_id)) {
        ratingMap.set(appt.vet_id, { sum: 0, count: 0 })
      }
      const stats = ratingMap.get(appt.vet_id)!
      stats.sum += r
      stats.count += 1
    }
  }

  return vetProfiles.map(vp => {
    const stats = ratingMap.get(vp.id)
    const average = stats && stats.count > 0 ? stats.sum / stats.count : 0
    const count = stats ? stats.count : 0
    return {
      id: vp.id,
      full_name: vp.full_name,
      avatar_url: vp.avatar_url,
      specialty: vp.specialty ?? null,
      rating: { average, count }
    }
  })
}

export async function getOwnerDashboardSummary(
  supabase: SupabaseClient,
  ownerId: string
) {
  if (!ownerId) return null

  const [petsRes, apptsRes, unreadRes] = await Promise.all([
    supabase
      .from('pets')
      .select('id, name, species, breed, photo_url, weight, gender, neutered, assigned_vet_id')
      .eq('owner_id', ownerId),
    supabase
      .from('appointments')
      .select('id, appointment_date, appointment_time, status, reason, is_virtual, vet_id, pets!inner(id, name, species, photo_url, owner_id)')
      .eq('pets.owner_id', ownerId)
      .in('status', ['pending', 'confirmed'])
      .order('appointment_date', { ascending: true })
      .limit(5),
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', ownerId)
      .eq('is_read', false),
  ])

  return {
    pets: petsRes.data ?? [],
    upcomingAppointments: apptsRes.data ?? [],
    unreadNotificationsCount: unreadRes.count ?? 0,
  }
}
