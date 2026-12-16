import type { PhysicalExam } from '@/types'
import { parseSafeDate } from '@/lib/utils/date'

export type ClinicSchedule = {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  is_active: boolean
}

export type RecordForm = {
  pet_id: string
  visit_date: string
  visit_time: string
  visit_type: string
  reason: string
  diagnosis: string
  prognosis: string
  treatment: string
  notes: string
  next_visit: string
}

export const DAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

export function isOutsideSchedule(date: string, time: string, schedules: ClinicSchedule[]): boolean {
  if (!date || !time || schedules.length === 0) return false
  const cleanDate = (date || '').split('T')[0]
  const parsed = parseSafeDate(cleanDate)
  if (!parsed) return false
  const dayOfWeek = parsed.getDay()
  const daySchedules = schedules.filter(s => s.day_of_week === dayOfWeek && s.is_active)
  if (daySchedules.length === 0) return true
  return !daySchedules.some(s => time >= s.start_time.slice(0, 5) && time <= s.end_time.slice(0, 5))
}

export const VISIT_TYPES = [
  { value: 'consultation', label: 'Consulta',    color: '#2563eb' },
  { value: 'inmediata',    label: 'Inmediata',   color: '#dc2626' },
  { value: 'surgery',      label: 'Cirugía',     color: '#7c3aed' },
  { value: 'followup',     label: 'Seguimiento', color: '#0891b2' },
  { value: 'vaccination',  label: 'Vacunación',  color: '#16a34a' },
  { value: 'checkup',      label: 'Control',     color: '#d97706' },
]

export const GENERAL_STATES    = ['Bueno', 'Regular', 'Malo', 'Crítico']
export const MUCOUS_OPTIONS    = ['Normales', 'Pálidas', 'Ictéricas', 'Cianóticas', 'Congestionadas']
export const HYDRATION_OPTIONS = ['Normal', 'Deshidratación leve (<5%)', 'Deshidratación moderada (5-8%)', 'Deshidratación grave (>8%)']
export const ROUTES            = ['Oral', 'IV', 'IM', 'SC', 'Tópica', 'Oftálmica', 'Ótica']

export const VACCINE_SUGGESTIONS: Record<string, string[]> = {
  dog: ['Rabia', 'Moquillo', 'Parvovirus', 'Hepatitis infecciosa', 'Leptospirosis', 'Tos de las perreras', 'Leishmaniasis'],
  cat: ['Triple felina', 'Rabia', 'Leucemia felina', 'Clamidia'],
}

export const DOSE_TYPES = [
  { value: '1', label: '1ª Dosis' },
  { value: '2', label: '2ª Dosis' },
  { value: 'refuerzo', label: 'Refuerzo' },
  { value: 'unica', label: 'Dosis Única' },
]

export const emptyExam: PhysicalExam = {
  weight: '', temperature: '', heart_rate: '', respiratory_rate: '',
  general_state: '', mucous: '', hydration: '', lymph_nodes: '',
  cardiovascular: '', respiratory: '', digestive: '', musculoskeletal: '', skin: '', other: '',
}
