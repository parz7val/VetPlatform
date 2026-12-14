/**
 * Carga del contexto de mascotas para el asistente de voz.
 *
 * Devuelve lo MÍNIMO que la asistente necesita para saber de qué animal le
 * están hablando: nombre y especie. Nada de IDs, historial, tratamientos ni
 * fechas — ese material no debe salir del backend hacia el worker del agente.
 *
 * Anti-IDOR: siempre filtra por el `owner_id` de la sesión autenticada; nunca
 * acepta un identificador de mascota o de tutor que venga del cliente.
 */

import { createAdminClient } from '@/lib/supabase/admin'
import type { VoiceAgentPet } from './session'

/** Tope de mascotas cargadas; el mismo límite se aplica al serializar. */
const MAX_VOICE_PETS = 8

/**
 * `pets.species` guarda valores en inglés por constraint de la tabla, pero el
 * texto acaba dentro de un prompt en español y la asistente lo lee en voz
 * alta: sin traducir diría "Toby (dog)".
 */
const SPECIES_ES: Record<string, string> = {
  dog: 'perro',
  cat: 'gato',
  bird: 'ave',
  rabbit: 'conejo',
  other: '',
}

const toSpanishSpecies = (species: string): string =>
  SPECIES_ES[species.trim().toLowerCase()] ?? ''

/**
 * Mascotas activas del tutor. Fail-soft: ante cualquier error devuelve una
 * lista vacía y la sesión de voz arranca sin personalizar, en vez de fallar.
 */
export const loadOwnerVoicePets = async (
  ownerId: string,
): Promise<VoiceAgentPet[]> => {
  try {
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('pets')
      .select('name, species')
      .eq('owner_id', ownerId)
      .eq('is_active', true)
      .order('created_at', { ascending: true })
      .limit(MAX_VOICE_PETS)

    if (error || !data) return []

    return data
      .map((pet) => ({
        name: (pet.name ?? '').trim(),
        species: toSpanishSpecies(pet.species ?? ''),
      }))
      .filter((pet) => pet.name.length > 0)
  } catch (err) {
    console.error('[voice/pets] error cargando mascotas (fail-soft):', err)
    return []
  }
}
