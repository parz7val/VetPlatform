import { SupabaseClient } from '@supabase/supabase-js'

export async function createOwnerObservation(
  supabase: SupabaseClient,
  ownerId: string,
  petId: string,
  content: string
): Promise<{ id: string; created_at: string } | null> {
  if (!ownerId || !petId || !content?.trim()) return null

  // Anti-BOLA: Verify pet ownership
  const { data: pet, error: petErr } = await supabase
    .from('pets')
    .select('id, owner_id')
    .eq('id', petId)
    .single()

  if (petErr || !pet || pet.owner_id !== ownerId) {
    console.error('[createOwnerObservation] Anti-BOLA check failed')
    return null
  }

  const { data, error } = await supabase
    .from('medical_records')
    .insert({
      pet_id: petId,
      vet_id: null,
      type: 'observation',
      title: 'Observación del tutor',
      notes: content.trim(),
    })
    .select('id, created_at')
    .single()

  if (error || !data) {
    console.error('[createOwnerObservation] Failed to insert observation record:', error?.message)
    return null
  }

  return data
}
