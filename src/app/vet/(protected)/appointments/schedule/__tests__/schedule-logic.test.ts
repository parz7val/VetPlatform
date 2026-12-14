import { describe, it, expect } from 'vitest'
import {
  timeToMinutes,
  getBlockDurationMinutes,
  formatBlockDurationText,
  calculateDayWorkdayMinutes,
  calculateMaxServiceRestMinutes,
  validateScheduleBlock,
  MedicalServiceInfo,
  ExistingScheduleBlock
} from '../schedule-logic'

describe('ScheduleLogic — Pure Domain Calculation & Validation Unit Tests', () => {
  it('converts time strings to minutes accurately', () => {
    expect(timeToMinutes('09:00')).toBe(540)
    expect(timeToMinutes('13:30')).toBe(810)
    expect(timeToMinutes('')).toBe(0)
  })

  it('calculates block duration minutes and formatted text', () => {
    expect(getBlockDurationMinutes('09:00', '13:00')).toBe(240)
    expect(formatBlockDurationText('09:00', '13:00')).toBe('4 horas')
    expect(formatBlockDurationText('09:00', '09:45')).toBe('45 minutos')
    expect(formatBlockDurationText('09:00', '10:30')).toBe('1h 30m')
  })

  it('calculates daily workday minutes summing existing and candidate blocks', () => {
    const existing: ExistingScheduleBlock[] = [
      { id: '1', day_of_week: 1, start_time: '09:00', end_time: '13:00', is_active: true }, // 4h
      { id: '2', day_of_week: 1, start_time: '14:00', end_time: '18:00', is_active: true }  // 4h
    ]
    const candidate = { start_time: '19:00', end_time: '21:00' } // 2h

    expect(calculateDayWorkdayMinutes(1, existing, null, candidate)).toBe(600) // 10h = 600m
  })

  it('enforces 12h workday limit unless emergency service is present', () => {
    const services: MedicalServiceInfo[] = [
      { id: 's1', name: 'Consulta', duration_minutes: 30, rest_minutes: 15, is_emergency: false },
      { id: 's2', name: 'Urgencia 24/7', duration_minutes: 60, rest_minutes: 0, is_emergency: true }
    ]

    const existing: ExistingScheduleBlock[] = [
      { id: '1', day_of_week: 1, start_time: '08:00', end_time: '16:00', is_active: true } // 8h
    ]

    const candidate = { day_of_week: 1, start_time: '16:00', end_time: '22:00', buffer_minutes: 10 } // 6h -> Total 14h > 12h

    // Without emergency service allowed
    const valNormal = validateScheduleBlock(candidate, ['s1'], existing, services)
    expect(valNormal.isValid).toBe(false)
    expect(valNormal.error).toContain('excede el máximo permitido de 12 horas')

    // With emergency service allowed
    const valEmergency = validateScheduleBlock(candidate, ['s1', 's2'], existing, services)
    expect(valEmergency.isValid).toBe(true)
    expect(valEmergency.isExempt).toBe(true)
  })

  it('calculates max service rest time for allowed services', () => {
    const services: MedicalServiceInfo[] = [
      { id: 's1', name: 'Consulta', duration_minutes: 30, rest_minutes: 10, is_emergency: false },
      { id: 's2', name: 'Cirugía', duration_minutes: 90, rest_minutes: 45, is_emergency: false }
    ]

    expect(calculateMaxServiceRestMinutes(['s1', 's2'], services)).toBe(45)
    expect(calculateMaxServiceRestMinutes(['s1'], services)).toBe(10)
    expect(calculateMaxServiceRestMinutes(null, services)).toBe(45) // unrestricted
  })

  it('detects schedule overlaps and returns clear error', () => {
    const existing: ExistingScheduleBlock[] = [
      { id: '1', day_of_week: 1, start_time: '09:00', end_time: '21:00', is_active: true }
    ]
    const candidate = { day_of_week: 1, start_time: '09:00', end_time: '13:00', buffer_minutes: 0 }

    const val = validateScheduleBlock(candidate, null, existing, [])
    expect(val.isValid).toBe(false)
    expect(val.error).toContain('Ya existe un bloque en este horario')
  })
})
