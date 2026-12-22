/**
 * booking-logic.ts
 * Lógica de negocio pura y determinista para el Wizard de Citas.
 * 100% libre de efectos secundarios de React, Supabase o DOM.
 */

export interface MedicalService {
  id: string
  name: string
  description: string | null
  price: number
  duration_minutes: number
  rest_minutes?: number
  is_emergency?: boolean
  modality: 'presencial' | 'videollamada' | 'ambas'
  is_active: boolean
  is_home_service?: boolean
  location_lat?: number | null
  location_lng?: number | null
  location_address?: string | null
  is_bundleable?: boolean
  available_regions?: string[] | null
  cancellation_policy?: '2h' | '8h' | '24h' | 'never' | string
  clinical_category?: string | null
}

export interface Slot {
  time: string
  available: boolean
}

import { getDayOfWeek, timeToMinutes } from '@/lib/utils/time'
export { timeToMinutes }

export interface ClinicSchedule {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  is_active: boolean
  vet_profile_id?: string
  allowed_service_ids?: string[] | null
  buffer_minutes?: number | null
}

export const getModalityOptions = (selected: MedicalService[]) => {
  if (selected.length === 0) return { options: [], forced: null as 'presencial' | 'videollamada' | null }
  const hasAmbas = selected.some(s => s.modality === 'ambas')
  const hasPresencial = selected.some(s => s.modality === 'presencial')
  const hasVideollamada = selected.some(s => s.modality === 'videollamada')

  if (hasAmbas || (hasPresencial && hasVideollamada)) {
    return { options: ['presencial', 'videollamada'], forced: null as 'presencial' | 'videollamada' | null }
  }
  if (hasPresencial) return { options: ['presencial'], forced: 'presencial' as 'presencial' | 'videollamada' | null }
  if (hasVideollamada) return { options: ['videollamada'], forced: 'videollamada' as 'presencial' | 'videollamada' | null }
  return { options: ['presencial'], forced: 'presencial' as 'presencial' | 'videollamada' | null }
}

export const isRegionRestricted = (service: MedicalService, ownerState: string | null): boolean => {
  if (!service.is_home_service) return false
  if (!service.available_regions || service.available_regions.length === 0) return false
  if (ownerState === null) return false
  const normalizedState = ownerState.toLowerCase().trim()
  return !service.available_regions.some(r => r.toLowerCase().trim() === normalizedState)
}

export const isServiceHasSchedule = (
  service: MedicalService,
  vetSchedules?: ClinicSchedule[]
): boolean => {
  if (!vetSchedules || vetSchedules.length === 0) return true
  const activeSchedules = vetSchedules.filter(s => s.is_active)
  if (activeSchedules.length === 0) return false
  return activeSchedules.some(s =>
    !s.allowed_service_ids ||
    s.allowed_service_ids.length === 0 ||
    s.allowed_service_ids.includes(service.id)
  )
}

export const isServiceBlocked = (
  service: MedicalService,
  selectedServices: MedicalService[],
  chosenModality?: 'presencial' | 'videollamada' | null,
  vetSchedules?: ClinicSchedule[]
): boolean => {
  if (!service.is_active) return true
  if (chosenModality === 'videollamada' && service.modality === 'presencial') return true
  if (chosenModality === 'presencial' && service.modality === 'videollamada') return true
  if (vetSchedules && !isServiceHasSchedule(service, vetSchedules)) return true

  const isSelected = selectedServices.some(s => s.id === service.id)
  if (isSelected) return false
  if (selectedServices.length === 0) return false
  const hasNonBundleableSelected = selectedServices.some(s => s.is_bundleable === false)
  if (hasNonBundleableSelected) return true
  if (service.is_bundleable === false) return true
  return false
}

