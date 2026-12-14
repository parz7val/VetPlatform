import { getLocalDateString } from '@/lib/utils/time'

export interface ReconcileOptions {
  vetId?: string
  altVetId?: string
  ownerId?: string
  timeZone?: string
}

/**
 * Reconciles expired appointments:
 * 1. Immediate ('inmediata') pending appointments older than 24h are marked as 'cancelled'.
 * 2. Scheduled appointments whose appointment_date is prior to today and are still 'pending' are marked as 'expired'.
 */
export async function reconcileExpiredAppointments(
  admin: any,
  options?: ReconcileOptions
): Promise<void> {
  if (!admin) return

  try {
    const now = new Date()
    const cutoff24hAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString()
    const todayStr = getLocalDateString(now, options?.timeZone || 'Europe/Madrid')

    // 1. Expire immediate pending requests older than 24h
    let immediateQuery = admin
      .from('appointments')
      .update({
        status: 'cancelled',
        cancellation_reason: 'Solicitud expirada (>24h sin atender)',
        updated_at: now.toISOString(),
      })
      .eq('status', 'pending')
      .eq('appointment_type', 'inmediata')
      .lt('created_at', cutoff24hAgo)

    if (options?.vetId) {
      if (options.altVetId && options.altVetId !== options.vetId) {
        immediateQuery = immediateQuery.or(`vet_id.eq.${options.vetId},vet_id.eq.${options.altVetId}`)
      } else {
        immediateQuery = immediateQuery.eq('vet_id', options.vetId)
      }
    }
    if (options?.ownerId) {
      immediateQuery = immediateQuery.eq('owner_id', options.ownerId)
    }

    await immediateQuery

    // 2. Expire past pending scheduled appointments (exclude immediate appointments and sentinel dates)
    let pastPendingQuery = admin
      .from('appointments')
      .update({
        status: 'expired',
        updated_at: now.toISOString(),
      })
      .eq('status', 'pending')
      .neq('appointment_type', 'inmediata')
      .gt('appointment_date', '2000-01-01')
      .lt('appointment_date', todayStr)

    if (options?.vetId) {
      if (options.altVetId && options.altVetId !== options.vetId) {
        pastPendingQuery = pastPendingQuery.or(`vet_id.eq.${options.vetId},vet_id.eq.${options.altVetId}`)
      } else {
        pastPendingQuery = pastPendingQuery.eq('vet_id', options.vetId)
      }
    }
    if (options?.ownerId) {
      pastPendingQuery = pastPendingQuery.eq('owner_id', options.ownerId)
    }

    await pastPendingQuery

    // 3. Auto-complete appointments where a video call was attended AND service duration has elapsed
    const attendedSessionsQuery = admin
      .from('call_sessions')
      .select('appointment_id, started_at, duration_seconds, appointments!inner(duration, appointment_date, appointment_time)')
      .eq('status', 'ended')
      .not('started_at', 'is', null)
      .order('created_at', { ascending: false })
      .limit(50)

    const { data: attendedSessions } = await attendedSessionsQuery
    if (attendedSessions && attendedSessions.length > 0) {
      const nowMs = now.getTime()
      const eligibleApptIds = attendedSessions
        .filter((s: any) => {
          const startMs = s.started_at ? new Date(s.started_at).getTime() : 0
          const durationMins = s.appointments?.duration || 15
          const serviceDurationMs = durationMins * 60 * 1000
          // Elapsed either by accumulated call duration or elapsed wall time since session started
          const isElapsed = (s.duration_seconds && s.duration_seconds >= durationMins * 60) ||
                            (startMs > 0 && (nowMs - startMs) >= serviceDurationMs)
          return isElapsed
        })
        .map((s: any) => s.appointment_id)

      const uniqueApptIds = Array.from(new Set(eligibleApptIds))
      if (uniqueApptIds.length > 0) {
        let completeQuery = admin
          .from('appointments')
          .update({
            status: 'completed',
            updated_at: now.toISOString(),
          })
          .in('id', uniqueApptIds)
          .in('status', ['pending', 'confirmed'])

        if (options?.vetId) {
          if (options.altVetId && options.altVetId !== options.vetId) {
            completeQuery = completeQuery.or(`vet_id.eq.${options.vetId},vet_id.eq.${options.altVetId}`)
          } else {
            completeQuery = completeQuery.eq('vet_id', options.vetId)
          }
        }
        if (options?.ownerId) {
          completeQuery = completeQuery.eq('owner_id', options.ownerId)
        }

        await completeQuery
      }
    }
  } catch (error) {
    console.error('Error during reconcileExpiredAppointments:', error)
  }
}

