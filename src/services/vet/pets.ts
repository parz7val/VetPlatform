import { SupabaseClient } from '@supabase/supabase-js'

export interface RawPet {
  id: string
  owner_id: string | null
  name: string
  species: string
  breed: string | null
  birth_date: string | null
  weight: number | null
  gender: string | null
  microchip: string | null
  photo_url: string | null
  assigned_vet_id: string | null
  is_active: boolean
}

export interface RawOwner {
  id: string
  full_name: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
}

export interface VetScopedPetDTO {
  id: string
  name: string
  species: string
  breed: string | null
  birth_date: string | null
  weight: number | null
  sex: string | null
  microchip: string | null
  photo_url: string | null
  owner_id: string | null
  owner: {
    id: string | null
    full_name: string | null
    email: string | null
    phone: string | null
    avatar_url: string | null
  } | null
}

export interface GetVetScopedPetsResponse {
  pets: VetScopedPetDTO[]
  vet_profile_id: string
  error?: string
}

export async function getVetScopedPets(
  supabase: SupabaseClient,
  vetId: string
): Promise<GetVetScopedPetsResponse> {
  try {
    const { data: assignedPets, error: assignedErr } = await supabase
      .from('pets')
      .select('id')
      .eq('assigned_vet_id', vetId)
      .eq('is_active', true)

    if (assignedErr) throw assignedErr

    const { data: appointmentPets, error: apptErr } = await supabase
      .from('appointments')
      .select('pet_id')
      .eq('vet_id', vetId)
      .not('pet_id', 'is', null)

    if (apptErr) throw apptErr

    const petIdSet = new Set<string>()
    assignedPets?.forEach((p) => petIdSet.add(p.id))
    appointmentPets?.forEach((a) => {
      if (a.pet_id) petIdSet.add(a.pet_id)
    })

    const targetPetIds = Array.from(petIdSet)

    if (targetPetIds.length === 0) {
      return { pets: [], vet_profile_id: vetId }
    }

    const { data: pets, error: petsErr } = await supabase
      .from('pets')
      .select('id, owner_id, name, species, breed, birth_date, weight, gender, microchip, photo_url, assigned_vet_id, is_active')
      .in('id', targetPetIds)
      .order('name')

    if (petsErr) throw petsErr

    const typedPets = (pets ?? []) as RawPet[]

    const ownerIds = Array.from(new Set(typedPets.map((p) => p.owner_id).filter(Boolean))) as string[]
    const ownerMap = new Map<string, RawOwner>()

    if (ownerIds.length > 0) {
      const { data: ownerProfiles, error: ownersErr } = await supabase
        .from('profiles')
        .select('id, full_name, email, phone, avatar_url')
        .in('id', ownerIds)

      if (!ownersErr && ownerProfiles) {
        ;(ownerProfiles as RawOwner[]).forEach((prof) => ownerMap.set(prof.id, prof))
      }
    }

    const mappedPets: VetScopedPetDTO[] = typedPets.map((p) => {
      const ownerData = p.owner_id ? ownerMap.get(p.owner_id) : null
      return {
        id: p.id,
        name: p.name,
        species: p.species,
        breed: p.breed ?? null,
        birth_date: p.birth_date ?? null,
        weight: p.weight ? Number(p.weight) : null,
        sex: p.gender ?? null,
        microchip: p.microchip ?? null,
        photo_url: p.photo_url ?? null,
        owner_id: p.owner_id ?? ownerData?.id ?? null,
        owner: ownerData
          ? {
              id: ownerData.id ?? p.owner_id ?? null,
              full_name: ownerData.full_name ?? null,
              email: ownerData.email ?? null,
              phone: ownerData.phone ?? null,
              avatar_url: ownerData.avatar_url ?? null,
            }
          : null,
      }
    })

    return { pets: mappedPets, vet_profile_id: vetId }
  } catch (err: any) {
    console.error('[getVetScopedPets] Error:', err)
    return { pets: [], vet_profile_id: vetId, error: err.message ?? 'FETCH_PETS_ERROR' }
  }
}
