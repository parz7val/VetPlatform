import { SupabaseClient } from '@supabase/supabase-js'

export interface OwnerPetDTO {
  id: string
  name: string
  species: string
  breed: string | null
  birth_date: string | null
  weight: number | null
  photo_url: string | null
  gender: string | null
  neutered: boolean | null
  owner_id: string
  assigned_vet_id?: string | null
}

export interface CreatePetInput {
  name: string
  species: string
  breed?: string | null
  birth_date?: string | null
  weight?: number | null
  gender?: string | null
  neutered?: boolean | null
  assigned_vet_id?: string | null
}

export async function getOwnerPets(
  supabase: SupabaseClient,
  ownerId: string
): Promise<OwnerPetDTO[]> {
  if (!ownerId) return []

  const { data, error } = await supabase
    .from('pets')
    .select('id, name, species, breed, birth_date, weight, photo_url, gender, neutered, owner_id, assigned_vet_id')
    .eq('owner_id', ownerId)
    .order('name')

  if (error) {
    console.error('[getOwnerPets] Database query failed:', error.message)
    return []
  }

  return (data as OwnerPetDTO[]) ?? []
}

export async function createOwnerPet(
  supabase: SupabaseClient,
  ownerId: string,
  input: CreatePetInput
): Promise<{ pet_id: string } | null> {
  if (!ownerId || !input.name || !input.species) return null

  const { data, error } = await supabase
    .from('pets')
    .insert({
      owner_id: ownerId,
      name: input.name,
      species: input.species,
      breed: input.breed ?? null,
      birth_date: input.birth_date ?? null,
      weight: input.weight ?? null,
      gender: input.gender ?? null,
      neutered: input.neutered ?? false,
      assigned_vet_id: input.assigned_vet_id ?? null,
    })
    .select('id')
    .single()

  if (error || !data) {
    console.error('[createOwnerPet] Failed to insert pet:', error?.message)
    return null
  }

  return { pet_id: data.id }
}
