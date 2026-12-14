import { describe, it, expect } from 'vitest'
import { validateAppointmentLink } from './appointment-link'

describe('validateAppointmentLink', () => {
  it('allows a matching appointment: owned by the vet and referencing the same pet', () => {
    const decision = validateAppointmentLink({ vet_id: 'vet-1', pet_id: 'pet-1' }, 'vet-1', 'pet-1')
    expect(decision.allow).toBe(true)
  })

  it('denies when the appointment does not exist', () => {
    const decision = validateAppointmentLink(null, 'vet-1', 'pet-1')
    expect(decision.allow).toBe(false)
    if (!decision.allow) {
      expect(decision.status).toBe(400)
      expect(decision.code).toBe('APPOINTMENT_NOT_FOUND')
    }
  })

  it('denies when the appointment belongs to a different vet', () => {
    const decision = validateAppointmentLink({ vet_id: 'vet-2', pet_id: 'pet-1' }, 'vet-1', 'pet-1')
    expect(decision.allow).toBe(false)
    if (!decision.allow) {
      expect(decision.status).toBe(403)
      expect(decision.code).toBe('APPOINTMENT_NOT_OWNED')
    }
  })

  it('denies when the appointment references a different pet than the posted record', () => {
    const decision = validateAppointmentLink({ vet_id: 'vet-1', pet_id: 'pet-2' }, 'vet-1', 'pet-1')
    expect(decision.allow).toBe(false)
    if (!decision.allow) {
      expect(decision.status).toBe(400)
      expect(decision.code).toBe('APPOINTMENT_PET_MISMATCH')
    }
  })
})
