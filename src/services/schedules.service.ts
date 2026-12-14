/**
 * Schedules Business Logic Service
 *
 * Patrón Controller-Service: toda la lógica de horarios residirá aquí.
 * Los Server Actions en src/app/actions/schedules.ts son thin controllers.
 *
 * Principios de Seguridad:
 *  - Anti-IDOR/BOLA: verificar vet_profile_id con la sesión activa en cada mutación.
 */
import { createClient } from '@/lib/supabase/server'

export type ScheduleBlockInput = {
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  buffer_minutes: number
  allowed_service_ids: string[] | null
}

export type Schedule = {
  id: string
  vet_profile_id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  buffer_minutes?: number | null
  is_active: boolean
  allowed_service_ids?: string[] | null
}

// ─────────────────────────────────────────────────────────────────
// Private Auth Helper
// ─────────────────────────────────────────────────────────────────

async function authenticateVet() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autorizado')

  let { data: profile } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile) {
    const role = (user.user_metadata?.role as string) || ''
    if (role === 'veterinarian') {
      profile = { id: user.id, role: 'veterinarian' }
    } else {
      throw new Error('Perfil no encontrado')
    }
  }

  if (!['veterinarian'].includes(profile.role)) throw new Error('Acceso denegado')

  return { vetId: profile.id, supabase }
}

// ─────────────────────────────────────────────────────────────────
// Service: upsertScheduleBlock
// ─────────────────────────────────────────────────────────────────

/**
 * Crear o actualizar un bloque horario de la clínica veterinaria.
 * Aplica control Anti-IDOR: verifica propiedad del vet en parámetro y en DB.
 */
export async function upsertScheduleBlock(
  input: ScheduleBlockInput,
  vetProfileId: string,
  scheduleId?: string
): Promise<{ success: true; data: Schedule } | { success: false; error: string }> {
  try {
    const { vetId, supabase } = await authenticateVet()

    // 1. Anti-IDOR: verificar coincidencia de vetProfileId con usuario en sesión
    if (vetProfileId !== vetId) {
      return { success: false, error: 'Acceso denegado: vetProfileId no coincide con la sesión' }
    }

    if (scheduleId) {
      // 2. Modo Edición — Anti-IDOR: verificar propiedad del registro existente
      const { data: existing, error: findErr } = await supabase
        .from('clinic_schedules')
        .select('id, vet_profile_id')
        .eq('id', scheduleId)
        .maybeSingle()

      if (findErr || !existing) {
        return { success: false, error: 'Bloque horario no encontrado' }
      }

      if (existing.vet_profile_id !== vetId) {
        return { success: false, error: 'Acceso denegado: el bloque pertenece a otro veterinario' }
      }

      const { data: updated, error: updateErr } = await supabase
        .from('clinic_schedules')
        .update({
          day_of_week: input.day_of_week,
          start_time: input.start_time,
          end_time: input.end_time,
          slot_duration: input.slot_duration,
          buffer_minutes: input.buffer_minutes,
          allowed_service_ids: input.allowed_service_ids,
        })
        .eq('id', scheduleId)
        .select()
        .single()

      if (updateErr) throw updateErr
      return { success: true, data: updated as Schedule }
    } else {
      // 3. Modo Creación
      const { data: inserted, error: insertErr } = await supabase
        .from('clinic_schedules')
        .insert({
          vet_profile_id: vetId,
          day_of_week: input.day_of_week,
          start_time: input.start_time,
          end_time: input.end_time,
          slot_duration: input.slot_duration,
          buffer_minutes: input.buffer_minutes,
          allowed_service_ids: input.allowed_service_ids,
          is_active: true,
        })
        .select()
        .single()

      if (insertErr) throw insertErr
      return { success: true, data: inserted as Schedule }
    }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error interno al guardar bloque horario'
    console.error('[upsertScheduleBlock] Error:', err)
    return { success: false, error: errorMsg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: toggleScheduleActive
// ─────────────────────────────────────────────────────────────────

/**
 * Activa o desactiva la disponibilidad de un bloque horario.
 * Aplica control Anti-IDOR: verifica propiedad del registro.
 */
export async function toggleScheduleActive(
  scheduleId: string
): Promise<{ success: true; isActive: boolean } | { success: false; error: string }> {
  try {
    const { vetId, supabase } = await authenticateVet()

    const { data: existing, error: findErr } = await supabase
      .from('clinic_schedules')
      .select('id, vet_profile_id, is_active')
      .eq('id', scheduleId)
      .maybeSingle()

    if (findErr || !existing) {
      return { success: false, error: 'Bloque horario no encontrado' }
    }

    if (existing.vet_profile_id !== vetId) {
      return { success: false, error: 'Acceso denegado: el bloque pertenece a otro veterinario' }
    }

    const nextState = !existing.is_active

    const { error: updateErr } = await supabase
      .from('clinic_schedules')
      .update({ is_active: nextState })
      .eq('id', scheduleId)

    if (updateErr) throw updateErr

    return { success: true, isActive: nextState }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error al cambiar estado del bloque'
    console.error('[toggleScheduleActive] Error:', err)
    return { success: false, error: errorMsg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: deleteScheduleBlock
// ─────────────────────────────────────────────────────────────────

/**
 * Elimina un bloque de disponibilidad horaria.
 * Aplica control Anti-IDOR: verifica propiedad del registro.
 */
export async function deleteScheduleBlock(
  scheduleId: string
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    const { vetId, supabase } = await authenticateVet()

    const { data: existing, error: findErr } = await supabase
      .from('clinic_schedules')
      .select('id, vet_profile_id')
      .eq('id', scheduleId)
      .maybeSingle()

    if (findErr || !existing) {
      return { success: false, error: 'Bloque horario no encontrado' }
    }

    if (existing.vet_profile_id !== vetId) {
      return { success: false, error: 'Acceso denegado: el bloque pertenece a otro veterinario' }
    }

    const { error: deleteErr } = await supabase
      .from('clinic_schedules')
      .delete()
      .eq('id', scheduleId)

    if (deleteErr) throw deleteErr

    return { success: true }
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Error al eliminar el bloque horario'
    console.error('[deleteScheduleBlock] Error:', err)
    return { success: false, error: errorMsg }
  }
}
