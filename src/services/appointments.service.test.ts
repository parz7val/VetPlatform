import { describe, it, expect } from 'vitest'
import { appointmentSchema } from './appointments.service'

describe('Appointments Service — Zod Validation Schemas', () => {
  it('validates a correct appointment payload', () => {
    const validAppointment = {
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '2026-08-15',
      appointmentTime: '10:30',
      reason: 'Vacunación y chequeo anual',
      appointmentType: 'programada',
      modality: 'presencial',
      duration: 30,
      services: [
        { id: 'c0eebc99-9c0b-4ef8-bb6d-6bb9bd380a33', price: 25.00 }
      ]
    }
    const parsed = appointmentSchema.safeParse(validAppointment)
    expect(parsed.success).toBe(true)
  })

  it('rejects invalid date format', () => {
    const invalidAppt = {
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '15-08-2026', // invalid DD-MM-YYYY format
      appointmentTime: '10:30',
      reason: 'Consulta general',
      appointmentType: 'programada',
      modality: 'presencial',
      duration: 30,
    }
    const parsed = appointmentSchema.safeParse(invalidAppt)
    expect(parsed.success).toBe(false)
  })

  it('rejects empty reason string', () => {
    const invalidAppt = {
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '2026-08-15',
      appointmentTime: '10:30',
      reason: '',
      appointmentType: 'programada',
      modality: 'presencial',
      duration: 30,
    }
    const parsed = appointmentSchema.safeParse(invalidAppt)
    expect(parsed.success).toBe(false)
  })

  it('accepts immediate appointment type with default virtual modality', () => {
    const immediateAppt = {
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      vetId: 'b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a22',
      appointmentDate: '2000-01-01',
      appointmentTime: '00:00',
      reason: 'Urgencia leve en piel',
      appointmentType: 'inmediata',
      modality: 'videollamada',
      duration: 15,
    }
    const parsed = appointmentSchema.safeParse(immediateAppt)
    expect(parsed.success).toBe(true)
  })
})
