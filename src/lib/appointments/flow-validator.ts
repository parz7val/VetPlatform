import { AppointmentFlowState, ALLOWED_MODALITIES } from '@/types/appointment-flow'

export type ValidationResult =
  | { valid: true }
  | { valid: false; reason: string }

export function validateModality(
  type: AppointmentFlowState['appointmentType'],
  modality: AppointmentFlowState['modality'],
): ValidationResult {
  if (!type || !modality) return { valid: false, reason: 'Faltan datos del flujo' }
  if (!ALLOWED_MODALITIES[type].includes(modality))
    return {
      valid: false,
      reason: type === 'inmediata'
        ? 'Las citas inmediatas solo pueden ser por videollamada. Elige "Programada" para atención presencial.'
        : 'Modalidad no válida.',
    }
  return { valid: true }
}

export function validateReadyToSubmit(state: AppointmentFlowState): ValidationResult {
  if (!state.appointmentType) return { valid: false, reason: 'Elige el tipo de cita' }
  if (!state.modality)        return { valid: false, reason: 'Elige la modalidad' }
  if (!state.selectedVet)     return { valid: false, reason: 'Elige un veterinario' }
  if (!state.selectedPetId)   return { valid: false, reason: 'Elige tu mascota' }
  if (!state.reason.trim())   return { valid: false, reason: 'Escribe el motivo de la consulta' }

  if (state.appointmentType === 'programada') {
    if (!state.selectedDate) return { valid: false, reason: 'Elige una fecha' }
    if (!state.selectedTime) return { valid: false, reason: 'Elige un horario' }
  }

  return validateModality(state.appointmentType, state.modality)
}

// Resets dependent fields when appointment type changes.
// inmediata auto-selects videollamada and skips the modality step (goes to step 3).
export function resetOnTypeChange(
  newType: AppointmentFlowState['appointmentType'],
  currentState?: AppointmentFlowState,
): Partial<AppointmentFlowState> {
  const isInmediata = newType === 'inmediata'
  return {
    appointmentType: newType,
    modality:        isInmediata ? 'videollamada' : null,
    selectedVet:     currentState?.selectedVet ?? null,
    selectedDate:    null,
    selectedTime:    null,
    availableSlots:  [],
    step:            (isInmediata ? 3 : 3) as AppointmentFlowState['step'],
  }
}
