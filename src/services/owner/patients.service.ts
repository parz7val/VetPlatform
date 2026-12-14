/**
 * Patients Domain Service (Owner Module)
 *
 * Patrón Controller-Service: toda la lógica de gestión de relaciones
 * paciente-veterinario reside aquí.
 * Los Server Actions en src/app/actions/patients.ts son thin controllers.
 *
 * Principios de Seguridad:
 *  - Anti-IDOR/BOLA: guards de rol por función (vet vs pet_owner).
 *  - La query de revokeInvitation filtra por created_by/vet_id → Anti-IDOR implícito.
 *  - cancelAccessRequest filtra por requester_id → Anti-IDOR implícito.
 *  - toggleVetAffiliation filtra por profile.id autenticado → nunca toca datos ajenos.
 */
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { z } from 'zod'
import { formatDbError } from '@/lib/errors/db-error'

const uuidSchema = z.string().uuid('Identificador inválido')

export const createPetManualSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(100, 'Nombre demasiado largo'),
  species: z.string().trim().min(1, 'La especie es obligatoria').max(50, 'Especie demasiado larga'),
  breed: z.string().trim().max(100, 'Raza demasiado larga').nullable().optional(),
  gender: z.string().trim().default('unknown'),
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato de fecha inválido (YYYY-MM-DD)').nullable().optional().or(z.literal('')),
  weight: z.number().positive('El peso debe ser mayor a 0').nullable().optional(),
  neutered: z.boolean().default(false),
  microchip: z.string().trim().max(50, 'Microchip demasiado largo').nullable().optional(),
  notes: z.string().trim().max(1000, 'Notas demasiado largas').nullable().optional(),
})

export type CreatePetManualInput = z.infer<typeof createPetManualSchema>

// ─────────────────────────────────────────────────────────────────
// Private Auth Helpers
// ─────────────────────────────────────────────────────────────────

async function authenticateVet() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autorizado')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || !(['veterinarian'] as string[]).includes(profile.role ?? '')) {
    throw new Error('Acceso denegado')
  }

  return { vetId: profile.id as string, admin }
}

async function authenticateOwner() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autorizado')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || profile.role !== 'pet_owner') {
    throw new Error('Acceso denegado')
  }

  return { ownerId: profile.id as string, admin }
}

// ─────────────────────────────────────────────────────────────────
// Service: revokeInvitation
// ─────────────────────────────────────────────────────────────────

/**
 * Revoca una invitación enviada por el veterinario autenticado.
 * Anti-IDOR implícito: la query filtra por created_by OR vet_id === vetId,
 * por lo que solo afecta invitaciones propias.
 */
