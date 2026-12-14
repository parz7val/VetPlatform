import { type DaySlot } from '@/components/vet/dashboard/AvailabilityWidget'

export interface DbSchedule {
  day_of_week: number
  start_time: string
  end_time: string
  is_active: boolean
}

export type RawScheduleRow = DbSchedule

const DAYS_CONFIG = [
  { day: 'Lunes',     shortDay: 'L',  dayNum: 1 },
  { day: 'Martes',    shortDay: 'M',  dayNum: 2 },
  { day: 'Miércoles', shortDay: 'X',  dayNum: 3 },
  { day: 'Jueves',    shortDay: 'J',  dayNum: 4 },
  { day: 'Viernes',   shortDay: 'V',  dayNum: 5 },
  { day: 'Sábado',    shortDay: 'S',  dayNum: 6 },
  { day: 'Domingo',   shortDay: 'D',  dayNum: 0 },
]

function formatTime(t: string): string {
  const sliced = t.slice(0, 5)
  return sliced.startsWith('0') ? sliced.substring(1) : sliced
}

export function mapSchedulesToDashboardView(schedules: DbSchedule[] | null | undefined): DaySlot[] {
  const safeSchedules = schedules ?? []
  return DAYS_CONFIG.map(({ day, shortDay, dayNum }) => {
    const activeSchedules = safeSchedules
      .filter(s => s.day_of_week === dayNum && s.is_active)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))

    const slots = activeSchedules.map(
      s => `${formatTime(s.start_time)} - ${formatTime(s.end_time)}`
    )

    return {
      day,
      shortDay,
      status: slots.length > 0 ? 'available' : 'unavailable',
      slots,
    }
  })
}
