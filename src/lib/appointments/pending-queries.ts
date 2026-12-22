import type { createAdminClient } from '@/lib/supabase/admin'
import { reconcileExpiredAppointments } from '@/lib/utils/appointments-reconciliation'
import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

type AdminClient = ReturnType<typeof createAdminClient>

/** Immediate appointments are auto-cancelled this long after creation if
 *  the vet hasn't accepted them — they represent a "now" request that
 *  loses meaning past 24h. Programadas (with a future date) are left alone
 *  and the vet must reject them manually. */
export const IMMEDIATE_APPOINTMENT_TTL_MS = 24 * 60 * 60 * 1000

const PENDING_LIST_LIMIT = 100

/** Columns shared by every consumer of pending appointments — the calendar
 *  view, the pending list page and the toast badge counter. Centralised so
 *  schema changes propagate to all sites at once. */
const PENDING_SELECT = `
  id, pet_id, owner_id, vet_id,
  appointment_date, appointment_time,
  reason, modality, is_virtual, appointment_type, status,
  created_at,
  pets(name, species, photo_url),
  profiles!appointments_owner_id_fkey(id, full_name, email, user_id)
`.replace(/\s+/g, ' ').trim()

export type PendingAppointment = {
  id:                  string
  vet_id:              string
  pet_id:              string | null
  owner_id:            string
  appointment_date:    string
  appointment_time:    string
  reason:              string | null
  modality:            string | null
  is_virtual:          boolean | null
  appointment_type:    string | null
  status:              string
  created_at:          string
  pets:                { name: string; species: string; photo_url?: string | null } | null
  profiles:            { id: string; full_name: string; email: string; user_id: string } | null
}

/** Marks "inmediata" pending appointments older than 24h as cancelled.
 *  Runs as a side effect before any list/count read so all views agree on
 *  the current set without needing a cron. UPDATE returns 0 rows when
 *  nothing has expired, so the cost in the steady state is one round-trip. */
async function expireOldImmediatePending(
  admin: AdminClient,
  vetId: string,
  altVetId?: string | null
): Promise<void> {
  await reconcileExpiredAppointments(admin, { vetId, altVetId: altVetId ?? undefined })
  const cutoff = new Date(Date.now() - IMMEDIATE_APPOINTMENT_TTL_MS).toISOString()
  let updateQuery = admin.from('appointments')
    .update({
      status:              'cancelled',
      cancellation_reason: 'Solicitud expirada (>24h sin confirmar)',
      updated_at:          new Date().toISOString(),
    })
    .eq('status', 'pending')
    .eq('appointment_type', 'inmediata')

  if (altVetId && altVetId !== vetId) {
    updateQuery = updateQuery.or(`vet_id.eq.${vetId},vet_id.eq.${altVetId}`)
  } else {
    updateQuery = updateQuery.eq('vet_id', vetId)
  }

  await updateQuery.lt('created_at', cutoff)
}

/** Single source of truth for "Citas entrantes" across the app.
 *  Use this from the dashboard count, the /vet/appointments calendar tab
 *  and the /vet/appointments/pending detail list — never duplicate the
 *  filter logic in callers. */
export async function fetchPendingAppointments(
  admin: AdminClient,
  vetId: string,
  altVetId?: string | null,
): Promise<PendingAppointment[]> {
  await expireOldImmediatePending(admin, vetId, altVetId)
  let query = admin.from('appointments')
    .select(PENDING_SELECT)
    .eq('status', 'pending')

  if (altVetId && altVetId !== vetId) {
    query = query.or(`vet_id.eq.${vetId},vet_id.eq.${altVetId}`)
  } else {
    query = query.eq('vet_id', vetId)
  }

  const { data } = await query
    .order('appointment_date', { ascending: true })
    .order('appointment_time', { ascending: true })
    .limit(PENDING_LIST_LIMIT)

  const rows = ((data ?? []) as unknown) as PendingAppointment[]

  return rows.map(r => {
    if (r.appointment_type === 'inmediata' && (!r.appointment_date || r.appointment_date <= '2000-01-01')) {
      const createdDate = r.created_at ? new Date(r.created_at) : null
      const hasValidCreated = Boolean(createdDate && !isNaN(createdDate.getTime()))
      const realDate = hasValidCreated
        ? getLocalDateString(createdDate!, 'Europe/Madrid')
        : r.appointment_date
      let realTime = r.appointment_time
      if (hasValidCreated && (realTime === '00:00' || !realTime)) {
        realTime = getLocalTimeString(createdDate!, 'Europe/Madrid')
      }
      return {
        ...r,
        appointment_date: realDate,
        appointment_time: realTime,
      }
    }
    return r
  })
}

/** Same filter as `fetchPendingAppointments` but only returns the count.
 *  Used by the dashboard StatCard / QuickAction badge. */
export async function countPendingAppointments(
  admin: AdminClient,
  vetId: string,
  altVetId?: string | null,
): Promise<number> {
  await expireOldImmediatePending(admin, vetId, altVetId)
  let query = admin.from('appointments')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'pending')

  if (altVetId && altVetId !== vetId) {
    query = query.or(`vet_id.eq.${vetId},vet_id.eq.${altVetId}`)
  } else {
    query = query.eq('vet_id', vetId)
  }

  const { count } = await query
  return count ?? 0
}
