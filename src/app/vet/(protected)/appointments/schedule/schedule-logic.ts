// Pure Functional Domain Module for Schedule & Workday Calculations (Clean Architecture / DDD)

export interface ScheduleBlockInput {
  day_of_week: number
  start_time: string
  end_time: string
  buffer_minutes: number
  allowed_service_ids: string[] | null
}

export interface MedicalServiceInfo {
  id: string
  name: string
  duration_minutes: number | null
  rest_minutes: number | null
  is_emergency: boolean
}

export interface ExistingScheduleBlock {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  is_active: boolean
  allowed_service_ids?: string[] | null
}

export function timeToMinutes(t: string): number {
  if (!t || !t.includes(':')) return 0
  const [h, m] = t.split(':').map(Number)
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m)
}

export function getBlockDurationMinutes(start_time: string, end_time: string): number {
  const start = timeToMinutes(start_time.slice(0, 5))
  const end = timeToMinutes(end_time.slice(0, 5))
  return Math.max(0, end - start)
}

export function formatBlockDurationText(start_time: string, end_time: string): string {
  const minutes = getBlockDurationMinutes(start_time, end_time)
  if (minutes <= 0) return '0 minutos'
  const hrs = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hrs === 0) return `${mins} minutos`
  if (mins === 0) return `${hrs} hora${hrs > 1 ? 's' : ''}`
  return `${hrs}h ${mins}m`
}

export function calculateDayWorkdayMinutes(
  dayOfWeek: number,
  existingSchedules: ExistingScheduleBlock[],
  currentEditingId?: string | null,
  candidateBlock?: { start_time: string; end_time: string }
): number {
  const activeOtherBlocks = existingSchedules.filter(
    s => s.day_of_week === dayOfWeek && s.is_active && s.id !== currentEditingId
  )
  let totalMin = activeOtherBlocks.reduce((sum, b) => sum + getBlockDurationMinutes(b.start_time, b.end_time), 0)
  if (candidateBlock) {
    totalMin += getBlockDurationMinutes(candidateBlock.start_time, candidateBlock.end_time)
  }
  return totalMin
}

export function isEmergencyExempt(
  allowedServiceIds: string[] | null,
  vetServices: MedicalServiceInfo[]
): boolean {
  if (!allowedServiceIds || allowedServiceIds.length === 0) {
    return vetServices.some(s => s.is_emergency)
  }
  return allowedServiceIds.some(id => {
    const srv = vetServices.find(s => s.id === id)
    return srv?.is_emergency ?? false
  })
}

export function calculateMaxServiceRestMinutes(
  allowedServiceIds: string[] | null,
  vetServices: MedicalServiceInfo[]
): number {
  const targetServices = (!allowedServiceIds || allowedServiceIds.length === 0)
    ? vetServices
    : vetServices.filter(s => allowedServiceIds.includes(s.id))

  return targetServices.reduce((max, s) => Math.max(max, s.rest_minutes ?? 0), 0)
}

export function hasScheduleOverlap(
  form: { day_of_week: number; start_time: string; end_time: string },
  existingSchedules: ExistingScheduleBlock[],
  currentEditingId?: string | null
): boolean {
  const candStart = timeToMinutes(form.start_time)
  const candEnd = timeToMinutes(form.end_time)

  return existingSchedules.some(s => {
    if (s.day_of_week !== form.day_of_week || !s.is_active || s.id === currentEditingId) return false
    const sStart = timeToMinutes(s.start_time)
    const sEnd = timeToMinutes(s.end_time)
    return candStart < sEnd && candEnd > sStart
  })
}

export function validateScheduleBlock(
  form: { day_of_week: number; start_time: string; end_time: string; buffer_minutes: number },
  allowedServiceIds: string[] | null,
  existingSchedules: ExistingScheduleBlock[],
  vetServices: MedicalServiceInfo[],
  currentEditingId?: string | null
): {
  isValid: boolean
  error?: string
  totalDayHours: number
  isExempt: boolean
  maxServiceRestMin: number
  effectiveRestMin: number
} {
  if (form.start_time >= form.end_time) {
    return {
      isValid: false,
      error: 'La hora de inicio debe ser estrictamente anterior al horario de fin.',
      totalDayHours: 0,
      isExempt: false,
      maxServiceRestMin: 0,
      effectiveRestMin: 0
    }
  }

  const totalDayMin = calculateDayWorkdayMinutes(form.day_of_week, existingSchedules, currentEditingId, form)
  const totalDayHours = totalDayMin / 60
  const isExempt = isEmergencyExempt(allowedServiceIds, vetServices)
  const maxServiceRestMin = calculateMaxServiceRestMinutes(allowedServiceIds, vetServices)
  const effectiveRestMin = Math.max(form.buffer_minutes, maxServiceRestMin)

  if (hasScheduleOverlap(form, existingSchedules, currentEditingId)) {
    return {
      isValid: false,
      error: 'Ya existe un bloque en este horario. Edita o elimina el bloque previo para evitar cruces.',
      totalDayHours,
      isExempt,
      maxServiceRestMin,
      effectiveRestMin
    }
  }

  if (totalDayMin > 12 * 60 && !isExempt) {
    return {
      isValid: false,
      error: `La jornada laboral total del día (${totalDayHours.toFixed(1)} hrs) excede el máximo permitido de 12 horas. Para jornadas extendidas se requiere un Servicio de Urgencias 24/7.`,
      totalDayHours,
      isExempt,
      maxServiceRestMin,
      effectiveRestMin
    }
  }

  return {
    isValid: true,
    totalDayHours,
    isExempt,
    maxServiceRestMin,
    effectiveRestMin
  }
}
