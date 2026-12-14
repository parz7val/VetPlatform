import { createAdminClient } from '@/lib/supabase/admin'

export interface VetNetworkItem {
  pet_id: string | null
  pet_name: string | null
  pet_species: string | null
  pet_photo_url: string | null
  vet_profile_id: string | null
  vet_name: string | null
  vet_avatar_url: string | null
  avatar_url: string | null
  id: string | null
  full_name: string | null
  email: string | null
  clinic_name: string
  clinic_slug: string
  completed_appointments_count: number
  average_rating: number
  gender?: string | null
  review_status?: string | null
}

export async function fetchOwnerVetNetwork(
  ownerProfileId: string,
  primaryVetId: string | null
): Promise<VetNetworkItem[]> {
  const admin = createAdminClient()

  // 0. Consulta unificada optimizada mediante RPC en DB (0 N+1 trips)
  try {
    const { data: rpcData, error: rpcError } = await admin.rpc('get_owner_vet_network', {
      p_owner_id: ownerProfileId,
      p_primary_vet_id: primaryVetId
    })

    if (!rpcError && Array.isArray(rpcData) && rpcData.length > 0) {
      return rpcData as VetNetworkItem[]
    }
  } catch {
    // Fallback gracioso si la migración de la función aún no se aplica
  }

  // 1. Fetch owner's active pets
  const { data: pets, error: petsError } = await admin
    .from('pets')
    .select('id, name, species, photo_url, assigned_vet_id')
    .eq('owner_id', ownerProfileId)
    .eq('is_active', true)

  if (petsError) {
    console.error('[vetNetwork service] pets error:', petsError)
    throw petsError
  }

  // 2. Fetch owner's completed appointments
  const { data: completedAppts, error: apptsError } = await admin
    .from('appointments')
    .select('id, pet_id, vet_id')
    .eq('owner_id', ownerProfileId)
    .eq('status', 'completed')

  if (apptsError) {
    console.error('[vetNetwork service] appointments error:', apptsError)
    throw apptsError
  }

  const completedApptIds = (completedAppts ?? []).map(a => a.id)
  let ratings: any[] = []
  if (completedApptIds.length > 0) {
    const { data: ratingsData, error: ratingsError } = await admin
      .from('appointment_ratings')
      .select('appointment_id, rating')
      .eq('rated_by', 'owner')
      .in('appointment_id', completedApptIds)
    
    if (ratingsError) {
      console.error('[vetNetwork service] ratings error:', ratingsError)
    } else {
      ratings = ratingsData ?? []
    }
  }

  // 3. Compile all unique veterinarian IDs associated with this owner
  const vetIdsSet = new Set<string>()
  if (primaryVetId) {
    vetIdsSet.add(primaryVetId)
  }
  for (const pet of (pets ?? [])) {
    if (pet.assigned_vet_id) vetIdsSet.add(pet.assigned_vet_id)
  }
  for (const appt of (completedAppts ?? [])) {
    if (appt.vet_id) vetIdsSet.add(appt.vet_id)
  }
  const vetIds = Array.from(vetIdsSet)

  // 4. Fetch veterinarian profile details
  const vetsMap = new Map<string, any>()
  if (vetIds.length > 0) {
    const { data: vetProfiles, error: profilesError } = await admin
      .from('profiles')
      .select('id, full_name, avatar_url, email, gender, review_status')
      .in('id', vetIds)

    if (profilesError) {
      console.error('[vetNetwork service] profiles error:', profilesError)
    } else {
      for (const vp of (vetProfiles ?? [])) {
        vetsMap.set(vp.id, vp)
      }
    }
  }

  const network: VetNetworkItem[] = []
  const linkedVetsUsed = new Set<string>()

  // Pre-indexar ratings por appointment_id para búsquedas O(1)
  const ratingsByApptId = new Map<string, number[]>()
  for (const r of ratings) {
    if (!r.appointment_id) continue
    const list = ratingsByApptId.get(r.appointment_id) ?? []
    list.push(r.rating)
    ratingsByApptId.set(r.appointment_id, list)
  }

  // Pre-indexar citas por pet_id y vet_id para evitar escaneos lineales O(n^2) en bucles
  const apptsByPetId = new Map<string, any[]>()
  const apptsByVetId = new Map<string, any[]>()
  for (const a of (completedAppts ?? [])) {
    if (a.pet_id) {
      const pList = apptsByPetId.get(a.pet_id) ?? []
      pList.push(a)
      apptsByPetId.set(a.pet_id, pList)
    }
    if (a.vet_id) {
      const vList = apptsByVetId.get(a.vet_id) ?? []
      vList.push(a)
      apptsByVetId.set(a.vet_id, vList)
    }
  }

  function calcAvgRating(apptIds: string[]): number {
    let sum = 0
    let count = 0
    for (const id of apptIds) {
      const rList = ratingsByApptId.get(id)
      if (rList) {
        for (const r of rList) {
          sum += r
          count++
        }
      }
    }
    return count > 0 ? sum / count : 0.0
  }

  // 5. Build network items mapping pets with their veterinarians
  for (const pet of (pets ?? [])) {
    const petLinkedVetIds = new Set<string>()
    if (pet.assigned_vet_id) petLinkedVetIds.add(pet.assigned_vet_id)
    
    const petCompletedAppts = apptsByPetId.get(pet.id) ?? []
    for (const a of petCompletedAppts) {
      if (a.vet_id) petLinkedVetIds.add(a.vet_id)
    }

    if (petLinkedVetIds.size === 0) {
      network.push({
        pet_id: pet.id,
        pet_name: pet.name,
        pet_species: pet.species,
        pet_photo_url: pet.photo_url,
        vet_profile_id: null,
        vet_name: null,
        vet_avatar_url: null,
        avatar_url: null,
        id: null,
        full_name: null,
        email: null,
        clinic_name: 'Red VetPlatform',
        clinic_slug: 'red-vetplatform',
        completed_appointments_count: 0,
        average_rating: 0.0
      })
    } else {
      for (const vetId of petLinkedVetIds) {
        const vet = vetsMap.get(vetId)
        if (!vet || vet.review_status !== 'approved') continue

        linkedVetsUsed.add(vetId)

        const pairAppts = petCompletedAppts.filter(a => a.vet_id === vetId)
        const pairApptIds = pairAppts.map(a => a.id)
        const completedCount = pairAppts.length
        const avgRating = calcAvgRating(pairApptIds)

        network.push({
          pet_id: pet.id,
          pet_name: pet.name,
          pet_species: pet.species,
          pet_photo_url: pet.photo_url,
          vet_profile_id: vet.id,
          vet_name: vet.full_name,
          vet_avatar_url: vet.avatar_url,
          avatar_url: vet.avatar_url,
          id: vet.id,
          full_name: vet.full_name,
          email: vet.email,
          clinic_name: 'Red VetPlatform',
          clinic_slug: 'red-vetplatform',
          completed_appointments_count: completedCount,
          average_rating: avgRating,
          gender: vet.gender,
          review_status: vet.review_status
        })
      }
    }
  }

  // 6. Append any veterinarians (e.g. primary_vet_id) not linked to any active pet
  for (const vetId of vetIds) {
    if (!linkedVetsUsed.has(vetId)) {
      const vet = vetsMap.get(vetId)
      if (!vet || vet.review_status !== 'approved') continue

      const vetAppts = apptsByVetId.get(vetId) ?? []
      const vetApptIds = vetAppts.map(a => a.id)
      const completedCount = vetAppts.length
      const avgRating = calcAvgRating(vetApptIds)

      network.push({
        pet_id: null,
        pet_name: null,
        pet_species: null,
        pet_photo_url: null,
        vet_profile_id: vet.id,
        vet_name: vet.full_name,
        vet_avatar_url: vet.avatar_url,
        avatar_url: vet.avatar_url,
        id: vet.id,
        full_name: vet.full_name,
        email: vet.email,
        clinic_name: 'Red VetPlatform',
        clinic_slug: 'red-vetplatform',
        completed_appointments_count: completedCount,
        average_rating: avgRating,
        gender: vet.gender,
        review_status: vet.review_status
      })
    }
  }

  return network
}
