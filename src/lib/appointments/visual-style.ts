import { IMMEDIATE_APPOINTMENT_TTL_MS } from './pending-queries'
import { convertWallClockToUTC } from '@/lib/utils/time'

/** Visual category for an appointment in the calendar / drawer. The
 *  kind is derived from the lifecycle (`status`, type, `created_at`)
 *  and the temporal position of the slot relative to `now`. */
export type AppointmentVisualKind =
  | 'cancelled'           // status='cancelled'
  | 'completed'           // status='completed'
  | 'past-uncompleted'    // future-bound but slot already elapsed, or
                          // expired inmediata pendiente (>24 h)
  | 'inmediata-pending'   // status='pending' AND appointment_type='inmediata'
                          // AND not expired yet
  | 'programada-future'   // every remaining "future, alive" cita
  | 'unknown'             // corrupt fallback

export type AppointmentVisualStyle = {
  kind:           AppointmentVisualKind
  bg:             string
  color:          string
  /** Status indicator dot inside the chip. */
  dot:            string
  /** Border accent for emphasis (e.g. red rim for cancelled). */
  border:         string | null
  textDecoration: 'none' | 'line-through'
  opacity:        number
  /** Human-friendly label used by status pills / aria. */
  label:          string
  isExpired?:     boolean
}

/** Inputs strictly typed-loose so any row from `appointments` /
 *  `OwnerCalendarAppointment` / `AppointmentSummary` fits. */
export type VisualStyleInput = {
  status:           string
  appointment_type: string | null
  appointment_date: string                  // 'YYYY-MM-DD'
  appointment_time: string                  // 'HH:MM[:SS]'
  created_at:       string | null
  cancellation_reason?: string | null
}

/** Pure helper. Single source of truth for chip + pill colors across
 *  the calendar grid, the day drawer, the detail panel and any future
 *  surface that lists owner-side appointments.
 *
 *  Decision tree (ordered):
 *
 *    1. Cita expirada (No-Show)             → 'past-uncompleted'
 *    2. cancelled                           → 'cancelled'
 *    3. completed                           → 'completed'
 *    4. slot already in the past
 *       OR expired inmediata pendiente      → 'past-uncompleted'
 *    5. pending + inmediata (still alive)   → 'inmediata-pending'
 *    6. anything else (confirmed future,
 *       pending programada, etc.)           → 'programada-future' */
/**
 * Helper pura para calibrar hora de España a UTC.
 * Utiliza convertWallClockToUTC con algoritmo de convergencia estricta para DST.
 */
export function getSpainCalibratedDate(appointmentDate: string, appointmentTime: string): Date {
  if (!appointmentDate || !appointmentTime) {
    throw new Error('Faltan parámetros cronológicos obligatorios');
  }

  const calibrated = convertWallClockToUTC(appointmentDate, appointmentTime, 'Europe/Madrid');
  if (!calibrated) {
    throw new Error(`Error al calibrar fecha y hora para España: ${appointmentDate} ${appointmentTime}`);
  }
  return calibrated;
}

export function getAppointmentVisualStyle(
  a: VisualStyleInput,
  now: Date,
): AppointmentVisualStyle {
  // Degradación segura a unknown sin lanzar excepciones
  if (!a || !a.appointment_date || !a.appointment_time) {
    return {
      kind: 'unknown',
      bg: 'var(--vp-surface)',
      color: 'var(--vp-muted)',
      dot: 'var(--vp-hint)',
      border: null,
      textDecoration: 'none',
      opacity: 0.7,
      label: 'Desconocido',
      isExpired: false,
    }
  }

  if (a.status === 'expired') {
    return {
      kind: 'past-uncompleted',
      bg: 'var(--vp-surface)',
      color: 'var(--vp-muted)',
      dot: 'var(--vp-hint)',
      border: null,
      textDecoration: 'none',
      opacity: 0.7,
      label: 'inasistida',
      isExpired: true,
    }
  }

  if (a.status === 'cancelled' && a.cancellation_reason === 'Cita expirada (No-Show)') {
    return {
      kind: 'past-uncompleted',
      bg: 'var(--vp-surface)',
      color: 'var(--vp-muted)',
      dot: 'var(--vp-hint)',
      border: null,
      textDecoration: 'none',
      opacity: 0.6,
      label: 'Expirada (No-Show)',
      isExpired: true,
    }
  }

  if (a.status === 'cancelled') {
    return {
      kind: 'cancelled',
      bg: 'var(--vp-surface)',
      color: 'var(--vp-muted)',
      dot: 'var(--vp-danger-fg)',
      border: 'var(--vp-danger-fg)',
      textDecoration: 'line-through',
      opacity: 0.7,
      label: 'Cancelada',
      isExpired: false,
    }
  }

  if (a.status === 'completed') {
    return {
      kind: 'completed',
      bg: 'var(--vp-success)',
      color: 'var(--vp-success-fg)',
      dot: 'var(--vp-success-fg)',
      border: null,
      textDecoration: 'none',
      opacity: 1,
      label: 'Completada',
      isExpired: false,
    }
  }

  let slotInPast = false
  if (a.appointment_type !== 'inmediata') {
    try {
      const slotUtcDate = getSpainCalibratedDate(a.appointment_date, a.appointment_time);
      slotInPast = slotUtcDate.getTime() < now.getTime();
    } catch (err) {
      console.error('Error de parseo cronológico en cita:', err);
      return {
        kind: 'unknown',
        bg: 'var(--vp-surface)',
        color: 'var(--vp-muted)',
        dot: 'var(--vp-hint)',
        border: null,
        textDecoration: 'none',
        opacity: 0.7,
        label: 'Desconocido',
        isExpired: false,
      }
    }
  }

  const expiredInmediata =
    a.status === 'pending'
    && a.appointment_type === 'inmediata'
    && a.created_at !== null
    && now.getTime() - new Date(a.created_at).getTime() > IMMEDIATE_APPOINTMENT_TTL_MS

  if (slotInPast || expiredInmediata) {
    return {
      kind: 'past-uncompleted',
      bg: 'var(--vp-surface)',
      color: 'var(--vp-muted)',
      dot: 'var(--vp-hint)',
      border: null,
      textDecoration: 'none',
      opacity: 0.7,
      label: 'Pasada',
      isExpired: expiredInmediata,
    }
  }

  if (a.status === 'pending' && a.appointment_type === 'inmediata') {
    return {
      kind: 'inmediata-pending',
      bg: 'var(--vp-warning)',
      color: 'var(--vp-warning-fg)',
      dot: 'var(--vp-warning-fg)',
      border: null,
      textDecoration: 'none',
      opacity: 1,
      label: 'Inmediata',
      isExpired: false,
    }
  }

  return {
    kind: 'programada-future',
    bg: '#eef2ff',
    color: '#4338ca',
    dot: '#4338ca',
    border: null,
    textDecoration: 'none',
    opacity: 1,
    label: a.status === 'confirmed' ? 'Confirmada' : 'Pendiente',
    isExpired: false,
  }
}