export const calculateNextSelectedServices = (
  service: MedicalService,
  prevSelected: MedicalService[]
): MedicalService[] => {
  const exists = prevSelected.some(s => s.id === service.id)
  if (exists) {
    return prevSelected.filter(s => s.id !== service.id)
  }
  let filtered = prevSelected
  if (service.modality === 'presencial') {
    filtered = prevSelected.filter(s => s.modality !== 'videollamada')
  } else if (service.modality === 'videollamada') {
    filtered = prevSelected.filter(s => s.modality !== 'presencial')
  }
  return [...filtered, service]
}

export const getFilteredSlots = (
  slots: Slot[],
  totalDuration: number,
  vetSchedules: ClinicSchedule[] = [],
  selectedDate: string | null = null,
  selectedServices: MedicalService[] = []
): Slot[] => {
  if (!slots || !slots.length || totalDuration <= 0 || !selectedDate || !vetSchedules) return []

  const dayOfWeek = getDayOfWeek(selectedDate) ?? -1
  const validSchedule = vetSchedules.find(s => {
    if (s.day_of_week !== dayOfWeek) return false
    if (!s.allowed_service_ids || s.allowed_service_ids.length === 0) return true
    if (selectedServices.length === 0) return true
    return selectedServices.every(srv => s.allowed_service_ids?.includes(srv.id))
  })
  const slotDuration = validSchedule?.slot_duration ?? 30
  const scheduleBuffer = validSchedule?.buffer_minutes ?? 0
  const serviceMaxRest = selectedServices.length > 0
    ? Math.max(0, ...selectedServices.map(s => s.rest_minutes ?? 0))
    : 0
  const effectiveBuffer = Math.max(scheduleBuffer, serviceMaxRest)
  const effectiveTotalDuration = totalDuration + effectiveBuffer
  const requiredSlotsCount = Math.ceil(effectiveTotalDuration / slotDuration)

  return slots.map((slot, index) => {
    if (!slot.available) return { ...slot, available: false }

    if (index + requiredSlotsCount > slots.length) {
      return { ...slot, available: false }
    }

    for (let j = 0; j < requiredSlotsCount; j++) {
      const nextSlot = slots[index + j]
      if (!nextSlot || !nextSlot.available) {
        return { ...slot, available: false }
      }

      if (j > 0) {
        const prevSlot = slots[index + j - 1]
        const prevMin = timeToMinutes(prevSlot.time)
        const currMin = timeToMinutes(nextSlot.time)
        if (currMin - prevMin !== slotDuration) {
          return { ...slot, available: false }
        }
      }
    }

    return slot
  })
}

export interface ValidationState {
  selectedPetId: string | null
  appointmentType: 'programada' | 'inmediata'
  modality: 'presencial' | 'videollamada' | null
  vetId: string | null
  selectedServices: MedicalService[]
  selectedDate: string | null
  selectedTime: string | null
  paymentConfirmed: boolean
  reason: string
}

export const validateStepTransition = (
  step: number,
  state: ValidationState
): { valid: boolean; error: string | null } => {
  if (step === 2) {
    if (!state.selectedPetId) {
      return { valid: false, error: 'Debes seleccionar una mascota para continuar.' }
    }
  }
  if (step === 4) {
    if (!state.modality) {
      return { valid: false, error: 'Debes especificar la modalidad de la cita.' }
    }
  }
  if (step === 5) {
    if (!state.vetId) {
      return { valid: false, error: 'Debes seleccionar un veterinario para continuar.' }
    }
  }
  if (step === 6) {
    if (state.selectedServices.length === 0) {
      return { valid: false, error: 'Debes seleccionar al menos un Servicio clínico.' }
    }
  }
  if (step === 7) {
    if (!state.selectedDate || !state.selectedTime) {
      return { valid: false, error: 'Debes seleccionar una fecha y hora válidas.' }
    }
  }
  if (step === 8) {
    if (!state.paymentConfirmed) {
      return { valid: false, error: 'Debes simular el pago para continuar.' }
    }
  }
  return { valid: true, error: null }
}
