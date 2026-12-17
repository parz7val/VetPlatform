import { SupabaseClient } from '@supabase/supabase-js'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'
import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'

export interface RawScheduleRow {
  day_of_week: number
  start_time: string
  end_time: string
  is_active: boolean
}

export interface DashboardData {
  activePetsCount: number
  pendingCount: number
  completedAppointmentsCount: number
  draftInvoicesCount: number
  unreadMessagesCount: number
  urgentAppointmentsCount: number
  weeklySchedule: any
  todayAppointmentsRaw: any[]
  recentPatients: any[]
  billing: {
    month: string
    amount: string
    percentChange: number
    sparklineData: number[]
  }
}

export function calculateDashboardBilling(
  paidInvoices: { total: number | string; created_at: string }[],
  now = new Date()
) {
  const madridToday = getLocalDateString(now, 'Europe/Madrid')
  const [currentYearNum, currentMonth1Based] = madridToday.split('-').map(Number)
  const currentMonthNum = currentMonth1Based - 1

  const getInvoiceYearMonth = (createdAt: string) => {
    const localDate = getLocalDateString(new Date(createdAt), 'Europe/Madrid')
    if (!localDate) return { y: -1, m: -1 }
    const [y, m1] = localDate.split('-').map(Number)
    return { y, m: m1 - 1 }
  }

  const currentMonthInvoices = paidInvoices.filter((inv) => {
    const { y, m } = getInvoiceYearMonth(inv.created_at)
    return m === currentMonthNum && y === currentYearNum
  })
  const currentMonthTotal = currentMonthInvoices.reduce((sum, inv) => sum + Number(inv.total), 0)

  // Comparative calculations with previous month
  const lastMonth = new Date(Date.UTC(currentYearNum, currentMonthNum - 1, 1))
  const lm = lastMonth.getUTCMonth()
  const ly = lastMonth.getUTCFullYear()

  const lastMonthInvoices = paidInvoices.filter((inv) => {
    const { y, m } = getInvoiceYearMonth(inv.created_at)
    return m === lm && y === ly
  })
  const lastMonthTotal = lastMonthInvoices.reduce((sum, inv) => sum + Number(inv.total), 0)

  let percentChange = 0
  if (lastMonthTotal > 0) {
    percentChange = Math.round(((currentMonthTotal - lastMonthTotal) / lastMonthTotal) * 100)
  } else if (currentMonthTotal > 0) {
    percentChange = 100
  }

  // Calculate 12-month Sparkline Data
  const sparklineData = Array.from({ length: 12 }, (_, i) => {
    const targetMonth = new Date(Date.UTC(currentYearNum, currentMonthNum - (11 - i), 1))
    const m = targetMonth.getUTCMonth()
    const y = targetMonth.getUTCFullYear()

    const monthInvoices = paidInvoices.filter((inv) => {
      const { y: iy, m: im } = getInvoiceYearMonth(inv.created_at)
      return im === m && iy === y
    })

    return monthInvoices.reduce((sum, inv) => sum + Number(inv.total), 0)
  })

  // Format amount
  const formattedAmount = formatCurrency(currentMonthTotal)
  const currentMonthLabel = formatDate(now, { customOptions: { month: 'long' }, timeZone: 'Europe/Madrid' })

  return {
    month: currentMonthLabel,
    amount: formattedAmount,
    percentChange,
    sparklineData,
  }
}

/**
 * Fetches all metrics and billing data for the veterinarian dashboard in parallel,
 * strictly maintaining Single-Tenant isolation.
 */