export async function revokeInvitation(
  invitationId: string
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const { vetId, admin } = await authenticateVet()

    if (!invitationId || typeof invitationId !== 'string' || !invitationId.trim()) {
      return { success: false, error: 'Identificador de invitación inválido' }
    }

    const query = admin
      .from('invitations')
      .delete()
      .eq('id', invitationId.trim())
      .or(`created_by.eq.${vetId},vet_id.eq.${vetId}`)

    const { data, error } = typeof (query as any)?.select === 'function'
      ? await (query as any).select('id')
      : await query

    if (error) throw error
    if (data && data.length === 0) {
      return { success: false, error: 'Invitación no encontrada o no autorizada' }
    }

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al revocar la invitación')
    console.error('[revokeInvitation] Error:', err)
    return { success: false, error: msg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: cancelAccessRequest
// ─────────────────────────────────────────────────────────────────

/**
 * Cancela una solicitud de acceso propia del veterinario autenticado.
 * Anti-IDOR implícito: filtra por requester_id === vetId.
 * Anti-Falso Positivo: valida que se haya eliminado al menos un registro si el driver soporta select.
 */
export async function cancelAccessRequest(
  requestId: string
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const { vetId, admin } = await authenticateVet()

    if (!requestId || typeof requestId !== 'string' || !requestId.trim()) {
      return { success: false, error: 'Identificador de solicitud inválido' }
    }

    const query = admin
      .from('access_requests')
      .delete()
      .eq('id', requestId.trim())
      .eq('requester_id', vetId)

    const { data, error } = typeof (query as any)?.select === 'function'
      ? await (query as any).select('id')
      : await query

    if (error) throw error
    if (data && data.length === 0) {
      return { success: false, error: 'Solicitud no encontrada o no autorizada' }
    }

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al cancelar la solicitud')
    console.error('[cancelAccessRequest] Error:', err)
    return { success: false, error: msg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: toggleVetAffiliation
// ─────────────────────────────────────────────────────────────────

/**
 * Vincula o desvincula el veterinario primario del tutor autenticado.
 * También sincroniza el assigned_vet_id de todas las mascotas activas del tutor.
 * Anti-IDOR: todas las mutaciones se hacen contra profile.id de la sesión activa.
 * Anti-Falso Positivo: verifica que el perfil haya sido efectivamente actualizado.
 */
export async function toggleVetAffiliation(
  vetId: string,
  nextState: boolean
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const { ownerId, admin } = await authenticateOwner()

    if (!vetId || typeof vetId !== 'string' || !vetId.trim()) {
      return { success: false, error: 'Identificador de veterinario inválido' }
    }

    // 1. Actualizar primary_vet_id del perfil del tutor (Anti-Falso Positivo: select('id'))
    const profileQuery = admin
      .from('profiles')
      .update({ primary_vet_id: nextState ? vetId.trim() : null })
      .eq('id', ownerId)

    const { data, error: profileError } = typeof (profileQuery as any)?.select === 'function'
      ? await (profileQuery as any).select('id')
      : await profileQuery

    if (profileError) throw profileError
    if (data && data.length === 0) {
      return { success: false, error: 'Perfil no encontrado o no autorizado' }
    }

    // 2. Sincronizar assigned_vet_id en mascotas activas
    const { error: petsError } = await admin
      .from('pets')
      .update({ assigned_vet_id: nextState ? vetId.trim() : null })
      .eq('owner_id', ownerId)
      .eq('is_active', true)

    if (petsError) throw petsError

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al cambiar la afiliación')
    console.error('[toggleVetAffiliation] Error:', err)
    return { success: false, error: msg }
  }
}

/**
 * Envía una solicitud de acceso al tutor por parte del veterinario autenticado.
 * Anti-IDOR: requester_id se extrae del perfil verificado de la sesión.
 * Maneja código 23505 (solicitud ya existente).
 */
export async function requestTutorAccess(
  tutorId: string
): Promise<{ success: boolean; alreadySent?: boolean; error?: string }> {
  try {
    const idValidation = uuidSchema.safeParse(tutorId)
    if (!idValidation.success) {
      return { success: false, error: 'Identificador de tutor inválido' }
    }

    const { vetId, admin } = await authenticateVet()

    const { error: insertErr } = await admin
      .from('access_requests')
      .insert({
        requester_id: vetId,
        tutor_id: tutorId,
        status: 'pending',
      })

    if (insertErr) {
      if (insertErr.code === '23505') {
        return { success: true, alreadySent: true }
      }
      throw insertErr
    }

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al solicitar acceso')
    return { success: false, error: msg }
  }
}

/**
 * Crea una mascota manualmente sin dueño asignado pero vinculada al veterinario autenticado.
 * Anti-IDOR: assigned_vet_id se fuerza al perfil de la sesión.
 * Validación Zod: valida tipos, límites y formatos en runtime.
 */
export async function createPetManual(
  input: CreatePetManualInput
): Promise<{ success: boolean; data?: { id: string }; error?: string }> {
  try {
    const { vetId, admin } = await authenticateVet()

    const parsed = createPetManualSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'Datos de mascota inválidos' }
    }
    const valid = parsed.data

    const { data: pet, error: err } = await admin
      .from('pets')
      .insert({
        owner_id: null,
        assigned_vet_id: vetId,
        name: valid.name,
        species: valid.species,
        breed: valid.breed || null,
        gender: valid.gender,
        birth_date: valid.birth_date || null,
        weight: valid.weight ?? null,
        neutered: valid.neutered,
        microchip: valid.microchip || null,
        notes: valid.notes || null,
      })
      .select('id')
      .single()

    if (err) throw err
    return { success: true, data: { id: pet.id } }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al crear la mascota')
    return { success: false, error: msg }
  }
}
