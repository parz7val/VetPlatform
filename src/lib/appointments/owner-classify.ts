import { IMMEDIATE_APPOINTMENT_TTL_MS } from './pending-queries'
import { isAppointmentPastOrFuture } from '@/lib/utils/time'

/** Minimum shape needed to classify an appointment for the owner view.
 *  Lives in src/types but kept structural to avoid circular imports here. */
export type ClassifiableAppointment = {
  id:               string
  appointment_date: string                // 'YYYY-MM-DD'
  appointment_time: string                // 'HH:MM[:SS]'
  status:           string
  appointment_type: string | null
  created_at:       string | null
}

/** Where an appointment falls from the owner's perspective:
 *
 *   - 'past'     — already finished, cancelled, or expired in any sense:
 *                  status ∈ {completed, cancelled} OR
 *                  status='confirmed' and the date+time is in the past OR
 *                  status='pending' inmediata older than 24 h.
 *   - 'upcoming' — pending awaiting confirmation, or confirmed with a
 *                  future date+time.
 *
 *  The `expireOldImmediatePending` server-side update on the vet pages
 *  eventually rewrites expired inmediatas to status='cancelled'; this
 *  classifier is the front-end safety net so the owner never sees a
 *  stale "pendiente" inmediata while waiting for that sweep.
 *
 *  Slot-check exception: for PENDING inmediatas we skip the slot check
 *  and use the TTL instead, because their appointment_date/time equals
 *  the moment the request was created, not a future booked slot.
 *  CONFIRMED inmediatas DO have a real scheduled slot and must go through
 *  the slot check like any other confirmed appointment. */
export function classifyForOwner(
  a: ClassifiableAppointment,
  now: Date = new Date(),
  timeZone: string = 'Europe/Madrid'
): 'past' | 'upcoming' | 'expired' {
  if (a.status === 'expired') return 'expired'
  if (a.status === 'completed' || a.status === 'cancelled') return 'past'

  // Expired pending inmediatas: rendered as expired until the server-side sweep
  // moves them to cancelled. Only applies to PENDING — a confirmed inmediata
  // already has a real future slot and is handled by the slot check below.
  if (
    a.status === 'pending'
    && a.appointment_type === 'inmediata'
    && a.created_at
    && now.getTime() - new Date(a.created_at).getTime() > IMMEDIATE_APPOINTMENT_TTL_MS
  ) return 'expired'

  // Skip the slot check only for PENDING inmediatas (their "date" is the
  // creation timestamp, not a scheduled future slot).  Every other case —
  // including confirmed inmediatas — must respect the calendar time.
  const skipSlotCheck = a.status === 'pending' && a.appointment_type === 'inmediata'

  // Comparación Wall-Clock Pura calibrada a la clínica (Europe/Madrid)
  // Previene desvíos por SSR en UTC vs navegador del tutor
  let isPastSlot = false
  if (a.appointment_date) {
    isPastSlot = isAppointmentPastOrFuture(
      a.appointment_date,
      a.appointment_time || '23:59',
      now,
      timeZone
    ) === 'past'
  }

  if (!skipSlotCheck && isPastSlot) {
    return 'expired'
  }

  return 'upcoming'
}
