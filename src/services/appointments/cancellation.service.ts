import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { queueOutboxEvent, processOutboxEvents } from '../outbox'
import { processAppointmentRefund } from '../billing'

/**
 * Cancela una cita aplicando validación de políticas horarias y penalizaciones.
 * Compatible con roles: pet_owner, veterinarian, superadmin.
 */
export async function cancelAppointment(apptId: string, reason?: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient?.() || supabase
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (profErr || !profile) return { success: false, error: 'Perfil no encontrado' }

    const { data: appt, error: apptErr } = await admin
      .from('appointments')
      .select('id, status, vet_id, owner_id, pet_id, appointment_date, appointment_time, appointment_type, pets(name)')
      .eq('id', apptId)
      .maybeSingle()

    if (apptErr || !appt) return { success: false, error: 'Cita no encontrada' }

    const isOwner = appt.owner_id === profile.id || appt.owner_id === user.id
    const isVet   = appt.vet_id === profile.id || appt.vet_id === user.id
    const isSuper = profile.role === 'superadmin'

    if (!isOwner && !isVet && !isSuper) {
      return { success: false, error: 'Acceso prohibido: no tienes permisos sobre esta cita' }
    }

    if (!['pending', 'confirmed'].includes(appt.status)) {
      return { success: false, error: 'La cita ya no se puede cancelar' }
    }

    if (isOwner) {
      if (appt.appointment_type === 'inmediata') {
        return { success: false, error: 'Las videollamadas inmediatas no se pueden cancelar por el tutor' }
      }

      const { data: servicesData, error: srvErr } = await admin
        .from('appointment_services')
        .select('medical_services(cancellation_policy)')
        .eq('appointment_id', apptId)

      if (srvErr) return { success: false, error: 'Error al consultar los servicios de la cita' }

      const services = (servicesData ?? []).map((s: any) => ({
        cancellation_policy: s.medical_services?.cancellation_policy ?? '2h'
      }))

      let maxHours: number | 'never' = 2
      for (const s of services) {
        const policy = s.cancellation_policy
        if (policy === 'never') { maxHours = 'never'; break }
        if (policy === '24h') maxHours = Math.max(maxHours as number, 24)
        else if (policy === '8h') maxHours = Math.max(maxHours as number, 8)
        else if (policy === '2h') maxHours = Math.max(maxHours as number, 2)
      }

      if (maxHours === 'never') {
        return { success: false, error: 'Este servicio no permite cancelaciones' }
      }

      const { data: canCancel, error: checkErr } = await admin.rpc('check_appointment_time_diff', {
        p_appointment_id: apptId,
        p_min_hours: maxHours
      })

      if (checkErr || !canCancel) {
        return { success: false, error: `No se puede cancelar con menos de ${maxHours} horas de anticipación` }
      }
    }

    const cancelReason = reason?.trim() || (isOwner ? 'Cancelada por el tutor' : 'Cancelada por el veterinario')

    const { data: cancelledAppt, error: updateApptErr } = await admin
      .from('appointments')
      .update({
        status: 'cancelled',
        cancellation_reason: cancelReason,
        updated_at: new Date().toISOString(),
      })
      .eq('id', apptId)
      .in('status', ['pending', 'confirmed'])
      .select('id')
      .maybeSingle()

    if (updateApptErr) return { success: false, error: updateApptErr.message }
    if (!cancelledAppt) return { success: false, error: 'La cita ya no se puede cancelar' }

    // Penalización reputacional si el veterinario cancela una cita CONFIRMADA
    if (isVet && appt.status === 'confirmed') {
      try {
        const { error: updateProfError } = await admin.rpc('increment_abrupt_cancellations', { profile_id: profile.id })
        if (updateProfError) throw updateProfError
        console.log(`[cancelAppointment] Abrupt cancellations incremented for vet ${profile.id}.`)
      } catch (penaltyError: any) {
        console.error('[cancelAppointment] Error incrementing abrupt cancellations:', penaltyError)
      }
    }

    // Procesar reembolso automático si la cita contaba con un pago completado
    await processAppointmentRefund(apptId, cancelReason)

    // Encolar evento de cancelación en el Transactional Outbox
    await queueOutboxEvent(admin, {
      eventType: 'appointment.cancelled',
      aggregateType: 'appointment',
      aggregateId: apptId,
      payload: {
        appointmentId: apptId,
        petId: appt.pet_id,
        petName: (appt.pets as any)?.name ?? 'la mascota',
        ownerId: appt.owner_id,
        vetId: appt.vet_id,
        reason: cancelReason,
        cancelledBy: isOwner ? 'owner' : (isVet ? 'vet' : 'superadmin'),
        cancelledById: profile.id,
        ...(isSuper ? {} : { targetProfileId: isOwner ? appt.vet_id : appt.owner_id }),
      },
    })

    void processOutboxEvents({ limit: 5 }).catch(err => {
      console.error('[cancelAppointment] Async outbox processing error:', err)
    })

    return { success: true }
  } catch (err: any) {
    console.error('[cancelAppointment] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

/**
 * Finaliza la cita y genera la factura (draft) a través de una transacción atómica RPC.
 * Solo el veterinario asignado puede cerrar la consulta.
 */
export async function closeAppointment(apptId: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient?.() || supabase
    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (profErr || !profile) return { success: false, error: 'Perfil no encontrado' }
    if (!['veterinarian'].includes(profile.role ?? '')) {
      return { success: false, error: 'Solo el veterinario puede cerrar una consulta' }
    }

    const { data: appt, error: apptErr } = await admin
      .from('appointments')
      .select(`
        id, owner_id, vet_id, status, pet_id,
        pets(name),
        profiles!appointments_owner_id_fkey(id, full_name, email)
      `)
      .eq('id', apptId)
      .maybeSingle()

    if (apptErr) return { success: false, error: 'Error al consultar la cita' }
    if (!appt)   return { success: false, error: 'Cita no encontrada' }
    if (appt.vet_id !== profile.id && appt.vet_id !== user.id) return { success: false, error: 'No eres el veterinario asignado a esta cita' }

    if (appt.status === 'expired') return { success: false, error: 'La cita ya ha expirado' }

    if (appt.status === 'completed') {
      const { data: existingInvoice } = await admin
        .from('invoices')
        .select('id')
        .eq('appointment_id', apptId)
        .eq('vet_id', profile.id)
        .maybeSingle()

      return { success: true, data: { invoiceId: existingInvoice?.id, alreadyCompleted: true } }
    }

    if (!['confirmed', 'pending'].includes(appt.status ?? '')) {
      return { success: false, error: `La cita tiene estado '${appt.status}' y no puede cerrarse` }
    }

    const rpcResponse = await admin.rpc('close_appointment_transaction', {
      p_appointment_id: apptId,
      p_vet_id:         profile.id
    })

    const { data: rpcData, error: rpcErr } = rpcResponse
    if (rpcErr) {
      if (rpcErr.code === 'P0002') return { success: false, error: 'Cita no encontrada' }
      if (rpcErr.code === 'AP002') return { success: false, error: 'La cita ya ha sido procesada o cancelada' }
      return { success: false, error: 'Error al procesar la transacción' }
    }

    const rpcResult = rpcData as { ok: boolean; invoiceId: string } | null
    const invoiceId = rpcResult?.invoiceId ?? null

    const { data: conv } = await admin
      .from('conversations')
      .select('id')
      .eq('metadata->>appointment_id', apptId)
      .limit(1)
      .maybeSingle()

    return { success: true, data: { invoiceId, conversationId: conv?.id ?? null } }
  } catch (err: any) {
    console.error('[closeAppointment] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}
