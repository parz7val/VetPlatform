import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import PrimaryVetWidget from '@/components/directorio/PrimaryVetWidget'
import InteractiveVetSection from '@/components/directorio/InteractiveVetSection'
import { getLocalDateString } from '@/lib/utils/time'

export const metadata = {
  title: 'Mi Red Veterinaria',
  description: 'Gestiona tu red de veterinarios de confianza, agenda citas y consulta su disponibilidad.',
}
export const dynamic = 'force-dynamic'

function parseWkbToGeoJSON(wkbHex: string | null) {
  if (!wkbHex) return null
  try {
    const buffer = Buffer.from(wkbHex, 'hex')
    const lng = buffer.readDoubleLE(9)
    const lat = buffer.readDoubleLE(17)
    return {
      type: 'Point',
      coordinates: [lng, lat]
    }
  } catch (e) {
    console.error('Error parsing WKB:', e)
    return null
  }
}

export default async function DirectoryIndexPage({
  searchParams,
}: {
  searchParams: Promise<{
    returnToStep?: string;
    pet_id?: string;
    reason?: string;
    type?: string;
    modality?: string;
    reschedule?: string;
    back_to?: string;
  }>
}) {
  const { returnToStep, pet_id, reason, type, modality, reschedule, back_to } = await searchParams
  const isSelectionMode = !!returnToStep || !!back_to

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role, full_name, avatar_url, primary_vet_id, location')
    .eq('user_id', user.id)
    .single()

  if (!profile) redirect('/auth/login')

  const isOwner = profile.role === 'pet_owner'

  if (!isOwner) {
    redirect('/unauthorized')
  }

  // Load Primary Vet Details if configured
  let primaryVetData = null
  let upcomingAppointment = null

  if (profile.primary_vet_id) {
    const { data: vetProfile } = await admin
      .from('profiles')
      .select('id, user_id, full_name, avatar_url, email')
      .eq('id', profile.primary_vet_id)
      .maybeSingle()

    if (vetProfile) {
      const clinic = null

      // Fetch completed appointments to count ratings
      const { data: completedAppts } = await admin
        .from('appointments')
        .select('id')
        .eq('vet_id', profile.primary_vet_id)
        .eq('status', 'completed')

      let ratingAverage = 0
      let ratingCount = 0

      if (completedAppts && completedAppts.length > 0) {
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

      // Fetch next upcoming appointment
      const todayStr = getLocalDateString()
      const { data: apptRows } = await admin
        .from('appointments')
        .select('appointment_date, appointment_time')
        .eq('owner_id', profile.id)
        .eq('vet_id', profile.primary_vet_id)
        .in('status', ['confirmed', 'pending'])
        .gte('appointment_date', todayStr)
        .order('appointment_date', { ascending: true })
        .order('appointment_time', { ascending: true })
        .limit(1)
        .maybeSingle()

      if (apptRows) {
        upcomingAppointment = {
          date: apptRows.appointment_date,
          time: apptRows.appointment_time
        }
      }

      primaryVetData = {
        id: vetProfile.id,
        full_name: vetProfile.full_name,
        avatar_url: vetProfile.avatar_url,
        email: vetProfile.email,
        clinic,
        rating: {
          average: ratingAverage,
          count: ratingCount
        }
      }
    }
  }

  // Load all veterinarians for the interactive map & list
  const { data: vetProfiles } = await admin
    .from('profiles')
    .select('id, user_id, full_name, avatar_url, role, location, email, city, state, country, is_available')
    .in('role', ['veterinarian'])
    .eq('review_status', 'approved')

  const [{ data: completedAppts }, { data: allOwnerRatings }] = await Promise.all([
    admin.from('appointments').select('id, vet_id').eq('status', 'completed'),
    admin.from('appointment_ratings').select('appointment_id, rating').eq('rated_by', 'owner'),
  ])

  const vetRatingsMap: Record<string, { total: number; count: number }> = {}
  if (completedAppts && allOwnerRatings) {
    const ratingByAppt = new Map(allOwnerRatings.map(r => [r.appointment_id, r.rating]))
    for (const appt of completedAppts) {
      if (!appt.vet_id) continue
      const ratingVal = ratingByAppt.get(appt.id)
      if (typeof ratingVal === 'number') {
        if (!vetRatingsMap[appt.vet_id]) {
          vetRatingsMap[appt.vet_id] = { total: 0, count: 0 }
        }
        vetRatingsMap[appt.vet_id].total += ratingVal
        vetRatingsMap[appt.vet_id].count += 1
      }
    }
  }

  const vetsList = (vetProfiles ?? []).map(vp => {
    const ratingInfo = vetRatingsMap[vp.id] || { total: 0, count: 0 }
    const average = ratingInfo.count > 0 ? ratingInfo.total / ratingInfo.count : 0
    return {
      id: vp.id,
      user_id: vp.user_id,
      full_name: vp.full_name,
      avatar_url: vp.avatar_url,
      email: vp.email,
      role: vp.role,
      is_live: false,
      is_available: vp.is_available ?? false,
      location: parseWkbToGeoJSON(vp.location),
      clinics: 'Medicina General',
      clinic: null,
      rating: {
        average,
        count: ratingInfo.count
      },
      city: vp.city,
      state: vp.state,
      country: vp.country
    }
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <style>{`
        .directory-header {
          display: none !important;
        }
      `}</style>

      {/* Primary Vet Widget */}
      <PrimaryVetWidget
        vet={primaryVetData}
        upcomingAppointment={upcomingAppointment}
        ownerProfileId={profile.id}
      />

      {/* Interactive Veterinarians Map & List Section */}
      <InteractiveVetSection
        vets={vetsList}
        primaryVetId={profile.primary_vet_id}
        tutorLocation={parseWkbToGeoJSON(profile.location)}
        isSelectionMode={isSelectionMode}
        bookingParams={{
          returnToStep,
          pet_id,
          reason,
          type,
          modality,
          reschedule,
          back_to
        }}
      />
    </div>
  )
}

