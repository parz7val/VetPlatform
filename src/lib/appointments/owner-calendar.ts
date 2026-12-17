import { getSpainCalibratedDate } from './visual-style'
import { timeToMinutes } from '@/lib/utils/time'

/** Owner-side appointment view used by the new calendar. Independent
 *  from `AppointmentSummary` (which is owner pet-detail-scoped) because
 *  this one carries the clinic and a pre-resolved conversation id so
 *  the calendar can flip the "Ir al chat" action without an extra
 *  fetch per row. */
export type OwnerCalendarAppointment = {
  id:                  string
  appointment_date:    string                      // 'YYYY-MM-DD'
  appointment_time:    string                      // 'HH:MM[:SS]'
  status:              string                      // 'pending' | 'confirmed' | …
  is_virtual:          boolean | null
  reason:              string | null
  modality:            string | null
  appointment_type:    string | null
  notes:               string | null
  cancellation_reason: string | null
  /** Used by `getAppointmentVisualStyle()` to detect expired inmediatas. */
  created_at:          string | null
  pets:                { name: string; species: string; breed?: string | null; photo_url?: string | null } | null
  clinics:             { id: string; name: string } | null
  vet_profile?:        { full_name: string; avatar_url?: string | null; role?: string | null; gender?: string | null } | null
  vet_id?:             string | null
  duration?:           number | null
  proposed_appointment_time?: string | null
  reschedule_requested_by?:   string | null
  reschedule_reason?:          string | null
  services?:           { name: string; duration_minutes: number; price: number; cancellation_policy?: string }[] | null
  /** Resolved server-side from `conversations.metadata.appointment_id` —
   *  null while the vet hasn't accepted yet. Drives the chat button. */
  conversationId:      string | null
  /** Pre-computed by the Server Component using `classifyForOwner(row, now)`
   *  with a single authoritative `now = new Date()`.  The client must
   *  consume this field instead of re-evaluating time on the browser. */
  dynamicStatus:       'upcoming' | 'expired' | 'past'
  pet_id?:             string | null
}

export type CalendarCell = {
  /** Day-of-month number (1..31) or null for leading/trailing blanks. */
  day:            number | null
  /** ISO date string for the cell, or null for blanks. */
  dateStr:        string | null
  /** True for cells inside the displayed month (vs leading/trailing blanks). */
  isCurrentMonth: boolean
  isToday:        boolean
}

/** Returns 42 cells (6 weeks × 7 days), week-starts-on-Monday. Leading
 *  and trailing days outside the visible month are returned as blanks
 *  (`day=null`) so the grid can render an empty box for them — same
 *  pattern as Google Calendar's monthly view. */
export function buildMonthGrid(year: number, month: number, todayISO: string): CalendarCell[] {
  const first        = new Date(Date.UTC(year, month, 1))
  const lastDay      = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const firstWeekday = (first.getUTCDay() + 6) % 7   // 0..6 Mon..Sun
  const cells: CalendarCell[] = []

  for (let i = 0; i < firstWeekday; i++) {
    cells.push({ day: null, dateStr: null, isCurrentMonth: false, isToday: false })
  }
  for (let d = 1; d <= lastDay; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({
      day: d,
      dateStr,
      isCurrentMonth: true,
      isToday: dateStr === todayISO,
    })
  }
  while (cells.length < 42) {
    cells.push({ day: null, dateStr: null, isCurrentMonth: false, isToday: false })
  }
  return cells
}

/** Groups appointments by `appointment_date` so each calendar cell can
 *  render its day's markers in O(1). */
export function groupByDate<A extends { appointment_date: string }>(
  list: A[],
): Map<string, A[]> {
  const map = new Map<string, A[]>()
  for (const a of list) {
    if (!a.appointment_date) continue
    const cleanDate = String(a.appointment_date).split('T')[0]
    const arr = map.get(cleanDate)
    if (arr) arr.push(a)
    else     map.set(cleanDate, [a])
  }
  // Inside a single day, sort by numerical time.
  for (const arr of map.values()) {
    arr.sort((x, y) => {
      const tx = (x as A & { appointment_time?: string }).appointment_time
      const ty = (y as A & { appointment_time?: string }).appointment_time
      return timeToMinutes(tx) - timeToMinutes(ty)
    })
  }
  return map
}

/** Helper to calculate the most restrictive cancellation policy among services.
 *  Returns the cancellation limit in hours, or 'never'. */
export function getCancellationLimitHours(services: { cancellation_policy?: string }[] | null | undefined): number | 'never' {
  if (!services || services.length === 0) return 2 // default/fallback 2h

  let maxHours = 2
  for (const s of services) {
    const policy = s.cancellation_policy
    if (policy === 'never') return 'never'
    if (policy === '24h') {
      maxHours = Math.max(maxHours, 24)
    } else if (policy === '8h') {
      maxHours = Math.max(maxHours, 8)
    } else if (policy === '2h') {
      maxHours = Math.max(maxHours, 2)
    }
  }
  return maxHours
}

/** True if the slot is editable / cancellable from the owner side:
 *  date+time is still in the future and complies with the cancellation window constraint. */
export function isEditable(a: { appointment_date: string; appointment_time: string; status: string; appointment_type?: string | null; services?: { cancellation_policy?: string; [key: string]: any }[] | null }): boolean {
  if (a.status === 'cancelled' || a.status === 'completed') return false
  if (a.appointment_type === 'inmediata') return false

  try {
    const apptDateTime = getSpainCalibratedDate(a.appointment_date, a.appointment_time)
    const now = Date.now()
    
    // Si la cita es en el futuro, validar el límite de cancelación
    if (apptDateTime.getTime() >= now) {
      const limit = getCancellationLimitHours(a.services)
      if (limit === 'never') return false

      const diffHours = (apptDateTime.getTime() - now) / (1000 * 60 * 60)
      if (diffHours < limit) {
        return false
      }
    } else {
      // Si ya ocurrió en el pasado, nunca es editable ni cancelable
      return false
    }
  } catch {
    // Fallback safe
    return false
  }

  return true
}
