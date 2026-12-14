import { describe, it, expect } from 'vitest'
import {
  timeToMinutes,
  getModalityOptions,
  isRegionRestricted,
  isServiceBlocked,
  calculateNextSelectedServices,
  getFilteredSlots,
  validateStepTransition,
  type MedicalService,
  type Slot,
  type ClinicSchedule,
} from '../booking-logic'

describe('BookingLogic — Pure Calculation & Validation Unit Tests', () => {
  describe('timeToMinutes', () => {
    it('converts HH:MM string to minutes accurately', () => {
      expect(timeToMinutes('00:00')).toBe(0)
      expect(timeToMinutes('09:30')).toBe(570)
      expect(timeToMinutes('14:15')).toBe(855)
      expect(timeToMinutes('23:59')).toBe(1439)
    })

    it('handles invalid or empty inputs gracefully', () => {
      expect(timeToMinutes('')).toBe(0)
      expect(timeToMinutes('invalid')).toBe(0)
      expect(timeToMinutes('10')).toBe(0)
    })
  })

  describe('getModalityOptions', () => {
    const servicePresencial: MedicalService = {
      id: 's1', name: 'Consulta Presencial', description: null, price: 30, duration_minutes: 30, modality: 'presencial', is_active: true
    }
    const serviceVirtual: MedicalService = {
      id: 's2', name: 'Teleconsulta', description: null, price: 25, duration_minutes: 20, modality: 'videollamada', is_active: true
    }
    const serviceAmbas: MedicalService = {
      id: 's3', name: 'Control Híbrido', description: null, price: 40, duration_minutes: 30, modality: 'ambas', is_active: true
    }

    it('returns empty options when no services selected', () => {
      const res = getModalityOptions([])
      expect(res.options).toEqual([])
      expect(res.forced).toBeNull()
    })

    it('forces presencial when only presencial services are selected', () => {
      const res = getModalityOptions([servicePresencial])
      expect(res.options).toEqual(['presencial'])
      expect(res.forced).toBe('presencial')
    })

    it('forces videollamada when only virtual services are selected', () => {
      const res = getModalityOptions([serviceVirtual])
      expect(res.options).toEqual(['videollamada'])
      expect(res.forced).toBe('videollamada')
    })

    it('allows both modalities without forcing when service has modality "ambas"', () => {
      const res = getModalityOptions([serviceAmbas])
      expect(res.options).toEqual(['presencial', 'videollamada'])
      expect(res.forced).toBeNull()
    })

    it('allows both modalities when mixing presencial and videollamada services', () => {
      const res = getModalityOptions([servicePresencial, serviceVirtual])
      expect(res.options).toEqual(['presencial', 'videollamada'])
      expect(res.forced).toBeNull()
    })
  })

  describe('isRegionRestricted', () => {
    const homeService: MedicalService = {
      id: 's1', name: 'Vacunación a Domicilio', description: null, price: 50, duration_minutes: 45, modality: 'presencial', is_active: true,
      is_home_service: true, available_regions: ['Madrid', 'Cataluña']
    }

    it('returns false if service is not a home service', () => {
      const clinicService = { ...homeService, is_home_service: false }
      expect(isRegionRestricted(clinicService, 'Valencia')).toBe(false)
    })

    it('returns false if no available regions are defined', () => {
      const globalService = { ...homeService, available_regions: [] }
      expect(isRegionRestricted(globalService, 'Valencia')).toBe(false)
    })

    it('returns false if owner state is null', () => {
      expect(isRegionRestricted(homeService, null)).toBe(false)
    })

    it('returns false if owner state is in allowed regions (case insensitive)', () => {
      expect(isRegionRestricted(homeService, 'madrid')).toBe(false)
      expect(isRegionRestricted(homeService, 'Madrid ')).toBe(false)
    })

    it('returns true if owner state is not in allowed regions', () => {
      expect(isRegionRestricted(homeService, 'Andalucía')).toBe(true)
    })
  })

  describe('isServiceBlocked', () => {
    const normalService: MedicalService = {
      id: 's1', name: 'Consulta General', description: null, price: 30, duration_minutes: 30, modality: 'presencial', is_active: true, is_bundleable: true
    }
    const nonBundleableService: MedicalService = {
      id: 's2', name: 'Cirugía Mayor', description: null, price: 200, duration_minutes: 120, modality: 'presencial', is_active: true, is_bundleable: false
    }

    it('returns false if service is already selected', () => {
      expect(isServiceBlocked(normalService, [normalService])).toBe(false)
    })

    it('returns false if no prior selection exists', () => {
      expect(isServiceBlocked(normalService, [])).toBe(false)
      expect(isServiceBlocked(nonBundleableService, [])).toBe(false)
    })

    it('blocks normal service if a non-bundleable service is already selected', () => {
      expect(isServiceBlocked(normalService, [nonBundleableService])).toBe(true)
    })

    it('blocks non-bundleable service if another service is already selected', () => {
      expect(isServiceBlocked(nonBundleableService, [normalService])).toBe(true)
    })
  })

  describe('calculateNextSelectedServices', () => {
    const presencialService: MedicalService = {
      id: 's1', name: 'Presencial 1', description: null, price: 30, duration_minutes: 30, modality: 'presencial', is_active: true
    }
    const virtualService: MedicalService = {
      id: 's2', name: 'Virtual 1', description: null, price: 25, duration_minutes: 20, modality: 'videollamada', is_active: true
    }

    it('removes service if already selected', () => {
      const next = calculateNextSelectedServices(presencialService, [presencialService])
      expect(next).toEqual([])
    })

    it('filters out conflicting modality when selecting new service', () => {
      const next = calculateNextSelectedServices(virtualService, [presencialService])
      expect(next).toEqual([virtualService])
    })
  })

  describe('getFilteredSlots', () => {
    const slots: Slot[] = [
      { time: '09:00', available: true },
      { time: '09:30', available: true },
      { time: '10:00', available: false },
      { time: '10:30', available: true },
      { time: '11:00', available: true },
    ]

    const vetSchedules: ClinicSchedule[] = [
      { id: 'sch-1', day_of_week: 3, start_time: '09:00', end_time: '12:00', slot_duration: 30, is_active: true, allowed_service_ids: ['s1'] }
    ]

    const dateWed = '2026-04-15' // A Wednesday (day_of_week = 3)
    const service: MedicalService = {
      id: 's1', name: 'Consulta', description: null, price: 30, duration_minutes: 30, modality: 'presencial', is_active: true
    }

    it('returns empty array if inputs are invalid or duration is 0', () => {
      expect(getFilteredSlots([], 30, vetSchedules, dateWed, [service])).toEqual([])
      expect(getFilteredSlots(slots, 0, vetSchedules, dateWed, [service])).toEqual([])
      expect(getFilteredSlots(slots, 30, vetSchedules, null, [service])).toEqual([])
    })

    it('returns exact availability for 30-minute single slot duration', () => {
      const filtered = getFilteredSlots(slots, 30, vetSchedules, dateWed, [service])
      expect(filtered[0].available).toBe(true) // 09:00
      expect(filtered[1].available).toBe(true) // 09:30
      expect(filtered[2].available).toBe(false) // 10:00 (busy)
      expect(filtered[3].available).toBe(true) // 10:30
    })

    it('requires 2 consecutive free slots for a 60-minute duration', () => {
      const filtered = getFilteredSlots(slots, 60, vetSchedules, dateWed, [service])
      expect(filtered[0].available).toBe(true) // 09:00 + 09:30 both free
      expect(filtered[1].available).toBe(false) // 09:30 + 10:00 (10:00 is false)
      expect(filtered[3].available).toBe(true) // 10:30 + 11:00 both free
    })

    it('accounts for buffer_minutes padding in slot calculation', () => {
      const vetSchedulesWithBuffer: ClinicSchedule[] = [
        { id: 'sch-1', day_of_week: 3, start_time: '09:00', end_time: '12:00', slot_duration: 30, buffer_minutes: 15, is_active: true, allowed_service_ids: ['s1'] }
      ]

      // 30 min service + 15 min buffer = 45 min effective -> requires Math.ceil(45/30) = 2 consecutive slots
      const filtered = getFilteredSlots(slots, 30, vetSchedulesWithBuffer, dateWed, [service])
      expect(filtered[0].available).toBe(true) // 09:00 (has 09:00 & 09:30 free)
      expect(filtered[1].available).toBe(false) // 09:30 (needs 09:30 & 10:00, but 10:00 is false)
      expect(filtered[2].available).toBe(false) // 10:00 (busy)
      expect(filtered[3].available).toBe(true) // 10:30 (has 10:30 & 11:00 free)
    })

    it('uses MAX rest_minutes from multiple selected services for slot calculation', () => {
      const customSlots: Slot[] = [
        { time: '09:00', available: true },
        { time: '09:30', available: true },
        { time: '10:00', available: false },
        { time: '10:30', available: true },
        { time: '11:00', available: true },
        { time: '11:30', available: true },
        { time: '12:00', available: true }
      ]

      const serviceRest15: MedicalService = {
        id: 's1', name: 'Consulta', description: null, price: 30, duration_minutes: 30, rest_minutes: 15, modality: 'presencial', is_active: true
      }
      const serviceRest30: MedicalService = {
        id: 's2', name: 'Cirugía Corta', description: null, price: 100, duration_minutes: 30, rest_minutes: 30, modality: 'presencial', is_active: true
      }

      const vetSchedulesZeroBuffer: ClinicSchedule[] = [
        { id: 'sch-1', day_of_week: 3, start_time: '09:00', end_time: '13:00', slot_duration: 30, buffer_minutes: 0, is_active: true, allowed_service_ids: ['s1', 's2'] }
      ]

      // Total duration 60m + MAX(15, 30) = 90m effective -> 3 consecutive slots of 30m required
      const filtered = getFilteredSlots(customSlots, 60, vetSchedulesZeroBuffer, dateWed, [serviceRest15, serviceRest30])
      // 09:00 slot requires 09:00, 09:30, 10:00. But 10:00 is unavailable -> should be false
      expect(filtered[0].available).toBe(false)
      // 10:30 slot requires 10:30, 11:00, 11:30. All are free -> should be true
      expect(filtered[3].available).toBe(true)
    })
  })

  describe('validateStepTransition', () => {
    const baseState = {
      selectedPetId: 'pet-1',
      appointmentType: 'programada' as const,
      modality: 'presencial' as const,
      vetId: 'vet-1',
      selectedServices: [{ id: 's1', name: 'Consulta', description: null, price: 30, duration_minutes: 30, modality: 'presencial', is_active: true } as MedicalService],
      selectedDate: '2026-04-15',
      selectedTime: '09:00',
      paymentConfirmed: true,
      reason: 'Chequeo'
    }

    it('validates Step 2 pet selection', () => {
      expect(validateStepTransition(2, { ...baseState, selectedPetId: null })).toEqual({
        valid: false, error: 'Debes seleccionar una mascota para continuar.'
      })
      expect(validateStepTransition(2, baseState)).toEqual({ valid: true, error: null })
    })

    it('validates Step 4 modality selection', () => {
      expect(validateStepTransition(4, { ...baseState, modality: null })).toEqual({
        valid: false, error: 'Debes especificar la modalidad de la cita.'
      })
      expect(validateStepTransition(4, baseState)).toEqual({ valid: true, error: null })
    })

    it('validates Step 5 vet selection', () => {
      expect(validateStepTransition(5, { ...baseState, vetId: null })).toEqual({
        valid: false, error: 'Debes seleccionar un veterinario para continuar.'
      })
      expect(validateStepTransition(5, baseState)).toEqual({ valid: true, error: null })
    })

    it('validates Step 6 service selection', () => {
      expect(validateStepTransition(6, { ...baseState, selectedServices: [] })).toEqual({
        valid: false, error: 'Debes seleccionar al menos un Servicio clínico.'
      })
      expect(validateStepTransition(6, baseState)).toEqual({ valid: true, error: null })
    })

    it('validates Step 7 date and time selection', () => {
      expect(validateStepTransition(7, { ...baseState, selectedDate: null })).toEqual({
        valid: false, error: 'Debes seleccionar una fecha y hora válidas.'
      })
      expect(validateStepTransition(7, { ...baseState, selectedTime: null })).toEqual({
        valid: false, error: 'Debes seleccionar una fecha y hora válidas.'
      })
      expect(validateStepTransition(7, baseState)).toEqual({ valid: true, error: null })
    })

    it('validates Step 8 payment confirmation', () => {
      expect(validateStepTransition(8, { ...baseState, paymentConfirmed: false })).toEqual({
        valid: false, error: 'Debes simular el pago para continuar.'
      })
      expect(validateStepTransition(8, baseState)).toEqual({ valid: true, error: null })
    })
  })

  describe('intervalOverlapMathRule', () => {
    // Regla matemática: inicio1 < fin2 && fin1 > inicio2
    const isOverlapping = (start1: number, end1: number, start2: number, end2: number) => {
      return start1 < end2 && end1 > start2
    }

    it('detects exact overlap when two appointments start at the same time', () => {
      expect(isOverlapping(540, 570, 540, 570)).toBe(true) // 09:00-09:30 vs 09:00-09:30
    })

    it('detects partial overlap when an appointment extends into another', () => {
      expect(isOverlapping(540, 600, 570, 630)).toBe(true) // 09:00-10:00 vs 09:30-10:30
    })

    it('returns false when appointments are strictly contiguous', () => {
      expect(isOverlapping(540, 570, 570, 600)).toBe(false) // 09:00-09:30 vs 09:30-10:00
    })

    it('returns false when appointments are in separate time blocks', () => {
      expect(isOverlapping(540, 570, 660, 690)).toBe(false) // 09:00-09:30 vs 11:00-11:30
    })
  })
})
