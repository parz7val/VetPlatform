import { createAdminClient } from '@/lib/supabase/admin'
import { getDayOfWeek } from '@/lib/utils/time'

/**
 * Verifica si existe solapamiento de horarios para el tutor, la mascota o el veterinario.
 */
export async function checkAppointmentOverlaps(
  supabase: any,
  ownerId: string,
  petId: string,
  vetId: string,
  date: string,
  time: string,
  durationMinutes: number,
  excludeApptId?: string
): Promise<{ hasOverlap: boolean; reason?: string }> {
  const cleanDate = (date || '').split('T')[0]
  if (!cleanDate || !time || cleanDate === '2000-01-01') return { hasOverlap: false }

  const [h, m] = time.split(':').map(Number)
  const reqStart = h * 60 + m
  const reqEnd = reqStart + Math.max(durationMinutes || 30, 15)

  const admin = createAdminClient()

  const dayOfWeek = getDayOfWeek(cleanDate)
  let bufferMinutes = 0
  if (dayOfWeek !== null) {
    const { data: schedule } = await admin
      .from('clinic_schedules')
      .select('buffer_minutes')
      .eq('vet_profile_id', vetId)
      .eq('day_of_week', dayOfWeek)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle()

    bufferMinutes = schedule?.buffer_minutes ?? 0
  }

  let query = admin
    .from('appointments')
    .select('id, vet_id, owner_id, pet_id, appointment_time, duration, status, created_at, appointment_services(medical_services(rest_minutes))')
    .eq('appointment_date', cleanDate)
    .in('status', ['pending', 'confirmed', 'pending_payment'])

  if (excludeApptId) {
    query = query.neq('id', excludeApptId)
  }

  const { data: existingAppts, error } = await query

  if (error) {
    console.error('[checkAppointmentOverlaps] Error al consultar citas existentes en BD:', error.message)
    return {
      hasOverlap: true,
      reason: 'No fue posible verificar la disponibilidad del horario. Por favor intenta nuevamente.'
    }
  }
  if (!existingAppts) return { hasOverlap: false }

  for (const appt of existingAppts) {
    // Si la cita está en 'pending' o 'pending_payment' y fue creada hace más de 30 minutos sin confirmarse, se considera abandonada/expirada
    if ((appt.status === 'pending' || appt.status === 'pending_payment') && appt.created_at) {
      const elapsedMs = Date.now() - new Date(appt.created_at).getTime()
      if (elapsedMs > 30 * 60 * 1000) {
        continue
      }
    }

    const [ah, am] = (appt.appointment_time || '00:00').substring(0, 5).split(':').map(Number)
    const apptStart = ah * 60 + am
    const isVetAppt = appt.vet_id === vetId

    const apptServices = (appt.appointment_services as any[]) || []
    const serviceRestMax = apptServices.reduce((max, s) => {
      const rest = s.medical_services?.rest_minutes ?? 0
      return Math.max(max, rest)
    }, 0)

    const effectiveRest = Math.max(bufferMinutes, serviceRestMax)
    const apptEnd = apptStart + Math.max(appt.duration || 30, 15) + effectiveRest

    // Regla matemática de solapamiento: reqStart < apptEnd && (reqEnd + effectiveRest) > apptStart
    if (reqStart < apptEnd && (reqEnd + effectiveRest) > apptStart) {
      if (appt.owner_id === ownerId && appt.pet_id === petId) {
        return { hasOverlap: true, reason: 'Ya tienes una cita agendada para esta mascota en este mismo horario.' }
      }
      if (isVetAppt) {
        return { hasOverlap: true, reason: 'El horario seleccionado ya no está disponible para este veterinario. Por favor selecciona otro turno.' }
      }
      return { hasOverlap: true, reason: 'El horario seleccionado coincide con otra de tus citas.' }
    }
  }

  return { hasOverlap: false }
}
