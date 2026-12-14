import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { acquireAppointmentLock, releaseAppointmentLock } from '@/lib/cache/appointmentLock'
import { checkAppointmentOverlaps } from './overlaps.service'
import { isAppointmentPastOrFuture } from '@/lib/utils/time'

/**
 * Permite al tutor o veterinario reprogramar una cita para un horario futuro.
 * Requiere al menos 2 horas de anticipación (RPC check).
 */
export async function rescheduleAppointment(apptId: string, date: string, time: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient?.() || supabase
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (profErr || !profile) {
      return { success: false, error: 'Perfil no encontrado' }
    }

    const cleanDate = (date || '').split('T')[0]
    const cleanTime = (time || '').slice(0, 5)

    if (isAppointmentPastOrFuture(cleanDate, cleanTime, new Date(), 'Europe/Madrid') === 'past') {
      return { success: false, error: 'La nueva fecha/hora debe ser futura' }
    }

    const { data: existingAppt, error: apptErr } = await admin
      .from('appointments')
      .select('id, owner_id, pet_id, vet_id, duration, appointment_date, appointment_time, appointment_type, status')
      .eq('id', apptId)
      .maybeSingle()

    if (apptErr || !existingAppt) return { success: false, error: 'Cita no encontrada' }

    const isApptOwner = existingAppt.owner_id === profile.id || existingAppt.owner_id === user.id
    const isApptVet   = existingAppt.vet_id === profile.id || existingAppt.vet_id === user.id

    if (!isApptOwner && !isApptVet) {
      return { success: false, error: 'Acceso denegado: no tienes permisos sobre esta cita' }
    }

    if (existingAppt.appointment_type === 'inmediata') {
      return { success: false, error: 'Las videollamadas inmediatas no se pueden reprogramar' }
    }

    const { data: canReschedule, error: checkErr } = await admin.rpc('check_appointment_time_diff', {
      p_appointment_id: apptId,
      p_min_hours: 2
    })

    if (checkErr || !canReschedule) {
      return { success: false, error: 'No se puede reprogramar con menos de 2 horas de anticipación' }
    }

    const lock = await acquireAppointmentLock(
      existingAppt.vet_id,
      cleanDate,
      cleanTime,
      existingAppt.owner_id,
      30
    )

    if (!lock.acquired && lock.reason === 'locked') {
      return { success: false, error: 'Este turno está siendo reservado en este momento. Por favor selecciona otro o reintenta en unos segundos.' }
    }

    try {
      const overlapCheck = await checkAppointmentOverlaps(
        admin,
        existingAppt.owner_id,
        existingAppt.pet_id,
        existingAppt.vet_id,
        cleanDate,
        cleanTime,
        existingAppt.duration || 30,
        apptId
      )
      if (overlapCheck.hasOverlap) {
        return { success: false, error: overlapCheck.reason || 'El nuevo horario ya se encuentra ocupado.' }
      }

      const { data, error } = await admin
        .from('appointments')
        .update({
          appointment_date: cleanDate,
          appointment_time: cleanTime,
          status:           'pending',
          updated_at:       new Date().toISOString(),
        })
        .eq('id', apptId)
        .in('status', ['pending', 'confirmed'])
        .select('id')

      if (error)                  return { success: false, error: error.message }
      if (!data || !data.length)  return { success: false, error: 'Cita no editable' }

      return { success: true }
    } finally {
      await releaseAppointmentLock(existingAppt.vet_id, cleanDate, cleanTime, existingAppt.owner_id)
    }
  } catch (err: any) {
    console.error('[rescheduleAppointment] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

/**
 * Permite al veterinario (o tutor) enviar una propuesta de reprogramación.
 * Guarda la fecha/hora propuesta, el estado actual en previous_status y cambia a 'reschedule_pending'.
 */
export async function proposeRescheduleAppointment(
  apptId: string,
  proposedDate: string,
  proposedTime: string,
  reason?: string
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient?.() || supabase
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return { success: false, error: 'Perfil no encontrado' }
    }

    const cleanProposedDate = (proposedDate || '').split('T')[0]
    const cleanProposedTime = (proposedTime || '').slice(0, 5)
    const timeStr = cleanProposedTime.length === 5 ? cleanProposedTime + ':00' : cleanProposedTime
    const proposedIso = `${cleanProposedDate}T${timeStr}`
    if (isAppointmentPastOrFuture(cleanProposedDate, cleanProposedTime, new Date(), 'Europe/Madrid') === 'past') {
      return { success: false, error: 'La fecha propuesta debe ser futura' }
    }

    const { data: appt } = await admin
      .from('appointments')
      .select('id, owner_id, vet_id, status, appointment_type')
      .eq('id', apptId)
      .maybeSingle()

    if (!appt) return { success: false, error: 'Cita no encontrada' }

    const isVet = appt.vet_id === profile.id || appt.vet_id === user.id
    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id

    if (!isVet && !isOwner) return { success: false, error: 'Sin permisos sobre esta cita' }
    if (!['pending', 'confirmed'].includes(appt.status ?? '')) {
      return { success: false, error: 'Esta cita no admite propuesta de reprogramación en su estado actual' }
    }

    const { error: updateErr } = await admin
      .from('appointments')
      .update({
        proposed_appointment_time: proposedIso,
        previous_status: appt.status,
        reschedule_requested_by: isVet ? 'vet' : 'owner',
        reschedule_reason: reason?.trim() || null,
        status: 'reschedule_pending',
        updated_at: new Date().toISOString()
      })
      .eq('id', apptId)

    if (updateErr) return { success: false, error: updateErr.message }

    return { success: true }
  } catch (err: any) {
    console.error('[proposeRescheduleAppointment] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

/**
 * Responde a una propuesta de reprogramación (Aceptar o Rechazar).
 * Aceptar: ejecuta la RPC atómica accept_reschedule_proposal.
 * Rechazar: ejecuta la RPC atómica reject_reschedule_proposal.
 */
export async function respondRescheduleProposal(apptId: string, accept: boolean) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (!profile) return { success: false, error: 'Perfil no encontrado' }

    if (accept) {
      const { data, error } = await supabase.rpc('accept_reschedule_proposal', {
        p_appointment_id: apptId,
        p_user_id: profile.id
      })
      if (error) return { success: false, error: error.message }
      if (!data?.success) return { success: false, error: data?.error || 'Error al aceptar la reprogramación' }
      return { success: true }
    } else {
      const { data, error } = await supabase.rpc('reject_reschedule_proposal', {
        p_appointment_id: apptId,
        p_user_id: profile.id
      })
      if (error) return { success: false, error: error.message }
      if (!data?.success) return { success: false, error: data?.error || 'Error al rechazar la reprogramación' }
      return { success: true }
    }
  } catch (err: any) {
    console.error('[respondRescheduleProposal] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}
