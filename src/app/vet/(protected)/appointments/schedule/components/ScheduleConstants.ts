export const DAYS = [
  { id: 1, name: 'Lunes', short: 'Lun' },
  { id: 2, name: 'Martes', short: 'Mar' },
  { id: 3, name: 'Miércoles', short: 'Mié' },
  { id: 4, name: 'Jueves', short: 'Jue' },
  { id: 5, name: 'Viernes', short: 'Vie' },
  { id: 6, name: 'Sábado', short: 'Sáb' },
  { id: 0, name: 'Domingo', short: 'Dom' },
]

export type Schedule = {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  buffer_minutes?: number | null
  is_active: boolean
  allowed_service_ids?: string[] | null
}

export type MedicalServiceSimple = {
  id: string
  name: string
  duration_minutes?: number | null
  rest_minutes?: number | null
  is_home_service?: boolean | null
  is_emergency?: boolean | null
  is_active: boolean
}

export type ScheduleFormState = {
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  buffer_minutes: number
}
