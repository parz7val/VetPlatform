/**
 * appointment-link — pure decision function for the optional appointment_id
 * accepted by POST /api/vet/informes.
 *
 * When the consultation confirm flow posts an appointment_id alongside the
 * record, it MUST be validated before insert: the appointment must exist,
 * belong to the requesting vet, and reference the same pet as the record
 * being created. Otherwise a vet could link a record to an arbitrary
 * appointment (including one that doesn't involve the posted pet), defeating
 * the point of the link and the partial-unique-index dedupe guard.
 */

export interface AppointmentLinkRow {
  vet_id: string | null
  pet_id: string
}

export type AppointmentLinkDecisionCode =
  | 'APPOINTMENT_NOT_FOUND'
  | 'APPOINTMENT_NOT_OWNED'
  | 'APPOINTMENT_PET_MISMATCH'

export type AppointmentLinkDecision =
  | { allow: true }
  | { allow: false; status: 400 | 403; code: AppointmentLinkDecisionCode; reason: string }

export function validateAppointmentLink(
  appointment: AppointmentLinkRow | null,
  vetId: string,
  petId: string
): AppointmentLinkDecision {
  if (!appointment) {
    return {
      allow: false,
      status: 400,
      code: 'APPOINTMENT_NOT_FOUND',
      reason: 'La cita indicada no existe',
    }
  }

  if (appointment.vet_id !== vetId) {
    return {
      allow: false,
      status: 403,
      code: 'APPOINTMENT_NOT_OWNED',
      reason: 'No puedes vincular un informe a una cita que no es tuya',
    }
  }

  if (appointment.pet_id !== petId) {
    return {
      allow: false,
      status: 400,
      code: 'APPOINTMENT_PET_MISMATCH',
      reason: 'La cita indicada no corresponde a la mascota del informe',
    }
  }

  return { allow: true }
}
