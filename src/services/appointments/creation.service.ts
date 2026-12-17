import { createAdminClient } from '@/lib/supabase/admin'
import { queueOutboxEvent, processOutboxEvents } from '../outbox'
import { acquireAppointmentLock, releaseAppointmentLock } from '@/lib/cache/appointmentLock'
import { authenticateOwner } from './auth'
import { appointmentSchema } from './validation'
import { checkAppointmentOverlaps } from './overlaps.service'
import { getDayOfWeek, getLocalDateString, getLocalTimeString, isAppointmentPastOrFuture, timeToMinutes } from '@/lib/utils/time'

/**
 * Crea atómicamente una cita llamando a la función transaccional RPC
 * y luego gatilla notificaciones in-app y por email.
 */
export async function createAppointment(data: unknown) {
  const t0 = Date.now()
  try {
    const { userId, ownerId, profile, supabase } = await authenticateOwner()
    console.log(`[createAppointment] ▶ authenticated ownerId=${ownerId} (+${Date.now()-t0}ms)`)

    const parsed = appointmentSchema.safeParse(data)
    if (!parsed.success) {
      console.warn('[createAppointment] Zod validation failed:', parsed.error.issues)
      return { success: false, error: parsed.error.issues[0]?.message || 'Datos de entrada inválidos' }
    }
    const validated = parsed.data
    if (validated.appointmentDate) {
      validated.appointmentDate = validated.appointmentDate.split('T')[0]
    }
    console.log(`[createAppointment] ▶ validated payload: type=${validated.appointmentType} date=${validated.appointmentDate} time=${validated.appointmentTime} petId=${validated.petId} vetId=${validated.vetId} services=${validated.services.length} (+${Date.now()-t0}ms)`)

    // 1. Verificar existencia y pertenencia de la mascota (Anti-BOLA)
    const admin = createAdminClient()
    const { data: pet } = await admin
      .from('pets')
      .select('id, name, owner_id')
      .eq('id', validated.petId)
      .maybeSingle()

    if (!pet) {
      return { success: false, error: 'Mascota no encontrada' }
    }
    const isOwner = pet.owner_id === ownerId || pet.owner_id === profile.id || pet.owner_id === userId || profile.role === 'superadmin'
    if (!isOwner) {
      return { success: false, error: 'Sin acceso a esta mascota' }
    }

    // 2. Verificar existencia del veterinario y su huso horario operativo
    const { data: vetProfile } = await admin
      .from('profiles')
      .select('id, email, full_name, gender, role, timezone')
      .eq('id', validated.vetId)
      .maybeSingle()

    if (!vetProfile || vetProfile.role !== 'veterinarian') {
      return { success: false, error: vetProfile ? 'El profesional seleccionado no es un veterinario válido' : 'Veterinario no encontrado' }
    }

    const vetTimeZone = (vetProfile as any)?.timezone || 'Europe/Madrid'

    if (validated.appointmentType === 'inmediata') {
      const now = new Date()
      validated.appointmentDate = getLocalDateString(now, vetTimeZone)
      validated.appointmentTime = getLocalTimeString(now, vetTimeZone)
    } else if (validated.appointmentType === 'programada') {
      // 2a. Validación preventiva inmediata de slot en el futuro (anti-stale booking)
      if (isAppointmentPastOrFuture(validated.appointmentDate, validated.appointmentTime, new Date(), vetTimeZone) === 'past') {
        return { success: false, error: 'No es posible agendar citas en fechas u horarios que ya han transcurrido.' }
      }
    }

    // 2b. Reutilización idempotente si ya existe una cita reciente (< 30 min) para el mismo dueño, mascota, vet y horario.
    // En inmediatas solo reutilizamos estados pendientes (no una consulta ya confirmada/en curso).
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString()
    const targetTime5 = validated.appointmentTime.substring(0, 5)
    const idempotentStatuses = validated.appointmentType === 'inmediata'
      ? ['pending', 'pending_payment']
      : ['pending', 'pending_payment', 'confirmed']

    let recentQuery = supabase
      .from('appointments')
      .select('id, status, appointment_time, appointment_type')
      .eq('owner_id', pet.owner_id || ownerId)
      .eq('pet_id', validated.petId)
      .eq('vet_id', validated.vetId)
      .in('status', idempotentStatuses)
      .gte('created_at', thirtyMinsAgo)
      .order('created_at', { ascending: false })

    if (validated.appointmentType === 'inmediata') {
      recentQuery = recentQuery.eq('appointment_type', 'inmediata')
    } else {
      recentQuery = recentQuery.eq('appointment_date', validated.appointmentDate)
    }

    const { data: recentPendingAppts } = await recentQuery

    console.log(`[createAppointment] ▶ idempotency check: found ${recentPendingAppts?.length ?? 0} recent appts for date=${validated.appointmentDate} time5=${targetTime5} (+${Date.now()-t0}ms)`)
    if (recentPendingAppts?.length) {
      console.log(`[createAppointment]   raw times:`, recentPendingAppts.map((a: any) => `${a.id.slice(0,8)} status=${a.status} time=${a.appointment_time}`))
    }

    const recentPendingAppt = (recentPendingAppts ?? []).find(
      (a: any) => validated.appointmentType === 'inmediata' || (a.appointment_time || '').substring(0, 5) === targetTime5
    )

    if (recentPendingAppt) {
      console.log(`[createAppointment] ✅ Reutilizando cita idempotente (${recentPendingAppt.status}): ${recentPendingAppt.id} (+${Date.now()-t0}ms)`)
      return { success: true, appointmentId: recentPendingAppt.id, data: { appointmentId: recentPendingAppt.id } }
    }

    // 2c. Detección preventiva de colisión en la capa de servicio y candado distribuido en Redis
    let lockAcquired = false
    try {
      if (validated.appointmentType === 'programada') {
        const lock = await acquireAppointmentLock(
          validated.vetId,
          validated.appointmentDate,
          validated.appointmentTime,
          ownerId,
          30
        )
        console.log(`[createAppointment] ▶ Redis lock: acquired=${lock.acquired} reason=${lock.reason ?? 'none'} (+${Date.now()-t0}ms)`)
        if (!lock.acquired && lock.reason === 'locked') {
          return { success: false, error: 'Este turno está siendo reservado en este momento. Por favor selecciona otro o reintenta en unos segundos.' }
        }
        lockAcquired = lock.acquired

        const overlapCheck = await checkAppointmentOverlaps(
          supabase,
          ownerId,
          validated.petId,
          validated.vetId,
          validated.appointmentDate,
          validated.appointmentTime,
          validated.duration
        )
        console.log(`[createAppointment] ▶ overlap check: hasOverlap=${overlapCheck.hasOverlap} reason=${overlapCheck.reason ?? 'none'} (+${Date.now()-t0}ms)`)
        if (overlapCheck.hasOverlap) {
          return { success: false, error: overlapCheck.reason || 'El horario seleccionado ya no está disponible. Por favor selecciona otro turno.' }
        }
      }

      // 3. VALIDACION DE PRECIOS Y DISPONIBILIDAD server-side (Prevención de Tampering/IDOR y Servicios Desactivados)
      let servicesJson: { service_id: string, price_snapshot: number }[] = []
      let serviceIds: string[] = []

      if (validated.services.length > 0) {
        serviceIds = validated.services.map(s => s.id)
        const { data: realServices } = await supabase
          .from('medical_services')
          .select('id, name, price, is_active, vet_id')
          .in('id', serviceIds)
          .eq('is_active', true)

        if (!realServices || realServices.length !== serviceIds.length) {
          return {
            success: false,
            error: 'Uno o más servicios seleccionados ya no están activos o fueron retirados del catálogo del veterinario. Por favor, selecciona servicios disponibles.'
          }
        }

        const invalidVetService = realServices.find(s => s.vet_id !== validated.vetId)
        if (invalidVetService) {
          return {
            success: false,
            error: 'Acceso denegado: uno de los servicios seleccionados no pertenece al catálogo de este veterinario.'
          }
        }

        servicesJson = realServices.map(s => ({
          service_id: s.id,
          price_snapshot: Number(s.price)
        }))
      }

      if (validated.appointmentType === 'programada') {
        const dayOfWeek = getDayOfWeek(validated.appointmentDate)
        if (dayOfWeek === null) {
          return {
            success: false,
            error: 'La fecha seleccionada no es válida.'
          }
        }
        const { data: validSchedules } = await supabase
          .from('clinic_schedules')
          .select('start_time, end_time, allowed_service_ids')
          .eq('vet_profile_id', validated.vetId)
          .eq('day_of_week', dayOfWeek)
          .eq('is_active', true)

        if (Array.isArray(validSchedules)) {
          if (validSchedules.length === 0) {
            return {
              success: false,
              error: 'El veterinario no tiene turnos de atención activos para la fecha seleccionada.'
            }
          }

          const reqStart = timeToMinutes(validated.appointmentTime)
          const reqEnd = reqStart + Math.max(validated.duration || 30, 15)

          const matchingSchedule = validSchedules.some((sch: any) => {
            const hasTimeBounds = Boolean(sch.start_time && sch.end_time)
            if (hasTimeBounds) {
              const startMin = timeToMinutes(sch.start_time)
              const endMin = timeToMinutes(sch.end_time)
              if (reqStart < startMin || reqEnd > endMin) return false
            }
            if (serviceIds.length > 0 && Array.isArray(sch.allowed_service_ids) && sch.allowed_service_ids.length > 0) {
              return serviceIds.every(id => sch.allowed_service_ids.includes(id))
            }
            return true
          })

          if (!matchingSchedule) {
            return {
              success: false,
              error: 'El horario o los servicios seleccionados no están disponibles dentro de los turnos configurados del veterinario.'
            }
          }
        }
      }

      const isVirtual = validated.appointmentType === 'inmediata' ? true : (validated.modality === 'videollamada')

      // 4. Invocación atómica mediante RPC (ACID)
      console.log(`[createAppointment] ▶ calling RPC with date=${validated.appointmentDate} time=${validated.appointmentTime} duration=${validated.duration} services=${servicesJson.length} (+${Date.now()-t0}ms)`)
      const { data: appointmentId, error: rpcErr } = await supabase.rpc('create_appointment_with_services', {
        p_pet_id:              validated.petId,
        p_vet_id:              validated.vetId,
        p_owner_id:            pet.owner_id || ownerId,
        p_appointment_date:    validated.appointmentDate,
        p_appointment_time:    validated.appointmentTime,
        p_reason:              validated.reason,
        p_appointment_type:    validated.appointmentType,
        p_modality:            validated.appointmentType === 'inmediata' ? 'videollamada' : validated.modality,
        p_is_virtual:          isVirtual,
        p_duration:            validated.duration,
        p_services:            servicesJson
      })
      console.log(`[createAppointment] ▶ RPC done: appointmentId=${appointmentId} rpcErr=${rpcErr?.message ?? 'none'} (+${Date.now()-t0}ms)`)

      if (rpcErr || !appointmentId) {
        console.error('[createAppointment] ✖ RPC failed:', rpcErr?.message)
        const rawMsg = rpcErr?.message || ''
        const isOverlap = rawMsg.toLowerCase().includes('solap') || 
                          rawMsg.toLowerCase().includes('overlap') || 
                          rawMsg.toLowerCase().includes('conflict') || 
                          rawMsg.toLowerCase().includes('ocupad') ||
                          rawMsg.toLowerCase().includes('ya tiene') ||
                          rawMsg.toLowerCase().includes('reservado')
        return { 
          success: false, 
          error: isOverlap 
            ? 'El horario seleccionado ya no está disponible. Por favor selecciona otro turno en el calendario.' 
            : (rpcErr?.message || 'Error al persistir la cita en la base de datos') 
        }
      }

      console.log(`[createAppointment] ✅ created appointmentId=${appointmentId} total=(+${Date.now()-t0}ms)`)

      // 5. Publicación en el Transactional Outbox (desacoplado, durable y resiliente)
      await queueOutboxEvent(admin, {
        eventType: 'appointment.created',
        aggregateType: 'appointment',
        aggregateId: appointmentId,
        payload: {
          appointmentId,
          appointmentDate: validated.appointmentDate,
          appointmentTime: validated.appointmentTime,
          reason: validated.reason,
          isVirtual,
          petId: validated.petId,
          petName: pet.name,
          ownerId: pet.owner_id || ownerId,
          ownerName: profile.full_name,
          ownerEmail: profile.email,
          vetId: validated.vetId,
          vetName: vetProfile.full_name,
          vetGender: vetProfile.gender,
          vetEmail: vetProfile.email,
          vetTimeZone,
        },
      })

      // Disparo reactivo asíncrono en background (fail-safe: el cron worker garantiza entrega eventual)
      void processOutboxEvents({ limit: 5 }).catch(err => {
        console.error('[createAppointment] Async outbox processing error:', err)
      })

      return { success: true, appointmentId, data: { appointmentId } }
    } finally {
      if (lockAcquired) {
        await releaseAppointmentLock(validated.vetId, validated.appointmentDate, validated.appointmentTime, ownerId).catch(
          (unlockErr) => console.error('[createAppointment] Error releasing lock:', unlockErr)
        )
      }
    }
  } catch (err: any) {
    console.error('[createAppointment] Error:', err)
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}
