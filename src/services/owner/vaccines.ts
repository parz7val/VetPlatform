import { SupabaseClient } from '@supabase/supabase-js'
import { getLocalDateString } from '@/lib/utils/time'

export interface VaccineInput {
  pet_id: string
  vaccine_name: string
  application_date?: string | null
  next_due_date?: string | null
  lot?: string | null
  notes?: string | null
}

export interface VaccineRecordResult {
  id: string
  created_at: string
  visit_date?: string
  applied_date?: string
  next_due_date?: string | null
  type?: string
  title?: string
  lot?: string | null
  vaccines?: any[]
  notes?: string | null
  profiles?: { full_name: string } | null
}

export async function registerOwnerVaccine(
  supabase: SupabaseClient,
  ownerId: string,
  input: VaccineInput
): Promise<VaccineRecordResult | null> {
  if (!ownerId || !input.pet_id || !input.vaccine_name) return null

  // Anti-BOLA: Verify pet ownership before registering vaccine
  const { data: pet, error: petErr } = await supabase
    .from('pets')
    .select('id, owner_id')
    .eq('id', input.pet_id)
    .single()

  if (petErr || !pet || pet.owner_id !== ownerId) {
    console.error('[registerOwnerVaccine] Anti-BOLA check failed or pet not found')
    return null
  }

  const appDate = input.application_date?.trim() || getLocalDateString(new Date(), 'Europe/Madrid')
  const notesParts = [
    '[DECLARACION_TUTOR]',
    input.notes?.trim() || null,
    input.lot?.trim() ? `Lote: ${input.lot.trim()}` : null,
    input.next_due_date?.trim() ? `Próxima dosis: ${input.next_due_date.trim()}` : null,
  ].filter(Boolean)

  const vaccineItem = {
    name: input.vaccine_name.trim(),
    lot: input.lot?.trim() || '',
    next_date: input.next_due_date?.trim() || '',
  }

  const { data, error } = await supabase
    .from('medical_records')
    .insert({
      pet_id: input.pet_id,
      vet_id: null,
      type: 'vaccine',
      title: input.vaccine_name.trim(),
      visit_date: appDate,
      applied_date: appDate,
      next_due_date: input.next_due_date?.trim() || null,
      lot: input.lot?.trim() || null,
      vaccines: [vaccineItem],
      notes: notesParts.join(' | '),
      reason: 'Vacunación declarada por tutor',
      is_published: true,
      created_at: new Date().toISOString(),
    })
    .select('id, created_at')
    .single()

  if (error || !data) {
    console.error('[registerOwnerVaccine] Failed to insert vaccine record:', error?.message)
    return null
  }

  return {
    id: data.id,
    created_at: data.created_at,
    visit_date: appDate,
    applied_date: appDate,
    next_due_date: input.next_due_date?.trim() || null,
    type: 'vaccine',
    title: input.vaccine_name.trim(),
    lot: input.lot?.trim() || null,
    vaccines: [vaccineItem],
    notes: notesParts.join(' | '),
    profiles: { full_name: 'Tutor' },
  }
}