export async function getVetDashboardData(
  admin: SupabaseClient,
  vetProfileId: string,
  todayIso: string,
  startOfMonth: string,
  endOfMonth: string,
  altVetProfileId?: string | null
): Promise<DashboardData> {
  const applyVetFilter = (query: any) => {
    if (altVetProfileId && altVetProfileId !== vetProfileId) {
      return query.or(`vet_id.eq.${vetProfileId},vet_id.eq.${altVetProfileId}`)
    }
    return query.eq('vet_id', vetProfileId)
  }

  const applyAssignedVetFilter = (query: any) => {
    if (altVetProfileId && altVetProfileId !== vetProfileId) {
      return query.or(`assigned_vet_id.eq.${vetProfileId},assigned_vet_id.eq.${altVetProfileId}`)
    }
    return query.eq('assigned_vet_id', vetProfileId)
  }

  const applyScheduleVetFilter = (query: any) => {
    if (altVetProfileId && altVetProfileId !== vetProfileId) {
      return query.or(`vet_profile_id.eq.${vetProfileId},vet_profile_id.eq.${altVetProfileId}`)
    }
    return query.eq('vet_profile_id', vetProfileId)
  }

  const [
    petCountRes,
    pendingCountRes,
    schedulesRes,
    immediateCountRes,
    completedCountRes,
    draftInvoicesRes,
    unreadMessagesRes,
    todayAppointmentsRes,
    recentPatientsRes,
    invoicesRes,
  ] = await Promise.all([
    // 1. Active pets count
    applyAssignedVetFilter(
      admin
        .from('pets')
        .select('id', { count: 'exact', head: true })
        .eq('is_active', true)
    ),

    // 2. Pending appointments count
    applyVetFilter(
      admin
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
    ),

    // 3. Veterinarian schedules
    applyScheduleVetFilter(
      admin
        .from('clinic_schedules')
        .select('day_of_week, start_time, end_time, is_active')
    ),

    // 4. Immediate appointments count this month
    applyVetFilter(
      admin
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('appointment_type', 'inmediata')
    )
      .or(`and(appointment_date.gte.${startOfMonth},appointment_date.lte.${endOfMonth}),and(created_at.gte.${startOfMonth}T00:00:00Z,created_at.lte.${endOfMonth}T23:59:59Z)`),

    // 5. Total completed appointments count
    applyVetFilter(
      admin
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'completed')
    ),

    // 6. Draft invoices count
    applyVetFilter(
      admin
        .from('invoices')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'draft')
    ),

    // 7. Unread messages count
    admin
      .from('conversation_messages')
      .select('id, conversations!inner(vet_id)', { count: 'exact', head: true })
      .eq('read_by_recipient', false)
      .neq('sender_profile_id', vetProfileId)
      .or(
        altVetProfileId && altVetProfileId !== vetProfileId
          ? `conversations.vet_id.eq.${vetProfileId},conversations.vet_id.eq.${altVetProfileId}`
          : `conversations.vet_id.eq.${vetProfileId}`
      ),

    // 8. Raw appointments for today (both confirmed and other states)
    applyVetFilter(
      admin
        .from('appointments')
        .select(`
          id,
          appointment_date,
          appointment_time,
          status,
          appointment_type,
          created_at,
          pets (
            id,
            name,
            species,
            breed,
            profiles:profiles!pets_owner_id_fkey (
              full_name
            )
          )
        `)
    )
      .or(`and(appointment_date.gte.${todayIso},appointment_date.lte.${endOfMonth}),and(appointment_type.eq.inmediata,created_at.gte.${todayIso}T00:00:00Z)`)
      .order('appointment_date', { ascending: true })
      .order('appointment_time', { ascending: true }),

    // 9. Recent patients list
    applyAssignedVetFilter(
      admin
        .from('pets')
        .select(`
          id,
          name,
          species,
          breed,
          created_at,
          profiles:profiles!pets_owner_id_fkey (
            full_name
          )
        `)
    )
      .order('created_at', { ascending: false })
      .limit(5),

    // 10. Paid invoices for dynamic earnings widget
    applyVetFilter(
      admin
        .from('invoices')
        .select('total, created_at, status')
        .eq('status', 'paid')
    )
  ])

  // Extract counts and arrays safely
  const activePetsCount = petCountRes.count ?? 0
  const pendingCount = pendingCountRes.count ?? 0
  const completedAppointmentsCount = completedCountRes.count ?? 0
  const draftInvoicesCount = draftInvoicesRes.count ?? 0
  const unreadMessagesCount = unreadMessagesRes.count ?? 0
  const urgentAppointmentsCount = immediateCountRes.count ?? 0

  const rawSchedules = (schedulesRes.data ?? []) as RawScheduleRow[]
  const rawTodayAppointments = (todayAppointmentsRes.data ?? []) as any[]
  const normalizedTodayAppointments = rawTodayAppointments.map((appt: any) => {
    if (appt.appointment_type === 'inmediata' && (!appt.appointment_date || appt.appointment_date <= '2000-01-01')) {
      const createdAtDate = appt.created_at ? new Date(appt.created_at) : null
      const realDate = createdAtDate ? getLocalDateString(createdAtDate, 'Europe/Madrid') : appt.appointment_date
      let realTime = appt.appointment_time
      if (createdAtDate && (realTime === '00:00' || !realTime)) {
        realTime = getLocalTimeString(createdAtDate, 'Europe/Madrid')
      }
      return {
        ...appt,
        appointment_date: realDate,
        appointment_time: realTime,
      }
    }
    return appt
  })
  const recentPatients = recentPatientsRes.data ?? []
  const paidInvoices = invoicesRes.data ?? []

  const billing = calculateDashboardBilling(paidInvoices)

  return {
    activePetsCount,
    pendingCount,
    completedAppointmentsCount,
    draftInvoicesCount,
    unreadMessagesCount,
    urgentAppointmentsCount,
    weeklySchedule: rawSchedules,
    todayAppointmentsRaw: normalizedTodayAppointments,
    recentPatients,
    billing,
  }
}
